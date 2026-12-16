import { computed, nextTick, reactive, watch } from "vue";

import { state, status, noEditing } from "app/store";
import { currentFEN, setFEN } from "app/interface/squares";
import { DEFAULT } from "app/meta/fen";
import { setOption } from "app/interface/layout";
import { redrawSDK } from "app/api/sdk-base";
import { LibraryService, createEmptySnapshot, filterCompositions } from "./library";
import { exportOliveComposition } from "../popeye/olive";
import { Popeye } from "../popeye/popeye";

import type { CompositionFilter } from "./library";
import type {
	CompositionSnapshot,
	CompositionStatus,
	CompositionVersion,
	LibraryComposition,
	LibraryFolder,
} from "./types";
import type { PgnPreviewItem } from "./importWorkflow";

export interface ComparePair {
	left: CompositionSnapshot;
	right: CompositionSnapshot;
	leftLabel: string;
	rightLabel: string;
}

export const workspace = reactive({
	initialized: false,
	folders: [] as LibraryFolder[],
	compositions: [] as LibraryComposition[],
	versionCounts: {} as Record<string, number>,
	activeCompositionId: null as string | null,
	activeVersions: [] as CompositionVersion[],
	savingState: "idle" as "idle" | "saving" | "saved",
	lastSavedAt: null as number | null,
	showHistoryDrawer: true,
	showSettings: false,
	showDatabase: false,
	showExport: false,
	leftPanelOpen: true,
	rightPanelOpen: true,
	leftSection: "compose" as "compose" | "popeye",
	libraryView: "grid" as "grid" | "list",
	theme: "light" as "light" | "dark",
	lastBackupAt: null as number | null,
	comparePair: null as ComparePair | null,
	focusCheckpointTick: 0,
	boardHistory: [] as string[],
	boardHistoryIndex: -1,
	filter: {
		search: "",
		folderId: undefined as string | null | undefined,
		stipulation: "",
		tag: "",
		status: "all" as CompositionStatus | "all",
		dateFrom: undefined as number | undefined,
		dateTo: undefined as number | undefined,
	} satisfies CompositionFilter,
});

export const activeComposition = computed<LibraryComposition | undefined>(() =>
	workspace.compositions.find(c => c.id === workspace.activeCompositionId)
);

export const canUndo = computed<boolean>(() => workspace.boardHistoryIndex > 0);
export const canRedo = computed<boolean>(() =>
	workspace.boardHistoryIndex >= 0 &&
	workspace.boardHistoryIndex < workspace.boardHistory.length - 1
);

export const filteredCompositions = computed<LibraryComposition[]>(() =>
	filterCompositions(workspace.compositions, workspace.filter)
);

export const allTags = computed<string[]>(() => {
	const set = new Set<string>();
	for(const c of workspace.compositions) {
		for(const t of c.tags) set.add(t);
	}
	return [...set].sort((a, b) => a.localeCompare(b));
});

export const allStipulations = computed<string[]>(() => {
	const set = new Set<string>();
	for(const c of workspace.compositions) {
		if(c.stipulation) set.add(c.stipulation);
	}
	return [...set].sort((a, b) => a.localeCompare(b));
});

const ACTIVE_COMP_KEY = "fen-tool:active-composition";
const THEME_KEY = "problemarium:theme";
const BACKUP_AT_KEY = "problemarium:last-backup-at";

function loadLastBackupAt(): number | null {
	try {
		const raw = localStorage.getItem(BACKUP_AT_KEY);
		const num = raw ? Number(raw) : NaN;
		return Number.isFinite(num) && num > 0 ? num : null;
	} catch {
		return null;
	}
}

function recordBackupAt(ts: number): void {
	workspace.lastBackupAt = ts;
	try {
		localStorage.setItem(BACKUP_AT_KEY, String(ts));
	} catch {
		// ignore
	}
}

const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

export const backupHealth = computed(() => {
	if(workspace.compositions.length === 0) {
		return {
			status: "recent" as const,
			label: "Stored locally on this device",
			needsReminder: false,
		};
	}
	if(!workspace.lastBackupAt) {
		return {
			status: "never" as const,
			label: "Stored locally · No backup exported yet",
			needsReminder: true,
		};
	}
	const dateStr = new Date(workspace.lastBackupAt).toLocaleDateString();
	const stale = Date.now() - workspace.lastBackupAt > SEVEN_DAYS_MS;
	if(stale) {
		return {
			status: "stale" as const,
			label: `Last backup: ${dateStr} · Backup recommended`,
			needsReminder: true,
		};
	}
	return {
		status: "recent" as const,
		label: `Last backup: ${dateStr}`,
		needsReminder: false,
	};
});

function applyTheme(theme: "light" | "dark"): void {
	if(typeof document === "undefined") return;
	document.documentElement.dataset.theme = theme;
}

function initTheme(): "light" | "dark" {
	try {
		const saved = localStorage.getItem(THEME_KEY);
		if(saved === "light" || saved === "dark") {
			applyTheme(saved);
			return saved;
		}
	} catch {
		// ignore
	}
	applyTheme("light");
	return "light";
}

let suppressAutosave = false;
let suppressHistory = false;
let autosaveTimer: ReturnType<typeof setTimeout> | null = null;

function resetBoardHistory(fen: string): void {
	workspace.boardHistory = [fen];
	workspace.boardHistoryIndex = 0;
}

function pushBoardHistory(fen: string): void {
	if(suppressHistory || noEditing() || status.dragging || !fen) return;
	const current = workspace.boardHistory[workspace.boardHistoryIndex];
	if(current === fen) return;
	const next = workspace.boardHistory.slice(0, workspace.boardHistoryIndex + 1);
	next.push(fen);
	const MAX_HISTORY = 60;
	if(next.length > MAX_HISTORY) next.shift();
	workspace.boardHistory = next;
	workspace.boardHistoryIndex = next.length - 1;
}

function saveActiveCompSession(id: string | null): void {
	try {
		if(id) sessionStorage.setItem(ACTIVE_COMP_KEY, id);
		else sessionStorage.removeItem(ACTIVE_COMP_KEY);
	} catch {
		// ignore unavailable sessionStorage
	}
}

function loadActiveCompSession(): string | null {
	try {
		return sessionStorage.getItem(ACTIVE_COMP_KEY);
	} catch {
		return null;
	}
}

function stripHtmlOutput(html: string): string {
	return html.replace(/<br>/g, "\n").replace(/<[^>]+>/g, "").trim();
}

export function extractConditionsAndTwins(popeyeInput: string): {
	stipulation: string;
	conditions: string[];
	twins: string[];
} {
	const lines = popeyeInput.split(/\r?\n/);
	let stipulation = "";
	const conditions: string[] = [];
	const twins: string[] = [];

	for(const raw of lines) {
		const line = raw.trim();
		if(!line) continue;
		const stipMatch = line.match(/^stip(?:ulation)?\s+(.+)$/i);
		if(stipMatch) {
			stipulation = stipMatch[1].trim();
			continue;
		}
		const condMatch = line.match(/^cond(?:ition)?\s+(.+)$/i);
		if(condMatch) {
			conditions.push(...condMatch[1].trim().split(/\s+/));
			continue;
		}
		const twinMatch = line.match(/^twin\s+(.+)$/i);
		if(twinMatch) {
			twins.push(twinMatch[1].trim());
		}
	}

	return { stipulation, conditions, twins };
}

export function captureLiveSnapshot(base?: CompositionSnapshot): CompositionSnapshot {
	const popeyeInput = state.popeye.input;
	const popeyeOutput = state.popeye.intOutput || state.popeye.output;
	const extracted = extractConditionsAndTwins(popeyeInput);
	const current = base ?? activeComposition.value?.activeDraft ?? createEmptySnapshot();

	return {
		...current,
		fen: currentFEN.value || current.fen,
		popeyeInput,
		popeyeOutput,
		stipulation: extracted.stipulation || current.stipulation,
		conditions: extracted.conditions.length ? extracted.conditions : current.conditions,
		twins: extracted.twins.length ? extracted.twins : current.twins,
		solution: popeyeOutput ? stripHtmlOutput(popeyeOutput) : current.solution,
	};
}

async function refreshList(): Promise<void> {
	const [folders, compositions, versionCounts] = await Promise.all([
		LibraryService.listFolders(),
		LibraryService.listCompositions(),
		LibraryService.getVersionCounts(),
	]);
	workspace.folders = folders;
	workspace.compositions = compositions;
	workspace.versionCounts = versionCounts;
}

async function flushAutosave(): Promise<void> {
	if(autosaveTimer) {
		clearTimeout(autosaveTimer);
		autosaveTimer = null;
	}
	const compId = workspace.activeCompositionId;
	if(suppressAutosave || !compId || noEditing()) return;
	const snapshot = captureLiveSnapshot();
	const updated = await LibraryService.autosaveDraft(compId, snapshot);
	if(updated) {
		const idx = workspace.compositions.findIndex(c => c.id === compId);
		if(idx >= 0) workspace.compositions[idx] = updated;
		workspace.lastSavedAt = updated.updatedAt;
	}
	workspace.savingState = "saved";
}

function scheduleAutosave(): void {
	if(suppressAutosave || !workspace.activeCompositionId || noEditing()) return;
	const compId = workspace.activeCompositionId;
	workspace.savingState = "saving";
	if(autosaveTimer) clearTimeout(autosaveTimer);
	autosaveTimer = setTimeout(async () => {
		autosaveTimer = null;
		if(suppressAutosave || workspace.activeCompositionId !== compId || noEditing()) {
			workspace.savingState = "idle";
			return;
		}
		await flushAutosave();
	}, 500);
}

export const Workspace = {
	async init(): Promise<void> {
		if(workspace.initialized) return;
		workspace.theme = initTheme();
		workspace.lastBackupAt = loadLastBackupAt();
		await refreshList();

		const savedActiveId = loadActiveCompSession();
		if(savedActiveId && state.tab !== 9) {
			const comp = await LibraryService.getComposition(savedActiveId);
			if(comp) {
				await this.openComposition(comp.id, state.tab);
			} else {
				saveActiveCompSession(null);
			}
		}

		workspace.initialized = true;

		watch(
			() => [currentFEN.value, state.popeye.input, state.popeye.intOutput],
			() => scheduleAutosave()
		);

		watch(
			() => [currentFEN.value, status.dragging],
			() => pushBoardHistory(currentFEN.value),
			{ flush: "sync" }
		);

		resetBoardHistory(currentFEN.value || DEFAULT);

		watch(
			() => [workspace.leftPanelOpen, workspace.rightPanelOpen],
			() => {
				if(state.tab !== 9) nextTick(() => setOption({}, true));
			}
		);

		window.addEventListener("beforeunload", () => {
			void flushAutosave();
		});
		document.addEventListener("visibilitychange", () => {
			if(document.visibilityState === "hidden") void flushAutosave();
		});
	},

	toggleTheme(): void {
		const next = workspace.theme === "dark" ? "light" : "dark";
		workspace.theme = next;
		applyTheme(next);
		try {
			localStorage.setItem(THEME_KEY, next);
		} catch {
			// ignore
		}
	},

	async returnToLibrary(): Promise<void> {
		await flushAutosave();
		state.tab = 9;
		await refreshList();
		nextTick(() => redrawSDK());
	},

	async openScratchEditor(): Promise<void> {
		await flushAutosave();
		if(state.popeye.playing) Popeye.exit();
		workspace.activeCompositionId = null;
		workspace.activeVersions = [];
		saveActiveCompSession(null);
		suppressHistory = true;
		try {
			setFEN(DEFAULT, true);
			state.popeye.input = "";
			state.popeye.output = "";
			state.popeye.intOutput = "";
			state.popeye.intInput = "";
			state.popeye.initFEN = "";
			state.popeye.error = false;
			resetBoardHistory(DEFAULT);
		} finally {
			suppressHistory = false;
		}
		workspace.leftSection = "compose";
		state.tab = 0;
		nextTick(() => setOption({}, true));
	},

	undoBoard(): void {
		if(!canUndo.value || noEditing()) return;
		suppressHistory = true;
		try {
			workspace.boardHistoryIndex--;
			setFEN(workspace.boardHistory[workspace.boardHistoryIndex], true);
		} finally {
			suppressHistory = false;
		}
	},

	redoBoard(): void {
		if(!canRedo.value || noEditing()) return;
		suppressHistory = true;
		try {
			workspace.boardHistoryIndex++;
			setFEN(workspace.boardHistory[workspace.boardHistoryIndex], true);
		} finally {
			suppressHistory = false;
		}
	},

	detachActiveComposition(): void {
		workspace.activeCompositionId = null;
		workspace.activeVersions = [];
		saveActiveCompSession(null);
	},

	async refresh(): Promise<void> {
		await refreshList();
		if(workspace.activeCompositionId) {
			workspace.activeVersions = await LibraryService.listVersions(workspace.activeCompositionId);
		}
	},

	async createNew(options?: {
		title?: string;
		folderId?: string | null;
		fromCurrentBoard?: boolean;
		openInEditor?: boolean;
	}): Promise<LibraryComposition> {
		const snapshot = options?.fromCurrentBoard
			? captureLiveSnapshot(createEmptySnapshot())
			: createEmptySnapshot();
		const comp = await LibraryService.createComposition({
			title: options?.title ?? "Untitled Composition",
			folderId: options?.folderId ?? (workspace.filter.folderId ?? null),
			snapshot,
			initialCheckpointLabel: "Initial",
		});
		await refreshList();
		if(options?.openInEditor !== false) {
			await this.openComposition(comp.id);
		}
		return comp;
	},

	async openComposition(id: string, targetTab = 0): Promise<void> {
		if(workspace.activeCompositionId && workspace.activeCompositionId !== id) {
			await flushAutosave();
		}
		const comp = await LibraryService.getComposition(id);
		if(!comp) return;

		if(state.popeye.playing) Popeye.exit();

		suppressAutosave = true;
		suppressHistory = true;
		try {
			workspace.activeCompositionId = comp.id;
			saveActiveCompSession(comp.id);
			workspace.activeVersions = await LibraryService.listVersions(comp.id);
			const draft = comp.activeDraft;
			setFEN(draft.fen, true);
			resetBoardHistory(currentFEN.value || draft.fen);
			state.popeye.input = draft.popeyeInput;
			state.popeye.intOutput = draft.popeyeOutput;
			state.popeye.output = draft.popeyeOutput;
			state.popeye.initFEN = draft.fen;
			state.popeye.intInput = draft.popeyeInput;
			state.popeye.error = false;
			workspace.savingState = "saved";
			workspace.lastSavedAt = comp.updatedAt;
			if(targetTab === 7) {
				workspace.leftPanelOpen = true;
				workspace.leftSection = "popeye";
				state.compute = "py";
			} else if(targetTab === 0) {
				workspace.leftSection = "compose";
			}
			state.tab = targetTab;
			nextTick(() => setOption({}, true));
		} finally {
			suppressHistory = false;
			setTimeout(() => {
				suppressAutosave = false;
			}, 100);
		}
	},

	async updateMeta(
		id: string,
		patch: Partial<Pick<LibraryComposition, "title" | "stipulation" | "authors" | "tags" | "notes" | "status" | "folderId">>
	): Promise<void> {
		workspace.savingState = "saving";
		const updated = await LibraryService.updateCompositionMeta(id, patch);
		if(updated) {
			const idx = workspace.compositions.findIndex(c => c.id === id);
			if(idx >= 0) workspace.compositions[idx] = updated;
			workspace.lastSavedAt = updated.updatedAt;
		}
		workspace.savingState = "saved";
	},

	flushAutosave,

	async saveCheckpoint(label: string, versionNotes = ""): Promise<CompositionVersion | undefined> {
		const id = workspace.activeCompositionId;
		if(!id) return undefined;
		if(autosaveTimer) {
			clearTimeout(autosaveTimer);
			autosaveTimer = null;
		}
		const snapshot = captureLiveSnapshot();
		const version = await LibraryService.createCheckpoint(id, label, versionNotes, snapshot);
		await this.refresh();
		workspace.savingState = "saved";
		workspace.lastSavedAt = version.createdAt;
		return version;
	},

	async restoreVersion(versionId: string): Promise<void> {
		const id = workspace.activeCompositionId;
		if(!id) return;
		if(state.popeye.playing) Popeye.exit();
		const updated = await LibraryService.restoreVersion(id, versionId);
		suppressAutosave = true;
		try {
			const draft = updated.activeDraft;
			setFEN(draft.fen, true);
			state.popeye.input = draft.popeyeInput;
			state.popeye.intOutput = draft.popeyeOutput;
			state.popeye.output = draft.popeyeOutput;
			state.popeye.initFEN = draft.fen;
			state.popeye.intInput = draft.popeyeInput;
			await this.refresh();
			workspace.savingState = "saved";
			workspace.lastSavedAt = updated.updatedAt;
		} finally {
			setTimeout(() => {
				suppressAutosave = false;
			}, 100);
		}
	},

	async deleteVersion(versionId: string): Promise<void> {
		await LibraryService.deleteVersion(versionId);
		await this.refresh();
	},

	async duplicateComposition(id: string): Promise<void> {
		await LibraryService.duplicateComposition(id, true);
		await refreshList();
	},

	async deleteComposition(id: string): Promise<void> {
		await LibraryService.deleteComposition(id);
		if(workspace.activeCompositionId === id) {
			workspace.activeCompositionId = null;
			workspace.activeVersions = [];
			saveActiveCompSession(null);
		}
		await refreshList();
	},

	async createFolder(name: string): Promise<LibraryFolder> {
		const folder = await LibraryService.createFolder(name);
		await refreshList();
		return folder;
	},

	async renameFolder(id: string, name: string): Promise<void> {
		await LibraryService.renameFolder(id, name);
		await refreshList();
	},

	async deleteFolder(id: string): Promise<void> {
		await LibraryService.deleteFolder(id);
		if(workspace.filter.folderId === id) workspace.filter.folderId = undefined;
		await refreshList();
	},

	openComparison(left: CompositionSnapshot, right: CompositionSnapshot, leftLabel: string, rightLabel: string): void {
		workspace.comparePair = { left, right, leftLabel, rightLabel };
	},

	closeComparison(): void {
		workspace.comparePair = null;
	},

	async exportLibraryJson(): Promise<string> {
		const backup = await LibraryService.exportLibraryBackup();
		recordBackupAt(backup.exportedAt);
		return JSON.stringify(backup, null, 2);
	},

	async downloadFullBackup(): Promise<void> {
		const json = await this.exportLibraryJson();
		const date = new Date().toISOString().slice(0, 10);
		const blob = new Blob([json], { type: "application/json" });
		const url = URL.createObjectURL(blob);
		const a = document.createElement("a");
		a.href = url;
		a.download = `problemarium-library-${date}.json`;
		a.click();
		URL.revokeObjectURL(url);
	},

	async exportCompositionJson(id: string): Promise<string | null> {
		const data = await LibraryService.exportSingleComposition(id);
		return data ? JSON.stringify(data, null, 2) : null;
	},

	exportCompositionOlive(comp: LibraryComposition): string {
		return exportOliveComposition(comp.activeDraft, comp.title);
	},

	async resolveCollectionTarget(target: {
		mode: "new" | "existing" | "unfiled";
		newName?: string;
		folderId?: string | null;
	}): Promise<string | null> {
		if(target.mode === "unfiled") return null;
		if(target.mode === "existing") return target.folderId ?? null;
		const name = (target.newName ?? "").trim() || "Imported";
		const existing = workspace.folders.find(f => f.name.toLowerCase() === name.toLowerCase());
		if(existing) return existing.id;
		const created = await LibraryService.createFolder(name);
		workspace.folders = await LibraryService.listFolders();
		return created.id;
	},

	async importBackupJson(content: string, mode: "merge" | "replace"): Promise<{ folders: number; compositions: number; versions: number }> {
		const res = await LibraryService.importLibraryBackup(content, mode);
		await this.refresh();
		return res;
	},

	async importSingleCompositionJson(
		raw: string,
		target: { mode: "new" | "existing" | "unfiled"; newName?: string; folderId?: string | null },
		keepBothOnConflict = true,
	): Promise<{ composition: LibraryComposition; versions: number }> {
		const parsed = JSON.parse(raw) as { composition: LibraryComposition; versions?: CompositionVersion[] };
		const folderId = await this.resolveCollectionTarget(target);
		const comp = structuredClone(parsed.composition);
		const versions = structuredClone(parsed.versions ?? []);
		const exists = workspace.compositions.some(c => c.id === comp.id);
		if(exists && keepBothOnConflict) {
			const newCompId = crypto.randomUUID();
			const versionIdMap = new Map<string, string>();
			for(const v of versions) {
				const newVid = crypto.randomUUID();
				versionIdMap.set(v.id, newVid);
				v.id = newVid;
				v.compositionId = newCompId;
			}
			comp.id = newCompId;
			if(comp.currentVersionId && versionIdMap.has(comp.currentVersionId)) {
				comp.currentVersionId = versionIdMap.get(comp.currentVersionId) ?? null;
			}
		}
		comp.folderId = folderId;
		await LibraryService.importLibraryBackup({
			format: "fen-tool-composition",
			schemaVersion: 1,
			composition: comp,
			versions,
		});
		await this.refresh();
		return { composition: comp, versions: versions.length };
	},

	async importOliveToCollection(
		content: string,
		target: { mode: "new" | "existing" | "unfiled"; newName?: string; folderId?: string | null },
	): Promise<LibraryComposition[]> {
		const folderId = await this.resolveCollectionTarget(target);
		const created = await LibraryService.importOliveText(content, folderId);
		await this.refresh();
		return created;
	},

	async importOliveFile(content: string): Promise<LibraryComposition[]> {
		const folderId = typeof workspace.filter.folderId === "string" ? workspace.filter.folderId : null;
		const created = await LibraryService.importOliveText(content, folderId);
		await refreshList();
		return created;
	},

	async importPgnItemsToCollection(
		items: PgnPreviewItem[],
		target: { mode: "new" | "existing" | "unfiled"; newName?: string; folderId?: string | null },
	): Promise<LibraryComposition[]> {
		const folderId = await this.resolveCollectionTarget(target);
		const created: LibraryComposition[] = [];
		for(const item of items) {
			const comp = await LibraryService.createComposition({
				title: item.title,
				folderId,
				snapshot: {
					fen: item.fen,
					popeyeInput: item.popeyeInput,
					stipulation: item.stipulation,
					authors: item.authors,
					source: item.source,
					date: item.date,
					solution: item.solution,
					popeyeOutput: item.solution ? item.solution.replace(/\n/g, "<br>") : "",
				},
				initialCheckpointLabel: "Imported (.pgn)",
			});
			created.push(comp);
		}
		await this.refresh();
		return created;
	},

	async importPgnFile(content: string): Promise<LibraryComposition[]> {
		const { parsePgnFormat } = await import("../project/pgn");
		const entries = parsePgnFormat(content);
		if(!entries?.length) throw new Error("Unable to parse PGN file.");
		const folderId = typeof workspace.filter.folderId === "string" ? workspace.filter.folderId : null;
		const created: LibraryComposition[] = [];
		for(const [i, item] of entries.entries()) {
			const stip = item.popeye?.match(/Stipulation\s+(\S+)/i)?.[1] ?? "";
			const comp = await LibraryService.createComposition({
				title: `PGN Problem #${i + 1}${stip ? ` (${stip})` : ""}`,
				folderId,
				snapshot: {
					fen: item.fen,
					popeyeInput: item.popeye ?? "",
					stipulation: stip,
					solution: item.solution ?? "",
					popeyeOutput: item.solution ? item.solution.replace(/\n/g, "<br>") : "",
				},
				initialCheckpointLabel: "Imported (.pgn)",
			});
			created.push(comp);
		}
		await refreshList();
		return created;
	},
};
