<template>
	<div
		v-if="workspace.showDatabase"
		class="modal fade show d-block"
		tabindex="-1"
		role="dialog"
		style="background: rgba(0, 0, 0, 0.45);"
		@click.self="closeModal"
	>
		<div class="modal-dialog modal-lg modal-dialog-scrollable">
			<div class="modal-content">
				<div class="modal-header">
					<h5 class="modal-title fw-semibold" style="font-family: var(--p-font-serif);">
						{{ pt("importDialogTitle") }}
					</h5>
					<button
						type="button"
						class="btn-close"
						aria-label="Close"
						@click="closeModal"
					/>
				</div>
				<div class="modal-body">
					<div class="p-tabs mb-3">
						<button
							type="button"
							:class="{ active: tab === 'file' }"
							@click="tab = 'file'"
						>
							{{ pt("fromFileTab") }}
						</button>
						<button
							type="button"
							:class="{ active: tab === 'db' }"
							@click="tab = 'db'"
						>
							{{ pt("dbLookupTab") }}
						</button>
					</div>

					<div v-show="tab === 'file'" class="py-1">
						<input
							ref="fileInput"
							type="file"
							class="d-none"
							accept=".olv,.yml,.yaml,.json,.pgn"
							@change="handleFileSelect($event)"
						>

						<div v-if="!preview" class="py-2">
							<p class="small text-muted mb-3">
								Import Olive collections (<code>.olv</code>), Problemarium composition exports or full-library backups (<code>.json</code>), or PGN files (<code>.pgn</code>).
							</p>
							<button type="button" class="p-btn p-btn-primary" @click="fileInput?.click()">
								<i class="fa-solid fa-folder-open"/>{{ pt("chooseFileToImport") }}
							</button>
							<div v-if="parseError" class="mt-3 p-2 border rounded small" style="color: var(--p-danger); background: var(--p-danger-soft);">
								{{ parseError }}
							</div>
						</div>

						<!-- Import Preview -->
						<div v-else class="d-flex flex-column gap-3">
							<div class="p-3 border rounded" style="background: var(--p-surface-subtle);">
								<div class="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-2">
									<div class="fw-semibold">{{ preview.fileName }}</div>
									<span class="p-meta-tag">{{ previewBadge }}</span>
								</div>

								<!-- Warnings -->
								<div
									v-if="'warnings' in preview && preview.warnings.length"
									class="p-2 mb-2 border rounded small"
									style="background: var(--p-surface);"
								>
									<div v-for="w in preview.warnings" :key="w" style="color: var(--p-danger);">
										<i class="fa-solid fa-triangle-exclamation me-1"/>{{ w }}
									</div>
								</div>

								<!-- Olive preview -->
								<template v-if="preview.kind === 'olive'">
									<div class="small mb-2">
										Recognised <strong>{{ preview.items.length }}</strong> problem(s) with positions, stipulations, conditions, twins, solutions, and metadata.
									</div>
									<div class="border rounded bg-body-tertiary p-2" style="max-height: 160px; overflow-y: auto;">
										<div v-for="(item, idx) in preview.items" :key="idx" class="small py-1 border-bottom">
											<span class="fw-semibold">{{ item.title }}</span>
											<span v-if="item.snapshot.stipulation" class="p-meta-tag ms-2">{{ item.snapshot.stipulation }}</span>
											<span v-if="item.snapshot.authors.length" class="p-meta-tag ms-2">{{ item.snapshot.authors.join(", ") }}</span>
										</div>
									</div>
								</template>

								<!-- PGN preview -->
								<template v-else-if="preview.kind === 'pgn'">
									<div class="small mb-2">
										Recognised <strong>{{ preview.items.length }}</strong> game(s) / position(s).
									</div>
									<div class="border rounded bg-body-tertiary p-2" style="max-height: 160px; overflow-y: auto;">
										<div v-for="(item, idx) in preview.items" :key="idx" class="small py-1 border-bottom d-flex justify-content-between gap-2">
											<span class="fw-semibold text-truncate">{{ item.title }}</span>
											<span class="p-meta-tag flex-shrink-0">{{ item.positionSource }}</span>
										</div>
									</div>
								</template>

								<!-- JSON Composition preview -->
								<template v-else-if="preview.kind === 'json-composition'">
									<div class="small mb-2">
										Composition: <strong>{{ preview.composition.title }}</strong>
										<span class="p-meta-tag ms-2">{{ preview.versions.length }} checkpoint(s)</span>
									</div>
									<div v-if="preview.isDuplicate" class="p-2 border rounded small" style="color: var(--p-danger); background: var(--p-surface);">
										A composition with the same ID or title &amp; position already exists. Importing will create a separate copy so nothing is overwritten.
									</div>
								</template>

								<!-- JSON Library Backup preview -->
								<template v-else-if="preview.kind === 'json-backup'">
									<div class="small mb-2">
										Library backup containing <strong>{{ preview.compositions.length }}</strong> composition(s),
										<strong>{{ preview.versions.length }}</strong> checkpoint(s), and
										<strong>{{ preview.folders.length }}</strong> collection(s).
									</div>
									<div v-if="preview.duplicateTitles.length" class="p-2 mb-2 border rounded small" style="color: var(--p-danger); background: var(--p-surface);">
										{{ preview.duplicateTitles.length }} composition(s) match existing entries ({{ preview.duplicateTitles.slice(0, 3).join(", ") }}).
									</div>
									<div class="d-flex flex-column gap-1 mt-2">
										<label class="form-label mb-1">Restore Mode</label>
										<div class="d-flex flex-wrap gap-2">
											<button
												type="button"
												class="p-btn p-btn-sm"
												:class="{ 'p-btn-primary': backupMode === 'merge' }"
												@click="backupMode = 'merge'"
											>
												Merge into Library
											</button>
											<button
												type="button"
												class="p-btn p-btn-sm"
												:class="{ 'p-btn-danger': backupMode === 'replace' }"
												@click="backupMode = 'replace'"
											>
												Replace Entire Library
											</button>
										</div>
									</div>
								</template>
							</div>

							<!-- Destination collection for composition/collection imports -->
							<div v-if="preview.kind !== 'json-backup'">
								<label class="form-label mb-1">Destination Collection</label>
								<div class="d-flex flex-wrap gap-2 mb-2">
									<button
										type="button"
										class="p-btn p-btn-sm"
										:class="{ 'p-btn-primary': targetMode === 'new' }"
										@click="targetMode = 'new'"
									>
										New collection
									</button>
									<button
										type="button"
										class="p-btn p-btn-sm"
										:class="{ 'p-btn-primary': targetMode === 'existing' }"
										:disabled="!workspace.folders.length"
										@click="targetMode = 'existing'"
									>
										Existing collection
									</button>
									<button
										type="button"
										class="p-btn p-btn-sm"
										:class="{ 'p-btn-primary': targetMode === 'unfiled' }"
										@click="targetMode = 'unfiled'"
									>
										Unfiled
									</button>
								</div>
								<input
									v-if="targetMode === 'new'"
									v-model="newCollectionName"
									type="text"
									class="form-control"
									placeholder="Collection name"
								>
								<select
									v-else-if="targetMode === 'existing'"
									v-model="selectedFolderId"
									class="form-select"
									aria-label="Target collection"
								>
									<option v-for="f in workspace.folders" :key="f.id" :value="f.id">
										{{ f.name }}
									</option>
								</select>
							</div>

							<div class="d-flex justify-content-between align-items-center gap-2 pt-2 border-top">
								<button type="button" class="p-btn" @click="resetFile">
									Choose Another File
								</button>
								<button type="button" class="p-btn p-btn-primary" @click="confirmImport">
									{{ preview.kind === "json-backup" ? (backupMode === "replace" ? "Replace Library" : "Merge Backup") : "Import" }}
								</button>
							</div>
						</div>
					</div>

					<div v-show="tab === 'db'" class="p-modal-section">
						<DatabasePanel/>
					</div>
				</div>
				<div class="modal-footer">
					<button type="button" class="p-btn" @click="closeModal">
						Close
					</button>
				</div>
			</div>
		</div>
	</div>
</template>

<script setup lang="ts">
	import { computed, ref } from "vue";

	import { alert, confirm } from "app/meta/dialogs";
	import { pt } from "app/tools/library/i18n";
	import { previewImportFile, type ImportPreview } from "app/tools/library/importWorkflow";
	import { Workspace, workspace } from "app/tools/library/workspace";
	import DatabasePanel from "../database.vue";

	const tab = ref<"file" | "db">("file");
	const fileInput = ref<HTMLInputElement | null>(null);
	const preview = ref<ImportPreview | null>(null);
	const rawContent = ref("");
	const parseError = ref("");
	const targetMode = ref<"new" | "existing" | "unfiled">("new");
	const newCollectionName = ref("");
	const selectedFolderId = ref<string>("");
	const backupMode = ref<"merge" | "replace">("merge");

	const previewBadge = computed(() => {
		if(!preview.value) return "";
		switch(preview.value.kind) {
			case "olive": return "Olive (.olv)";
			case "pgn": return "PGN (.pgn)";
			case "json-composition": return "Problemarium Composition";
			case "json-backup": return "Full Library Backup";
		}
	});

	function resetFile(): void {
		preview.value = null;
		rawContent.value = "";
		parseError.value = "";
	}

	function closeModal(): void {
		resetFile();
		workspace.showDatabase = false;
	}

	async function handleFileSelect(event: Event): Promise<void> {
		const el = event.target as HTMLInputElement;
		const file = el.files?.[0];
		if(!file) return;
		el.value = "";
		parseError.value = "";

		try {
			const content = await file.text();
			rawContent.value = content;
			const parsed = previewImportFile(file.name, content, workspace.compositions);
			preview.value = parsed;
			if("suggestedCollection" in parsed) {
				targetMode.value = "new";
				newCollectionName.value = parsed.suggestedCollection;
			}
			selectedFolderId.value = workspace.folders[0]?.id ?? "";
			backupMode.value = "merge";
		} catch(err) {
			preview.value = null;
			parseError.value = err instanceof Error ? err.message : String(err);
		}
	}

	async function confirmImport(): Promise<void> {
		if(!preview.value) return;
		const target = {
			mode: targetMode.value,
			newName: newCollectionName.value,
			folderId: selectedFolderId.value || null,
		};

		try {
			if(preview.value.kind === "olive") {
				const created = await Workspace.importOliveToCollection(rawContent.value, target);
				closeModal();
				alert(`Imported ${created.length} problem(s).`);
			} else if(preview.value.kind === "pgn") {
				const created = await Workspace.importPgnItemsToCollection(preview.value.items, target);
				closeModal();
				alert(`Imported ${created.length} problem(s) from PGN.`);
			} else if(preview.value.kind === "json-composition") {
				const res = await Workspace.importSingleCompositionJson(preview.value.raw, target, true);
				closeModal();
				alert(`Imported "${res.composition.title}" with ${res.versions} checkpoint(s).`);
			} else {
				if(backupMode.value === "replace" && workspace.compositions.length > 0) {
					const ok = await confirm(
						"Replace your entire existing library with this backup? Current compositions and version histories will be replaced."
					);
					if(!ok) return;
				}
				const stats = await Workspace.importBackupJson(preview.value.raw, backupMode.value);
				closeModal();
				alert(`Restored ${stats.compositions} composition(s) and ${stats.versions} checkpoint(s).`);
			}
		} catch(err) {
			alert(`Import failed: ${err instanceof Error ? err.message : String(err)}`);
		}
	}
</script>

<style scoped>
.p-modal-section :deep(section) {
	visibility: visible !important;
	margin-right: 0 !important;
}
</style>
