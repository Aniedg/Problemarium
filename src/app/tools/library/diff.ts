import { BOARD_SIZE } from "app/meta/constants";
import { inferDimension, parseFEN, toSquare } from "app/meta/fen";

import type { CompositionSnapshot } from "./types";

export interface SquarePieceChange {
	index: number;
	square: string;
	piece: string;
}

export interface MovedPieceChange {
	fromIndex: number;
	toIndex: number;
	fromSquare: string;
	toSquare: string;
	piece: string;
}

export interface BoardDiff {
	width: number;
	height: number;
	added: SquarePieceChange[];
	removed: SquarePieceChange[];
	moved: MovedPieceChange[];
	/** Map from square index (on board A) to diff kind for highlighting. */
	leftHighlights: Record<number, "removed" | "moved-from">;
	/** Map from square index (on board B) to diff kind for highlighting. */
	rightHighlights: Record<number, "added" | "moved-to">;
}

export interface MetadataDiffItem {
	field: string;
	before: string;
	after: string;
}

export interface SnapshotDiff {
	board: BoardDiff;
	metadata: MetadataDiffItem[];
}

function squareName(index: number, w: number, h: number): string {
	const row = Math.floor(index / w);
	const col = index % w;
	return toSquare(row, col, h);
}

function normalizeKnightToken(token: string, hasG: boolean): string {
	if(hasG || !token) return token;
	if(token === "S" || token === "s" || token === "-s") {
		return token.replace("s", "n").replace("S", "N");
	}
	return token;
}

/**
 * Compute piece-level differences between two FEN strings.
 * Pairs identical piece types that disappeared from A and appeared in B
 * by minimum Manhattan distance so moves are clearly distinguished from
 * pure additions/removals.
 */
export function diffBoards(fenA: string, fenB: string): BoardDiff {
	const dimA = inferDimension(fenA);
	const dimB = inferDimension(fenB);
	const width = Math.max(dimA?.w ?? BOARD_SIZE, dimB?.w ?? BOARD_SIZE);
	const height = Math.max(dimA?.h ?? BOARD_SIZE, dimB?.h ?? BOARD_SIZE);

	const rawA = parseFEN(fenA, width, height);
	const rawB = parseFEN(fenB, width, height);
	const hasG = rawA.some(t => /[g]/i.test(t) && !t.startsWith("'")) ||
		rawB.some(t => /[g]/i.test(t) && !t.startsWith("'"));
	const boardA = rawA.map(t => normalizeKnightToken(t, hasG));
	const boardB = rawB.map(t => normalizeKnightToken(t, hasG));

	const removedPool: SquarePieceChange[] = [];
	const addedPool: SquarePieceChange[] = [];

	for(let i = 0; i < width * height; i++) {
		const a = boardA[i] ?? "";
		const b = boardB[i] ?? "";
		if(a === b) continue;
		if(a) removedPool.push({ index: i, square: squareName(i, width, height), piece: a });
		if(b) addedPool.push({ index: i, square: squareName(i, width, height), piece: b });
	}

	const moved: MovedPieceChange[] = [];
	const usedRemoved = new Set<number>();
	const usedAdded = new Set<number>();

	// Build all same-piece candidate pairs sorted by Manhattan distance
	const candidates: { rIdx: number; aIdx: number; dist: number }[] = [];
	for(let r = 0; r < removedPool.length; r++) {
		for(let a = 0; a < addedPool.length; a++) {
			if(removedPool[r].piece !== addedPool[a].piece) continue;
			const rRow = Math.floor(removedPool[r].index / width);
			const rCol = removedPool[r].index % width;
			const aRow = Math.floor(addedPool[a].index / width);
			const aCol = addedPool[a].index % width;
			const dist = Math.abs(rRow - aRow) + Math.abs(rCol - aCol);
			candidates.push({ rIdx: r, aIdx: a, dist });
		}
	}
	candidates.sort((x, y) => x.dist - y.dist);

	for(const c of candidates) {
		if(usedRemoved.has(c.rIdx) || usedAdded.has(c.aIdx)) continue;
		usedRemoved.add(c.rIdx);
		usedAdded.add(c.aIdx);
		const rem = removedPool[c.rIdx];
		const add = addedPool[c.aIdx];
		moved.push({
			fromIndex: rem.index,
			toIndex: add.index,
			fromSquare: rem.square,
			toSquare: add.square,
			piece: rem.piece,
		});
	}

	const removed = removedPool.filter((_, idx) => !usedRemoved.has(idx));
	const added = addedPool.filter((_, idx) => !usedAdded.has(idx));

	const leftHighlights: Record<number, "removed" | "moved-from"> = {};
	const rightHighlights: Record<number, "added" | "moved-to"> = {};

	for(const r of removed) leftHighlights[r.index] = "removed";
	for(const a of added) rightHighlights[a.index] = "added";
	for(const m of moved) {
		leftHighlights[m.fromIndex] = "moved-from";
		rightHighlights[m.toIndex] = "moved-to";
	}

	return {
		width,
		height,
		added,
		removed,
		moved,
		leftHighlights,
		rightHighlights,
	};
}

function extractPopeyeOptions(popeyeInput: string): string {
	const opts: string[] = [];
	for(const raw of (popeyeInput || "").split(/\r?\n/)) {
		const m = raw.trim().match(/^opt(?:ion)?\s+(.+)$/i);
		if(m) opts.push(...m[1].trim().split(/\s+/));
	}
	return opts.join(", ");
}

function stripOutputHtml(html: string): string {
	return (html || "")
		.replace(/<br\s*\/?>/gi, "\n")
		.replace(/<[^>]+>/g, "")
		.trim();
}

export function diffSnapshots(a: CompositionSnapshot, b: CompositionSnapshot): SnapshotDiff {
	const board = diffBoards(a.fen, b.fen);
	const metadata: MetadataDiffItem[] = [];

	const rows: MetadataDiffItem[] = [
		{ field: "FEN", before: a.fen ?? "", after: b.fen ?? "" },
		{ field: "Stipulation", before: a.stipulation ?? "", after: b.stipulation ?? "" },
		{ field: "Options", before: extractPopeyeOptions(a.popeyeInput), after: extractPopeyeOptions(b.popeyeInput) },
		{ field: "Conditions", before: (a.conditions ?? []).join(", "), after: (b.conditions ?? []).join(", ") },
		{ field: "Twins", before: (a.twins ?? []).join(" | "), after: (b.twins ?? []).join(" | ") },
		{ field: "Authors", before: (a.authors ?? []).join(", "), after: (b.authors ?? []).join(", ") },
		{ field: "Tags", before: (a.tags ?? []).join(", "), after: (b.tags ?? []).join(", ") },
		{ field: "Source", before: a.source ?? "", after: b.source ?? "" },
		{ field: "Date", before: a.date ?? "", after: b.date ?? "" },
		{ field: "Distinction", before: a.distinction ?? "", after: b.distinction ?? "" },
		{ field: "Popeye Input", before: a.popeyeInput ?? "", after: b.popeyeInput ?? "" },
		{ field: "Popeye Output", before: stripOutputHtml(a.popeyeOutput), after: stripOutputHtml(b.popeyeOutput) },
		{ field: "Solution", before: a.solution ?? "", after: b.solution ?? "" },
		{ field: "Notes", before: a.notes ?? "", after: b.notes ?? "" },
	];

	for(const row of rows) {
		if(row.before !== row.after) {
			metadata.push(row);
		}
	}

	return { board, metadata };
}
