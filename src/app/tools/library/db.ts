import Dexie from "dexie";

import type { DexieOptions, EntityTable } from "dexie";
import type { CompositionVersion, LibraryComposition, LibraryFolder } from "./types";

export class LibraryDatabase extends Dexie {
	folders!: EntityTable<LibraryFolder, "id">;
	compositions!: EntityTable<LibraryComposition, "id">;
	versions!: EntityTable<CompositionVersion, "id">;

	constructor(name = "fen-tool-library", options?: DexieOptions) {
		super(name, options);
		this.version(1).stores({
			folders: "id, name, parentId, createdAt, updatedAt",
			compositions: "id, folderId, title, stipulation, status, updatedAt, createdAt, *authors, *tags",
			versions: "id, compositionId, createdAt, [compositionId+createdAt]",
		});
	}
}

export const db = new LibraryDatabase();
