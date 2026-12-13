import { db } from "./db";
import { parseOliveCompositions } from "../popeye/olive";
import { DEFAULT } from "app/meta/fen";
import {
	LIBRARY_BACKUP_FORMAT,
	LIBRARY_BACKUP_SCHEMA_VERSION,
} from "./types";

import type { LibraryDatabase } from "./db";
import type {
	CompositionSnapshot,
	CompositionStatus,
	CompositionVersion,
	LibraryBackupV1,
	LibraryComposition,
	LibraryFolder,
	SingleCompositionExportV1,
} from "./types";

function uid(): string {
	if(typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
		return crypto.randomUUID();
	}
	return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

function cloneData<T>(value: T): T {
	return JSON.parse(JSON.stringify(value)) as T;
}

export function createEmptySnapshot(overrides?: Partial<CompositionSnapshot>): CompositionSnapshot {
	return {
		fen: DEFAULT,
		popeyeInput: "",
		conditions: [],
		twins: [],
		stipulation: "",
		authors: [],
		tags: [],
		notes: "",
		solution: "",
		popeyeOutput: "",
		...cloneData(overrides ?? {}),
	};
}

export interface CompositionFilter {
	search?: string;
	folderId?: string | null;
	stipulation?: string;
	tag?: string;
	status?: CompositionStatus | "all";
	dateFrom?: number;
	dateTo?: number;
}

export function filterCompositions(
	items: LibraryComposition[],
	filter: CompositionFilter
): LibraryComposition[] {
	const search = filter.search?.trim().toLowerCase() ?? "";
	const stip = filter.stipulation?.trim().toLowerCase() ?? "";
	const tag = filter.tag?.trim().toLowerCase() ?? "";

	return items.filter(item => {
		if(filter.folderId !== undefined && item.folderId !== filter.folderId) {
			return false;
		}
		if(filter.status && filter.status !== "all" && item.status !== filter.status) {
			return false;
		}
		if(stip && !item.stipulation.toLowerCase().includes(stip)) {
			return false;
		}
		if(tag && !item.tags.some(t => t.toLowerCase() === tag)) {
			return false;
		}
		if(filter.dateFrom !== undefined && item.updatedAt < filter.dateFrom) {
			return false;
		}
		if(filter.dateTo !== undefined && item.updatedAt > filter.dateTo) {
			return false;
		}
		if(search) {
			const haystack = [
				item.title,
				item.stipulation,
				item.notes,
				...item.authors,
				...item.tags,
				item.activeDraft.fen,
				item.activeDraft.source ?? "",
				item.activeDraft.distinction ?? "",
			].join("\n").toLowerCase();
			if(!haystack.includes(search)) return false;
		}
		return true;
	});
}

export function createLibraryService(database: LibraryDatabase = db) {
	return {
		// ------------------------------------------------------------------
		// Folders
		// ------------------------------------------------------------------
		async listFolders(): Promise<LibraryFolder[]> {
			return database.folders.orderBy("name").toArray();
		},

		async createFolder(name: string, parentId: string | null = null): Promise<LibraryFolder> {
			const trimmed = name.trim() || "Untitled Collection";
			const now = Date.now();
			const folder: LibraryFolder = {
				id: uid(),
				name: trimmed,
				parentId,
				createdAt: now,
				updatedAt: now,
			};
			await database.folders.add(folder);
			return folder;
		},

		async renameFolder(id: string, name: string): Promise<void> {
			const trimmed = name.trim();
			if(!trimmed) return;
			await database.folders.update(id, { name: trimmed, updatedAt: Date.now() });
		},

		async deleteFolder(id: string): Promise<void> {
			await database.transaction("rw", database.folders, database.compositions, async () => {
				const now = Date.now();
				await database.compositions.where("folderId").equals(id).modify({
					folderId: null,
					updatedAt: now,
				});
				await database.folders.where("parentId").equals(id).modify({
					parentId: null,
					updatedAt: now,
				});
				await database.folders.delete(id);
			});
		},

		// ------------------------------------------------------------------
		// Compositions
		// ------------------------------------------------------------------
		async listCompositions(): Promise<LibraryComposition[]> {
			const list = await database.compositions.orderBy("updatedAt").reverse().toArray();
			return list;
		},

		async getComposition(id: string): Promise<LibraryComposition | undefined> {
			return database.compositions.get(id);
		},

		async createComposition(options: {
			title?: string;
			folderId?: string | null;
			status?: CompositionStatus;
			snapshot?: Partial<CompositionSnapshot>;
			initialCheckpointLabel?: string;
		} = {}): Promise<LibraryComposition> {
			const now = Date.now();
			const snapshot = createEmptySnapshot(options.snapshot);
			const id = uid();
			let currentVersionId: string | null = null;
			let initialVersion: CompositionVersion | null = null;

			if(options.initialCheckpointLabel) {
				currentVersionId = uid();
				initialVersion = {
					...cloneData(snapshot),
					id: currentVersionId,
					compositionId: id,
					label: options.initialCheckpointLabel,
					versionNotes: "",
					createdAt: now,
				};
			}

			const composition: LibraryComposition = {
				id,
				folderId: options.folderId ?? null,
				title: options.title?.trim() || "Untitled Composition",
				stipulation: snapshot.stipulation,
				authors: [...snapshot.authors],
				tags: [...snapshot.tags],
				notes: snapshot.notes,
				status: options.status ?? "draft",
				activeDraft: snapshot,
				currentVersionId,
				createdAt: now,
				updatedAt: now,
			};

			await database.transaction("rw", database.compositions, database.versions, async () => {
				await database.compositions.add(composition);
				if(initialVersion) {
					await database.versions.add(initialVersion);
				}
			});

			return composition;
		},

		async updateCompositionMeta(
			id: string,
			patch: Partial<Pick<LibraryComposition, "title" | "stipulation" | "authors" | "tags" | "notes" | "status" | "folderId">>
		): Promise<LibraryComposition | undefined> {
			const existing = await database.compositions.get(id);
			if(!existing) return undefined;

			const now = Date.now();
			const updatedDraft: CompositionSnapshot = {
				...existing.activeDraft,
				...(patch.stipulation !== undefined ? { stipulation: patch.stipulation } : {}),
				...(patch.authors !== undefined ? { authors: [...patch.authors] } : {}),
				...(patch.tags !== undefined ? { tags: [...patch.tags] } : {}),
				...(patch.notes !== undefined ? { notes: patch.notes } : {}),
			};

			const updated: LibraryComposition = {
				...existing,
				...cloneData(patch),
				activeDraft: updatedDraft,
				updatedAt: now,
			};
			await database.compositions.put(updated);
			return updated;
		},

		async autosaveDraft(
			id: string,
			draftPatch: Partial<CompositionSnapshot>
		): Promise<LibraryComposition | undefined> {
			const existing = await database.compositions.get(id);
			if(!existing) return undefined;

			const now = Date.now();
			const activeDraft: CompositionSnapshot = {
				...existing.activeDraft,
				...cloneData(draftPatch),
			};

			const updated: LibraryComposition = {
				...existing,
				stipulation: activeDraft.stipulation,
				authors: [...activeDraft.authors],
				tags: [...activeDraft.tags],
				notes: activeDraft.notes,
				activeDraft,
				updatedAt: now,
			};
			await database.compositions.put(updated);
			return updated;
		},

		async duplicateComposition(id: string, includeVersions = true): Promise<LibraryComposition | undefined> {
			const source = await database.compositions.get(id);
			if(!source) return undefined;

			const now = Date.now();
			const newId = uid();
			const versions = includeVersions
				? await database.versions.where("compositionId").equals(id).sortBy("createdAt")
				: [];

			const versionIdMap = new Map<string, string>();
			const clonedVersions: CompositionVersion[] = versions.map((v, idx) => {
				const newVid = uid();
				versionIdMap.set(v.id, newVid);
				return {
					...cloneData(v),
					id: newVid,
					compositionId: newId,
					createdAt: v.createdAt || now + idx,
				};
			});

			const copy: LibraryComposition = {
				...cloneData(source),
				id: newId,
				title: `${source.title} (Copy)`,
				currentVersionId: source.currentVersionId ? (versionIdMap.get(source.currentVersionId) ?? null) : null,
				createdAt: now,
				updatedAt: now,
			};

			await database.transaction("rw", database.compositions, database.versions, async () => {
				await database.compositions.add(copy);
				if(clonedVersions.length) {
					await database.versions.bulkAdd(clonedVersions);
				}
			});

			return copy;
		},

		async deleteComposition(id: string): Promise<void> {
			await database.transaction("rw", database.compositions, database.versions, async () => {
				await database.versions.where("compositionId").equals(id).delete();
				await database.compositions.delete(id);
			});
		},

		// ------------------------------------------------------------------
		// Version History
		// ------------------------------------------------------------------
		async getVersionCounts(): Promise<Record<string, number>> {
			const counts: Record<string, number> = {};
			await database.versions.each(v => {
				counts[v.compositionId] = (counts[v.compositionId] ?? 0) + 1;
			});
			return counts;
		},

		async listVersions(compositionId: string): Promise<CompositionVersion[]> {
			const list = await database.versions
				.where("compositionId")
				.equals(compositionId)
				.sortBy("createdAt");
			return list.reverse();
		},

		async createCheckpoint(
			compositionId: string,
			label: string,
			versionNotes = "",
			snapshotOverride?: CompositionSnapshot
		): Promise<CompositionVersion> {
			const composition = await database.compositions.get(compositionId);
			if(!composition) throw new Error(`Composition not found: ${compositionId}`);

			const now = Date.now();
			const snapshot = cloneData(snapshotOverride ?? composition.activeDraft);
			const existingCount = await database.versions.where("compositionId").equals(compositionId).count();
			const version: CompositionVersion = {
				...snapshot,
				id: uid(),
				compositionId,
				label: label.trim() || `v${existingCount + 1}`,
				versionNotes: versionNotes.trim(),
				createdAt: now,
			};

			const updatedComp: LibraryComposition = {
				...composition,
				stipulation: snapshot.stipulation,
				authors: [...snapshot.authors],
				tags: [...snapshot.tags],
				notes: snapshot.notes,
				activeDraft: cloneData(snapshot),
				currentVersionId: version.id,
				updatedAt: now,
			};

			await database.transaction("rw", database.compositions, database.versions, async () => {
				await database.versions.add(version);
				await database.compositions.put(updatedComp);
			});

			return version;
		},

		async restoreVersion(compositionId: string, versionId: string): Promise<LibraryComposition> {
			const [composition, version] = await Promise.all([
				database.compositions.get(compositionId),
				database.versions.get(versionId),
			]);
			if(!composition) throw new Error(`Composition not found: ${compositionId}`);
			if(!version || version.compositionId !== compositionId) {
				throw new Error(`Version not found: ${versionId}`);
			}

			const snapshot: CompositionSnapshot = {
				fen: version.fen,
				popeyeInput: version.popeyeInput,
				conditions: [...version.conditions],
				twins: [...version.twins],
				stipulation: version.stipulation,
				authors: [...version.authors],
				tags: [...version.tags],
				notes: version.notes,
				solution: version.solution,
				popeyeOutput: version.popeyeOutput,
				...(version.source !== undefined ? { source: version.source } : {}),
				...(version.date !== undefined ? { date: version.date } : {}),
				...(version.distinction !== undefined ? { distinction: version.distinction } : {}),
			};

			const updated: LibraryComposition = {
				...composition,
				stipulation: snapshot.stipulation,
				authors: [...snapshot.authors],
				tags: [...snapshot.tags],
				notes: snapshot.notes,
				activeDraft: snapshot,
				currentVersionId: version.id,
				updatedAt: Date.now(),
			};

			// Never deletes or mutates existing versions in history
			await database.compositions.put(updated);
			return updated;
		},

		async deleteVersion(versionId: string): Promise<void> {
			await database.versions.delete(versionId);
		},

		// ------------------------------------------------------------------
		// Import & Export
		// ------------------------------------------------------------------
		async exportLibraryBackup(): Promise<LibraryBackupV1> {
			const [folders, compositions, versions] = await Promise.all([
				database.folders.toArray(),
				database.compositions.toArray(),
				database.versions.toArray(),
			]);
			return {
				format: LIBRARY_BACKUP_FORMAT,
				schemaVersion: LIBRARY_BACKUP_SCHEMA_VERSION,
				exportedAt: Date.now(),
				folders,
				compositions,
				versions,
			};
		},

		async exportSingleComposition(id: string): Promise<SingleCompositionExportV1 | null> {
			const composition = await database.compositions.get(id);
			if(!composition) return null;
			const versions = await database.versions.where("compositionId").equals(id).sortBy("createdAt");
			return {
				format: "fen-tool-composition",
				schemaVersion: 1,
				exportedAt: Date.now(),
				composition,
				versions,
			};
		},

		async importLibraryBackup(
			input: string | unknown,
			mode: "merge" | "replace" = "merge"
		): Promise<{ folders: number; compositions: number; versions: number }> {
			const parsed = typeof input === "string" ? JSON.parse(input) : input;
			if(!parsed || typeof parsed !== "object") {
				throw new Error("Invalid backup JSON.");
			}

			// Support single-composition export files as well
			if(parsed.format === "fen-tool-composition" && parsed.schemaVersion === 1) {
				const single = parsed as SingleCompositionExportV1;
				if(!single.composition?.id) throw new Error("Invalid composition export.");
				await database.transaction("rw", database.compositions, database.versions, async () => {
					await database.compositions.put(cloneData(single.composition));
					if(Array.isArray(single.versions) && single.versions.length) {
						await database.versions.bulkPut(cloneData(single.versions));
					}
				});
				return {
					folders: 0,
					compositions: 1,
					versions: single.versions?.length ?? 0,
				};
			}

			if(parsed.format !== LIBRARY_BACKUP_FORMAT || parsed.schemaVersion !== LIBRARY_BACKUP_SCHEMA_VERSION) {
				throw new Error("Unsupported backup format or schema version.");
			}

			const backup = parsed as LibraryBackupV1;
			if(
				!Array.isArray(backup.folders) ||
				!Array.isArray(backup.compositions) ||
				!Array.isArray(backup.versions)
			) {
				throw new Error("Malformed backup structure.");
			}

			await database.transaction(
				"rw",
				database.folders,
				database.compositions,
				database.versions,
				async () => {
					if(mode === "replace") {
						await Promise.all([
							database.folders.clear(),
							database.compositions.clear(),
							database.versions.clear(),
						]);
					}
					if(backup.folders.length) await database.folders.bulkPut(cloneData(backup.folders));
					if(backup.compositions.length) await database.compositions.bulkPut(cloneData(backup.compositions));
					if(backup.versions.length) await database.versions.bulkPut(cloneData(backup.versions));
				}
			);

			return {
				folders: backup.folders.length,
				compositions: backup.compositions.length,
				versions: backup.versions.length,
			};
		},

		async importOliveText(
			content: string,
			folderId: string | null = null
		): Promise<LibraryComposition[]> {
			const parsed = parseOliveCompositions(content);
			if(!parsed) throw new Error("Unable to parse Olive (.olv) file.");

			const created: LibraryComposition[] = [];
			for(const item of parsed) {
				const comp = await this.createComposition({
					title: item.title,
					folderId,
					status: "draft",
					snapshot: item.snapshot,
					initialCheckpointLabel: "Imported (.olv)",
				});
				created.push(comp);
			}
			return created;
		},
	};
}

export const LibraryService = createLibraryService();
