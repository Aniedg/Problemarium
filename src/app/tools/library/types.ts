export type CompositionStatus = "draft" | "final" | "published";

export interface CompositionSnapshot {
	/** Board position in FEN string (supports Fairy FEN). */
	fen: string;
	/** Raw Popeye input text (without or with Forsyth). */
	popeyeInput: string;
	/** Fairy/Popeye conditions extracted or configured. */
	conditions: string[];
	/** Twin definitions (e.g. "b) wKh1-->g1"). */
	twins: string[];
	/** Stipulation (e.g. "#2", "h#3", "s#2"). */
	stipulation: string;
	/** Author names. */
	authors: string[];
	/** Categorization tags / keywords. */
	tags: string[];
	/** Composer notes / comments. */
	notes: string;
	/** Solution text. */
	solution: string;
	/** Raw Popeye solver output (HTML/text). */
	popeyeOutput: string;
	/** Optional publication source. */
	source?: string;
	/** Optional composition/publication date. */
	date?: string;
	/** Optional distinction / award. */
	distinction?: string;
}

export interface LibraryFolder {
	id: string;
	name: string;
	parentId: string | null;
	createdAt: number;
	updatedAt: number;
}

export interface CompositionVersion extends CompositionSnapshot {
	id: string;
	compositionId: string;
	/** Human-readable checkpoint label (e.g. "v1", "Added twin b"). */
	label: string;
	/** Optional notes describing what changed in this checkpoint. */
	versionNotes: string;
	createdAt: number;
}

export interface LibraryComposition {
	id: string;
	folderId: string | null;
	title: string;
	stipulation: string;
	authors: string[];
	tags: string[];
	notes: string;
	status: CompositionStatus;
	/** Current working draft, autosaved without creating permanent versions. */
	activeDraft: CompositionSnapshot;
	/** ID of the version last checkpointed or restored, if any. */
	currentVersionId: string | null;
	createdAt: number;
	updatedAt: number;
}

export const LIBRARY_BACKUP_FORMAT = "fen-tool-library-backup" as const;
export const LIBRARY_BACKUP_SCHEMA_VERSION = 1 as const;

export interface LibraryBackupV1 {
	format: typeof LIBRARY_BACKUP_FORMAT;
	schemaVersion: typeof LIBRARY_BACKUP_SCHEMA_VERSION;
	exportedAt: number;
	folders: LibraryFolder[];
	compositions: LibraryComposition[];
	versions: CompositionVersion[];
}

export interface SingleCompositionExportV1 {
	format: "fen-tool-composition";
	schemaVersion: 1;
	exportedAt: number;
	composition: LibraryComposition;
	versions: CompositionVersion[];
}
