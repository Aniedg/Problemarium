import { parseAllDocuments } from "yaml";

import { parseOliveCompositions, type ParsedOliveComposition } from "../popeye/olive";
import { parsePgnFormat } from "../project/pgn";
import { LIBRARY_BACKUP_FORMAT, type CompositionVersion, type LibraryComposition, type LibraryFolder } from "./types";

const SUPPORTED_OLIVE_KEYS = new Set([
	"algebraic",
	"options",
	"stipulation",
	"solution",
	"authors",
	"author",
	"title",
	"source",
	"date",
	"distinction",
	"keywords",
	"comments",
	"twins",
]);

export interface OlivePreview {
	kind: "olive";
	fileName: string;
	suggestedCollection: string;
	items: ParsedOliveComposition[];
	warnings: string[];
}

export interface JsonBackupPreview {
	kind: "json-backup";
	fileName: string;
	folders: LibraryFolder[];
	compositions: LibraryComposition[];
	versions: CompositionVersion[];
	duplicateTitles: string[];
	raw: string;
}

export interface JsonCompositionPreview {
	kind: "json-composition";
	fileName: string;
	suggestedCollection: string;
	composition: LibraryComposition;
	versions: CompositionVersion[];
	isDuplicate: boolean;
	raw: string;
}

export interface PgnPreviewItem {
	title: string;
	fen: string;
	positionSource: "FEN tag" | "Parsed game";
	stipulation: string;
	authors: string[];
	source?: string;
	date?: string;
	solution: string;
	popeyeInput: string;
}

export interface PgnPreview {
	kind: "pgn";
	fileName: string;
	suggestedCollection: string;
	items: PgnPreviewItem[];
	warnings: string[];
}

export type ImportPreview = OlivePreview | JsonBackupPreview | JsonCompositionPreview | PgnPreview;

export function collectionNameFromFile(fileName: string): string {
	return fileName.replace(/\.[^.]+$/, "").trim() || "Imported";
}

function extractPgnHeaders(block: string): Record<string, string> {
	const headers: Record<string, string> = {};
	const re = /^\[([A-Za-z0-9_]+)\s+"([^"]*)"\]/gm;
	let m: RegExpExecArray | null;
	while((m = re.exec(block)) !== null) {
		headers[m[1]] = m[2];
	}
	return headers;
}

export function previewImportFile(
	fileName: string,
	content: string,
	existingCompositions: LibraryComposition[],
): ImportPreview {
	const lower = fileName.toLowerCase();
	const suggestedCollection = collectionNameFromFile(fileName);

	if(lower.endsWith(".json")) {
		let parsed: Record<string, unknown>;
		try {
			parsed = JSON.parse(content) as Record<string, unknown>;
		} catch {
			throw new Error("Invalid JSON file.");
		}
		if(!parsed || typeof parsed !== "object") {
			throw new Error("JSON root must be an object.");
		}

		const existingIds = new Set(existingCompositions.map(c => c.id));
		const existingSigs = new Set(existingCompositions.map(c => `${c.title.trim().toLowerCase()}::${c.activeDraft.fen}`));

		if(parsed.format === LIBRARY_BACKUP_FORMAT || Array.isArray(parsed.compositions)) {
			const compositions = Array.isArray(parsed.compositions) ? parsed.compositions as LibraryComposition[] : [];
			const folders = Array.isArray(parsed.folders) ? parsed.folders as LibraryFolder[] : [];
			const versions = Array.isArray(parsed.versions) ? parsed.versions as CompositionVersion[] : [];
			if(!compositions.length && !folders.length) {
				throw new Error("JSON backup does not contain any compositions or collections.");
			}
			const duplicateTitles = compositions
				.filter(c => existingIds.has(c.id) || existingSigs.has(`${c.title.trim().toLowerCase()}::${c.activeDraft.fen}`))
				.map(c => c.title);
			return {
				kind: "json-backup",
				fileName,
				folders,
				compositions,
				versions,
				duplicateTitles,
				raw: content,
			};
		}

		if(parsed.composition && typeof parsed.composition === "object") {
			const comp = parsed.composition as LibraryComposition;
			const versions = Array.isArray(parsed.versions) ? parsed.versions as CompositionVersion[] : [];
			const isDuplicate = existingIds.has(comp.id) ||
				existingSigs.has(`${comp.title.trim().toLowerCase()}::${comp.activeDraft.fen}`);
			return {
				kind: "json-composition",
				fileName,
				suggestedCollection,
				composition: comp,
				versions,
				isDuplicate,
				raw: content,
			};
		}

		throw new Error("Unrecognised Problemarium JSON format.");
	}

	if(lower.endsWith(".pgn")) {
		const entries = parsePgnFormat(content);
		if(!entries?.length) {
			throw new Error("No valid games or positions found in this PGN file.");
		}
		const blocks = content.split(/(?=\[Event\s+")/).filter(b => b.trim());
		const items: PgnPreviewItem[] = entries.map((entry, idx) => {
			const headers = extractPgnHeaders(blocks[idx] ?? content);
			const stip = entry.popeye?.match(/Stipulation\s+(\S+)/i)?.[1] ?? "";
			const eventTitle = headers.Event && headers.Event !== "?" ? headers.Event : "";
			const players = [headers.White, headers.Black].filter(p => p && p !== "?").join(" - ");
			const title = eventTitle || players || `${suggestedCollection} #${idx + 1}${stip ? ` (${stip})` : ""}`;
			const authors = [headers.White, headers.Black].filter((p): p is string => Boolean(p && p !== "?"));
			return {
				title,
				fen: entry.fen,
				positionSource: headers.FEN ? "FEN tag" : "Parsed game",
				stipulation: stip,
				authors,
				source: headers.Site && headers.Site !== "?" ? headers.Site : undefined,
				date: headers.Date && !headers.Date.includes("?") ? headers.Date : undefined,
				solution: entry.solution ?? "",
				popeyeInput: entry.popeye ?? "",
			};
		});
		return {
			kind: "pgn",
			fileName,
			suggestedCollection,
			items,
			warnings: [],
		};
	}

	// Default: Olive (.olv / .yml / .yaml)
	const items = parseOliveCompositions(content);
	if(!items?.length) {
		throw new Error("Could not parse any Olive compositions from this file.");
	}
	const warnings: string[] = [];
	try {
		const cleaned = content.replace(/!!python\/unicode /g, "");
		const docs = parseAllDocuments(cleaned);
		const unknownKeys = new Set<string>();
		for(const doc of docs) {
			const obj = doc.toJS() as Record<string, unknown> | null;
			if(obj && typeof obj === "object") {
				for(const key of Object.keys(obj)) {
					if(!SUPPORTED_OLIVE_KEYS.has(key)) unknownKeys.add(key);
				}
			}
		}
		if(unknownKeys.size > 0) {
			warnings.push(`Unrecognised Olive field(s) will not be mapped: ${[...unknownKeys].join(", ")}`);
		}
	} catch {
		// Ignore secondary key inspection errors
	}

	return {
		kind: "olive",
		fileName,
		suggestedCollection,
		items,
		warnings,
	};
}
