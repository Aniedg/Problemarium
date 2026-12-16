import { indexedDB, IDBKeyRange } from "fake-indexeddb";
import { beforeEach, describe, expect, it } from "@rstest/core";

import { LibraryDatabase } from "app/tools/library/db";
import { createLibraryService, filterCompositions } from "app/tools/library/library";
import { diffBoards, diffSnapshots } from "app/tools/library/diff";
import { exportOliveComposition, parseOliveCompositions } from "app/tools/popeye/olive";
import { LIBRARY_BACKUP_FORMAT, LIBRARY_BACKUP_SCHEMA_VERSION } from "app/tools/library/types";
import {
	addPopeyeCondition,
	addPopeyeTwin,
	parsePopeyeDirectives,
	removePopeyeCondition,
	removePopeyeTwin,
	togglePopeyeOption,
} from "app/tools/library/popeyeDirectives";
import {
	formatFairyToken,
	getFairyCatalog,
	getFairyMappingState,
} from "app/tools/library/fairyCatalog";
import { previewImportFile } from "app/tools/library/importWorkflow";
import {
	COMMON_STIPULATIONS,
	describeStipulation,
	extractStipulationFromPopeyeInput,
	syncStipulationToPopeyeInput,
} from "app/tools/library/stipulation";
import { formatCompactSolution } from "app/tools/popeye/compactSolution";

let dbCounter = 0;

function createTestService() {
	const db = new LibraryDatabase(`fen-tool-test-${++dbCounter}`, { indexedDB, IDBKeyRange });
	return { db, service: createLibraryService(db) };
}

describe("Personal Library & Versioning", () => {
	let service: ReturnType<typeof createLibraryService>;

	beforeEach(() => {
		({ service } = createTestService());
	});

	it("Creates, updates, duplicates, and deletes compositions and folders", async () => {
		const folder = await service.createFolder("Mate in 2");
		const comp = await service.createComposition({
			title: "First Problem",
			folderId: folder.id,
			snapshot: {
				fen: "8/8/8/8/8/2K5/8/k1R5",
				stipulation: "#2",
				authors: ["Alice"],
				tags: ["miniature"],
			},
			initialCheckpointLabel: "Initial",
		});

		expect(comp.title).to.equal("First Problem");
		expect(comp.folderId).to.equal(folder.id);
		expect(comp.stipulation).to.equal("#2");

		const dup = await service.duplicateComposition(comp.id);
		expect(dup).to.not.equal(undefined);
		expect(dup!.title).to.equal("First Problem (Copy)");
		const dupVersions = await service.listVersions(dup!.id);
		expect(dupVersions.length).to.equal(1);

		await service.deleteFolder(folder.id);
		const reloaded = await service.getComposition(comp.id);
		expect(reloaded!.folderId).to.equal(null);

		await service.deleteComposition(comp.id);
		expect(await service.getComposition(comp.id)).to.equal(undefined);
		expect((await service.listVersions(comp.id)).length).to.equal(0);
	});

	it("Autosaves active draft without creating permanent versions", async () => {
		const comp = await service.createComposition({
			title: "Draft Test",
			snapshot: { fen: "8/8/8/8/8/8/8/K6k", stipulation: "#2" },
			initialCheckpointLabel: "v1",
		});

		await service.autosaveDraft(comp.id, {
			fen: "8/8/8/8/8/8/R7/K6k",
			popeyeInput: "Stipulation #2\nOption Variation",
		});
		await service.autosaveDraft(comp.id, {
			fen: "8/8/8/8/8/8/Q7/K6k",
		});

		const versions = await service.listVersions(comp.id);
		expect(versions.length).to.equal(1);
		expect(versions[0].fen).to.equal("8/8/8/8/8/8/8/K6k");

		const updated = await service.getComposition(comp.id);
		expect(updated!.activeDraft.fen).to.equal("8/8/8/8/8/8/Q7/K6k");
	});

	it("Creates checkpoints and restores previous versions without destroying history", async () => {
		const comp = await service.createComposition({
			title: "Versioned Problem",
			snapshot: {
				fen: "8/8/8/8/8/8/8/K6k",
				stipulation: "#2",
				conditions: ["Circe"],
				twins: ["b) wKh1-->g1"],
				popeyeInput: "Stipulation #2\nCondition Circe",
				solution: "1.Qa1!",
			},
			initialCheckpointLabel: "v1",
		});

		const v2 = await service.createCheckpoint(comp.id, "v2", "Moved king", {
			...comp.activeDraft,
			fen: "8/8/8/8/8/8/8/1K5k",
			solution: "1.Kb2!",
		});

		const versions = await service.listVersions(comp.id);
		expect(versions.length).to.equal(2);
		const v1 = versions.find(v => v.label === "v1")!;

		// Restore v1 into activeDraft
		const restored = await service.restoreVersion(comp.id, v1.id);
		expect(restored.activeDraft.fen).to.equal("8/8/8/8/8/8/8/K6k");
		expect(restored.activeDraft.conditions).to.eql(["Circe"]);
		expect(restored.activeDraft.twins).to.eql(["b) wKh1-->g1"]);
		expect(restored.currentVersionId).to.equal(v1.id);

		// History is preserved intact
		const afterRestore = await service.listVersions(comp.id);
		expect(afterRestore.length).to.equal(2);
		expect(afterRestore.some(v => v.id === v2.id)).to.be.true;
	});

	it("Filters compositions by search, folder, stipulation, tag, status, and date", async () => {
		const c1 = await service.createComposition({
			title: "Alpha",
			status: "final",
			snapshot: { stipulation: "#2", authors: ["Bob"], tags: ["theme", "pin"] },
		});
		const c2 = await service.createComposition({
			title: "Beta",
			status: "draft",
			snapshot: { stipulation: "h#3", authors: ["Alice"], tags: ["fairy"] },
		});

		const all = [c1, c2];
		expect(filterCompositions(all, { status: "final" }).map(c => c.id)).to.eql([c1.id]);
		expect(filterCompositions(all, { tag: "fairy" }).map(c => c.id)).to.eql([c2.id]);
		expect(filterCompositions(all, { stipulation: "#2" }).map(c => c.id)).to.eql([c1.id]);
		expect(filterCompositions(all, { search: "alice" }).map(c => c.id)).to.eql([c2.id]);
	});

	it("Exports and imports full-library JSON backups preserving complete version histories", async () => {
		const folder = await service.createFolder("Archive");
		const comp = await service.createComposition({
			title: "Backup Target",
			folderId: folder.id,
			status: "published",
			snapshot: {
				fen: "8/8/8/8/8/8/8/K6k",
				stipulation: "#3",
				authors: ["Composer X"],
				tags: ["royal"],
			},
			initialCheckpointLabel: "v1",
		});
		await service.createCheckpoint(comp.id, "v2", "Second pass", {
			...comp.activeDraft,
			fen: "8/8/8/8/8/8/R7/K6k",
		});

		const backup = await service.exportLibraryBackup();
		expect(backup.format).to.equal(LIBRARY_BACKUP_FORMAT);
		expect(backup.schemaVersion).to.equal(LIBRARY_BACKUP_SCHEMA_VERSION);
		expect(backup.folders.length).to.equal(1);
		expect(backup.compositions.length).to.equal(1);
		expect(backup.versions.length).to.equal(2);

		// Import into a brand-new database
		const { service: targetService } = createTestService();
		const stats = await targetService.importLibraryBackup(JSON.stringify(backup), "replace");
		expect(stats).to.eql({ folders: 1, compositions: 1, versions: 2 });

		const restoredComp = await targetService.getComposition(comp.id);
		expect(restoredComp?.title).to.equal("Backup Target");
		expect(restoredComp?.status).to.equal("published");
		const restoredVersions = await targetService.listVersions(comp.id);
		expect(restoredVersions.length).to.equal(2);
	});

	it("Persists compositions, drafts, Popeye I/O, and version history across DB reopen (page refresh)", async () => {
		const dbName = `fen-tool-persist-${++dbCounter}`;
		const db1 = new LibraryDatabase(dbName, { indexedDB, IDBKeyRange });
		const s1 = createLibraryService(db1);

		const comp = await s1.createComposition({
			title: "Refresh Persistence",
			status: "final",
			snapshot: {
				fen: "8/8/8/8/8/8/8/K6k",
				stipulation: "#2",
				authors: ["Composer P"],
				tags: ["persistent"],
				popeyeInput: "Stipulation #2\nOption Variation",
				popeyeOutput: "1.Ka1-b1 !",
				solution: "1.Ka1-b1 !",
			},
			initialCheckpointLabel: "v1",
		});
		const v2 = await s1.createCheckpoint(comp.id, "v2", "Second checkpoint", {
			...comp.activeDraft,
			fen: "8/8/8/8/8/8/1R6/K6k",
			popeyeOutput: "1.Rb2-b8 #",
			solution: "1.Rb2-b8 #",
		});
		await s1.autosaveDraft(comp.id, {
			fen: "8/8/8/8/8/8/2R5/K6k",
		});
		db1.close();

		// Simulate page refresh by opening a fresh Dexie instance on the same IndexedDB
		const db2 = new LibraryDatabase(dbName, { indexedDB, IDBKeyRange });
		const s2 = createLibraryService(db2);
		const reloaded = await s2.getComposition(comp.id);
		expect(reloaded).to.not.equal(undefined);
		expect(reloaded!.title).to.equal("Refresh Persistence");
		expect(reloaded!.status).to.equal("final");
		expect(reloaded!.authors).to.eql(["Composer P"]);
		expect(reloaded!.activeDraft.fen).to.equal("8/8/8/8/8/8/2R5/K6k");
		expect(reloaded!.activeDraft.popeyeInput).to.equal("Stipulation #2\nOption Variation");
		expect(reloaded!.activeDraft.popeyeOutput).to.equal("1.Rb2-b8 #");

		const versions = await s2.listVersions(comp.id);
		expect(versions.length).to.equal(2);

		// Restoring v1 must NOT destroy v2
		const v1 = versions.find(v => v.label === "v1")!;
		await s2.restoreVersion(comp.id, v1.id);
		const afterRestoreVersions = await s2.listVersions(comp.id);
		expect(afterRestoreVersions.length).to.equal(2);
		expect(afterRestoreVersions.some(v => v.id === v2.id)).to.be.true;
		db2.close();
	});

	it("Handles 1, 20, and 100 compositions with fairy pieces, long stipulations, and many checkpoints", async () => {
		for(const count of [1, 20, 100]) {
			const { service: s } = createTestService();
			const folder = await s.createFolder(`Collection ${count}`);
			let firstId = "";
			for(let i = 0; i < count; i++) {
				const comp = await s.createComposition({
					title: `Problem #${i + 1}`,
					folderId: folder.id,
					status: i % 3 === 0 ? "published" : (i % 2 === 0 ? "final" : "draft"),
					snapshot: {
						fen: "rnbqkbnr/2-*1p5/8/8/8/8/PPPPPPPP/RNBQKBNR",
						stipulation: i % 2 === 0 ? "ser-h#6" : "h#2.5",
						authors: [`Composer ${i % 5}`],
						tags: ["fairy", i % 2 === 0 ? "series" : "helpmate"],
						conditions: ["Circe", "Madrasi"],
						twins: ["b) wKa1-->b1", "c) Mirror a1<-->h1"],
					},
					initialCheckpointLabel: "v1",
				});
				if(i === 0) {
					firstId = comp.id;
					for(let v = 2; v <= 10; v++) {
						await s.createCheckpoint(comp.id, `v${v}`, `Iteration ${v}`, comp.activeDraft);
					}
				}
			}

			const all = await s.listCompositions();
			expect(all.length).to.equal(count);
			const counts = await s.getVersionCounts();
			expect(counts[firstId]).to.equal(10);

			const filtered = filterCompositions(all, { stipulation: "ser-h#6" });
			expect(filtered.length).to.equal(Math.ceil(count / 2));

			const backup = await s.exportLibraryBackup();
			expect(backup.compositions.length).to.equal(count);
		}
	});
});

describe("Board Diffing", () => {
	it("Detects moved, added, and removed pieces", () => {
		const fenA = "8/8/8/8/8/8/R7/K6k";
		const fenB = "8/8/8/8/8/8/1R6/K5bk"; // Ra2->b2 (moved), bf1 (added)
		const diff = diffBoards(fenA, fenB);
		expect(diff.moved.length).to.equal(1);
		expect(diff.moved[0].piece).to.equal("R");
		expect(diff.moved[0].fromSquare).to.equal("a2");
		expect(diff.moved[0].toSquare).to.equal("b2");
		expect(diff.added.length).to.equal(1);
		expect(diff.added[0].piece).to.equal("b");
		expect(diff.added[0].square).to.equal("g1");
		expect(diff.removed.length).to.equal(0);
	});

	it("Treats N and S as equivalent knights when neither board uses G/g", () => {
		const diff = diffBoards("8/8/8/8/8/8/8/N6k", "8/8/8/8/8/8/8/S6k");
		expect(diff.added.length).to.equal(0);
		expect(diff.removed.length).to.equal(0);
		expect(diff.moved.length).to.equal(0);
	});

	it("Computes comprehensive diffs across board, stipulation, options, twins, metadata, and Popeye results", () => {
		const a = {
			fen: "8/8/8/8/8/8/8/K6k",
			popeyeInput: "Stipulation #2\nOption Variation",
			conditions: ["Circe"],
			twins: ["b) wKa1-->b1"],
			stipulation: "#2",
			authors: ["Alice"],
			tags: ["miniature"],
			notes: "Initial idea",
			solution: "1.Ka1-b1 !",
			popeyeOutput: "1.Ka1-b1 !<br>solution finished.",
			source: "Draftbook",
			date: "2025",
			distinction: "",
		};
		const b = {
			...a,
			fen: "8/8/8/8/8/8/1R6/K6k",
			stipulation: "#3",
			popeyeInput: "Stipulation #3\nOption Variation Duplex",
			conditions: ["Circe", "Madrasi"],
			twins: ["b) wKa1-->b1", "c) Mirror a1<-->h1"],
			authors: ["Alice", "Bob"],
			tags: ["miniature", "duplex"],
			notes: "Added rook and duplex",
			solution: "1.Rb2-b8 #",
			popeyeOutput: "1.Rb2-b8 #<br>solution finished.",
			source: "Problemist",
			date: "2026",
			distinction: "1st Prize",
		};
		const diff = diffSnapshots(a, b);
		expect(diff.board.added.length).to.equal(1);
		expect(diff.board.added[0].square).to.equal("b2");

		const fields = diff.metadata.map(m => m.field);
		expect(fields).to.include("FEN");
		expect(fields).to.include("Stipulation");
		expect(fields).to.include("Options");
		expect(fields).to.include("Conditions");
		expect(fields).to.include("Twins");
		expect(fields).to.include("Authors");
		expect(fields).to.include("Tags");
		expect(fields).to.include("Source");
		expect(fields).to.include("Date");
		expect(fields).to.include("Distinction");
		expect(fields).to.include("Popeye Input");
		expect(fields).to.include("Popeye Output");
		expect(fields).to.include("Solution");
		expect(fields).to.include("Notes");

		const optDiff = diff.metadata.find(m => m.field === "Options")!;
		expect(optDiff.before).to.equal("Variation");
		expect(optDiff.after).to.equal("Variation, Duplex");

		const outDiff = diff.metadata.find(m => m.field === "Popeye Output")!;
		expect(outDiff.before).to.equal("1.Ka1-b1 !\nsolution finished.");
		expect(outDiff.after).to.equal("1.Rb2-b8 #\nsolution finished.");
	});
});

describe("Enhanced Olive (.olv) Import & Export", () => {
	it("Preserves authors, twins, conditions, source, date, distinction, and keywords", () => {
		const olv = `---
authors:
  - Jane Doe
  - John Smith
source: Problemist
date: 2024
distinction: 1st Prize
stipulation: "#2"
algebraic:
  white:
    - Ka1
    - Rb2
  black:
    - Kh8
options:
  - Circe
  - Variation
twins:
  b: "bRf5"
  c: "Mirror a1<-->h1"
keywords:
  - Mate in 2
  - Circe
comments:
  - "Test comment"
solution: "1.Rb2-b8 #"
`;
		const parsed = parseOliveCompositions(olv);
		expect(parsed).to.not.equal(null);
		expect(parsed!.length).to.equal(1);
		const item = parsed![0];
		expect(item.snapshot.authors).to.eql(["Jane Doe", "John Smith"]);
		expect(item.snapshot.source).to.equal("Problemist");
		expect(item.snapshot.date).to.equal("2024");
		expect(item.snapshot.distinction).to.equal("1st Prize");
		expect(item.snapshot.conditions).to.eql(["Circe"]);
		expect(item.snapshot.twins).to.eql(["b) bRf5", "c) Mirror a1<-->h1"]);
		expect(item.snapshot.tags).to.eql(["Mate in 2", "Circe"]);
		expect(item.snapshot.popeyeInput).to.include("Twin bRf5");
		expect(item.snapshot.popeyeInput).to.include("Condition Circe");

		const exported = exportOliveComposition(item.snapshot, item.title);
		const reparsed = parseOliveCompositions(exported);
		expect(reparsed).to.not.equal(null);
		expect(reparsed![0].snapshot.authors).to.eql(["Jane Doe", "John Smith"]);
		expect(reparsed![0].snapshot.twins).to.eql(["b) bRf5", "c) Mirror a1<-->h1"]);
	});

	it("Edits Popeye conditions, twins, and options cleanly", () => {
		let input = "BeginProblem\nStipulation #2";
		input = addPopeyeCondition(input, "Circe");
		input = addPopeyeCondition(input, "Madrasi");
		input = addPopeyeTwin(input, "Move a1 b2");
		input = togglePopeyeOption(input, "Try");
		input = togglePopeyeOption(input, "SetPlay");

		const parsed = parsePopeyeDirectives(input);
		expect(parsed.conditions).to.eql(["Circe", "Madrasi"]);
		expect(parsed.twins).to.eql(["Move a1 b2"]);
		expect(parsed.options).to.eql(["Try", "SetPlay"]);

		input = removePopeyeCondition(input, "Circe");
		input = removePopeyeTwin(input, 0);
		input = togglePopeyeOption(input, "Try");
		const after = parsePopeyeDirectives(input);
		expect(after.conditions).to.eql(["Madrasi"]);
		expect(after.twins).to.eql([]);
		expect(after.options).to.eql(["SetPlay"]);
	});

	it("Builds fairy piece catalog from existing definitions and formats white/black/neutral tokens", () => {
		const catalog = getFairyCatalog();
		expect(catalog.length).to.be.greaterThan(20);
		const grasshopper = catalog.find(e => e.popeyeCode === "G" && e.fenKey === "*2Q");
		expect(grasshopper).to.not.equal(undefined);
		expect(grasshopper!.name).to.equal("Grasshopper");

		expect(formatFairyToken("*2Q", "w")).to.equal("*2Q");
		expect(formatFairyToken("*2Q", "b")).to.equal("*2q");
		expect(formatFairyToken("*2Q", "n")).to.equal("-*2Q");

		expect(getFairyMappingState("*2Q", "G", { "*2Q": "G" })).to.equal("active");
		expect(getFairyMappingState("*2Q", "G", { "*2Q": "EQ" })).to.equal("conflict");
		expect(getFairyMappingState("*2Q", "G", {})).to.equal("unmapped");
	});

	it("Previews Olive, JSON backup, JSON composition, and PGN imports with warnings and duplicate detection", async () => {
		const { service } = createTestService();
		const existing = await service.createComposition({
			title: "Existing Problem",
			snapshot: { fen: "8/8/8/8/8/2K5/8/k1R5", stipulation: "#2" },
		});

		const olv = `---
algebraic:
  white: [Kc3, Rc1]
  black: [Ka1]
stipulation: "#2"
custom_unsupported_field: "extra"
---
algebraic:
  white: [Ke1, Qd1]
  black: [Ke8]
stipulation: "#3"
`;
		const olivePreview = previewImportFile("club-tourney.olv", olv, [existing]);
		expect(olivePreview.kind).to.equal("olive");
		if(olivePreview.kind === "olive") {
			expect(olivePreview.suggestedCollection).to.equal("club-tourney");
			expect(olivePreview.items.length).to.equal(2);
			expect(olivePreview.warnings.length).to.equal(1);
			expect(olivePreview.warnings[0]).to.include("custom_unsupported_field");
		}

		const singleExport = await service.exportSingleComposition(existing.id);
		const jsonPreview = previewImportFile("existing.json", JSON.stringify(singleExport), [existing]);
		expect(jsonPreview.kind).to.equal("json-composition");
		if(jsonPreview.kind === "json-composition") {
			expect(jsonPreview.isDuplicate).to.equal(true);
		}

		const backup = await service.exportLibraryBackup();
		const backupPreview = previewImportFile("backup.json", JSON.stringify(backup), [existing]);
		expect(backupPreview.kind).to.equal("json-backup");
		if(backupPreview.kind === "json-backup") {
			expect(backupPreview.duplicateTitles).to.eql(["Existing Problem"]);
		}

		const pgn = `[Event "Study #1"]
[White "Composer A"]
[FEN "8/8/8/8/8/2K5/8/k1R5 w - - 0 1"]
[SetUp "1"]

1. Rc8 # *`;
		const pgnPreview = previewImportFile("studies.pgn", pgn, [existing]);
		expect(pgnPreview.kind).to.equal("pgn");
		if(pgnPreview.kind === "pgn") {
			expect(pgnPreview.items.length).to.equal(1);
			expect(pgnPreview.items[0].title).to.equal("Study #1");
			expect(pgnPreview.items[0].positionSource).to.equal("FEN tag");
		}

		expect(() => previewImportFile("bad.json", "{not-json", [])).to.throw();
		expect(() => previewImportFile("empty.pgn", "not a pgn", [])).to.throw();
	});

	it("Provides stipulation presets, descriptions, and non-destructive Popeye input sync", () => {
		expect(COMMON_STIPULATIONS.some(s => s.value === "#2")).to.equal(true);
		expect(COMMON_STIPULATIONS.some(s => s.value === "h#2")).to.equal(true);
		expect(describeStipulation("#2")).to.equal("Direct mate in 2");
		expect(describeStipulation("h#2.5")).to.equal("Helpmate in 2.5");
		expect(describeStipulation("s#3")).to.equal("Selfmate in 3");
		expect(describeStipulation("ser-h#5")).to.equal("Series helpmate in 5");
		expect(describeStipulation("dia4.0")).to.equal("Proof game (4.0 moves)");

		const input = "Condition Circe\nStipulation #2\nTwin Move a1 b2\nOption Variation";
		const updated = syncStipulationToPopeyeInput(input, "h#3");
		expect(updated).to.include("Condition Circe");
		expect(updated).to.include("Stipulation h#3");
		expect(updated).to.include("Twin Move a1 b2");
		expect(updated).to.include("Option Variation");
		expect(extractStipulationFromPopeyeInput(updated)).to.equal("h#3");

		const inserted = syncStipulationToPopeyeInput("Condition Madrasi", "s#2");
		expect(inserted).to.equal("Stipulation s#2\nCondition Madrasi");
	});

	it("Formats direct mates, helpmates, selfmates, twins, and fairy solutions compactly and falls back safely", () => {
		const mate2 = "Popeye wasm-32Bit v4.87 (512 MB)<br><br>   1.d2-d4 ! threat:<br>          2.Qb6-c5 #<br>      1...c4*d3 ep.<br>          2.Sd1*e3 #<br>      1...e4*d3 ep.<br>          2.Sd1*c3 #<br><br><br>solution finished. Time = 0.060 s<br><br><br>";
		const r2 = formatCompactSolution(mate2);
		expect(r2.ok).to.equal(true);
		expect(r2.compact).to.include("1.d4!");
		expect(r2.compact).to.include("(thr. 2.Qc5#)");
		expect(r2.compact).to.include("1...cxd3 e.p. 2.Sxe3#");
		expect(r2.raw).to.include("1.d2-d4 !");

		const helpmate = "Popeye wasm-32Bit v4.87 (512 MB)<br><br>  1.Bd8-f6 Ba3-b2   2.0-0 e5*f6   3.Kg8-h8 f6-f7 #<br><br>  1.Ke2-f3 Rh8-f8 +   2.Kf3-g4 Rf8-f4 +   3.Kg4-h5 Rf4-h4 #<br><br>solution finished. Time = 1.008 s<br><br><br>";
		const rh = formatCompactSolution(helpmate);
		expect(rh.ok).to.equal(true);
		expect(rh.compact).to.include("1.Bf6 Bb2 2.0-0 exf6 3.Kh8 f7#");
		expect(rh.compact).to.include("1.Kf3 Rf8+ 2.Kg4 Rf4+ 3.Kh5 Rh4#");

		const twinSelfmate = "Popeye wasm-32Bit v4.87 (512 MB)<br><br>a) <br><br>  1.h4-h3 Sg6-f4   2.h3*g2 Sf4-h5 #<br><br>b) wKe2--&gt;e1  s#2  <br><br>   1.0-0 ! zugzwang.<br>      1...h4-h3<br>          2.Bg2-h1<br>              2...h3-h2 #<br><br><br>solution finished. Time = 0.084 s<br><br><br>";
		const rt = formatCompactSolution(twinSelfmate);
		expect(rt.ok).to.equal(true);
		expect(rt.compact).to.include("a)");
		expect(rt.compact).to.include("b) wKe2-->e1 s#2");
		expect(rt.compact).to.include("1.0-0! zz.");
		expect(rt.compact).to.include("1...h3 2.Bh1 2...h2#");

		const fairyTwin = "Popeye wasm-32Bit v4.87 (512 MB)<br><br>b) nPf2  <br><br>  1.nPf2-f1=nS f7-f8=Q   2.nSf1-d2 Qf8-a3 #<br><br>solution finished. Time = 0.068 s";
		const rf = formatCompactSolution(fairyTwin);
		expect(rf.ok).to.equal(true);
		expect(rf.compact).to.include("1.nPf1=nS f8=Q 2.nSd2 Qa3#");

		const unsupported = formatCompactSolution("Popeye wasm-32Bit v4.87 (512 MB)<br><br>Sorry, no solution found.<br><br>solution finished. Time = 0.010 s");
		expect(unsupported.ok).to.equal(false);
		expect(unsupported.reason).to.be.a("string");
		expect(unsupported.compact).to.equal(unsupported.raw);
	});

	it("Autosaves draft changes and preserves data when switching between compositions", async () => {
		const { service } = createTestService();
		const a = await service.createComposition({
			title: "Comp A",
			snapshot: { fen: "8/8/8/8/8/2K5/8/k1R5", stipulation: "#2" },
		});
		const b = await service.createComposition({
			title: "Comp B",
			snapshot: { fen: "8/8/8/8/8/8/4K3/k6Q", stipulation: "#3" },
		});

		await service.autosaveDraft(a.id, {
			...a.activeDraft,
			fen: "8/8/8/8/8/2K5/1R6/k7",
			stipulation: "#2",
			popeyeInput: "Stipulation #2",
		});

		const reloadedA = await service.getComposition(a.id);
		const reloadedB = await service.getComposition(b.id);
		expect(reloadedA?.activeDraft.fen).to.equal("8/8/8/8/8/2K5/1R6/k7");
		expect(reloadedB?.activeDraft.stipulation).to.equal("#3");
	});
});
