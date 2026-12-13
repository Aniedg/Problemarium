<template>
	<div class="library-page">
		<header class="p-topbar">
			<div class="d-flex align-items-baseline gap-3 flex-wrap">
				<span class="p-brand">Problemarium</span>
				<span class="p-meta-tag">{{ workspace.compositions.length }} {{ pt("compositionsCount") }}</span>
				<span class="p-meta-tag d-none d-md-inline">&middot;</span>
				<span
					class="p-meta-tag d-none d-md-inline"
					:style="{ color: backupHealth.needsReminder ? 'var(--p-danger)' : undefined }"
					title="All compositions are stored locally in your browser (IndexedDB)"
				>
					{{ backupHealth.label }}
				</span>
			</div>

			<div class="d-flex align-items-center gap-2 flex-wrap">
				<button type="button" class="p-btn p-btn-sm p-btn-ghost" @click="workspace.showSettings = true">
					<i class="fa-solid fa-gear"/>{{ pt("settings") }}
				</button>
				<button type="button" class="p-btn p-btn-sm" @click="Workspace.openScratchEditor()">
					<i class="fa-solid fa-chess-board"/>{{ pt("scratchBoard") }}
				</button>
				<button type="button" class="p-btn p-btn-sm" @click="workspace.showDatabase = true">
					<i class="fa-solid fa-file-import"/>{{ pt("importBtn") }}
				</button>
				<button
					type="button"
					class="p-btn p-btn-sm"
					:disabled="!workspace.compositions.length"
					@click="Workspace.downloadFullBackup()"
				>
					<i class="fa-solid fa-download"/>{{ backupHealth.needsReminder ? pt("backupNow") : pt("backup") }}
				</button>
				<button type="button" class="p-btn p-btn-sm p-btn-primary" @click="createNewComposition(false)">
					<i class="fa-solid fa-plus"/>{{ pt("newComposition") }}
				</button>
			</div>
		</header>

		<div class="p-library-shell">
			<!-- Modest Collections & Filters Sidebar -->
			<aside class="p-sidebar">
				<div class="mb-4">
					<div class="p-section-label">{{ pt("collections") }}</div>
					<div class="d-flex flex-column gap-1">
						<button
							type="button"
							class="p-nav-item"
							:class="{ active: workspace.filter.folderId === undefined }"
							@click="workspace.filter.folderId = undefined"
						>
							<span>{{ pt("all") }}</span>
							<span class="p-meta-tag">{{ workspace.compositions.length }}</span>
						</button>
						<button
							type="button"
							class="p-nav-item"
							:class="{ active: workspace.filter.folderId === null }"
							@click="workspace.filter.folderId = null"
						>
							<span>{{ pt("unfiled") }}</span>
							<span class="p-meta-tag">{{ unfiledCount }}</span>
						</button>
						<div
							v-for="folder in workspace.folders"
							:key="folder.id"
							class="d-flex align-items-center gap-1"
						>
							<button
								type="button"
								class="p-nav-item flex-grow-1 min-w-0"
								:class="{ active: workspace.filter.folderId === folder.id }"
								@click="workspace.filter.folderId = folder.id"
							>
								<span class="text-truncate">{{ folder.name }}</span>
							</button>
							<button
								type="button"
								class="p-link-btn px-1"
								title="Rename"
								@click="renameFolderPrompt(folder)"
							>
								Rename
							</button>
							<button
								type="button"
								class="p-link-btn is-danger px-1"
								title="Delete"
								@click="deleteFolderPrompt(folder)"
							>
								&times;
							</button>
						</div>
					</div>
					<form class="d-flex gap-1 mt-2" @submit.prevent="addFolder">
						<input
							v-model="newFolderName"
							type="text"
							class="form-control form-control-sm"
							placeholder="New collection..."
						>
						<button type="submit" class="p-btn p-btn-sm">Add</button>
					</form>
				</div>

				<div>
					<div class="d-flex justify-content-between align-items-center mb-1">
						<button
							type="button"
							class="p-link-btn fw-semibold"
							style="color: var(--p-text-muted);"
							@click="filtersOpen = !filtersOpen"
						>
							Filters<template v-if="activeFilterCount"> ({{ activeFilterCount }})</template>
							{{ filtersOpen ? "▴" : "▾" }}
						</button>
						<button
							v-if="hasActiveFilters"
							type="button"
							class="p-link-btn"
							@click="clearFilters"
						>
							Reset
						</button>
					</div>
					<div v-show="filtersOpen">
						<div class="pt-2 small d-flex flex-column gap-2">
							<div>
								<label class="form-label mb-1">Status</label>
								<select v-model="workspace.filter.status" class="form-select form-select-sm">
									<option value="all">All</option>
									<option value="draft">Draft</option>
									<option value="final">Final</option>
									<option value="published">Published</option>
								</select>
							</div>
							<div>
								<label class="form-label mb-1">Stipulation</label>
								<input
									v-model="workspace.filter.stipulation"
									type="text"
									list="stip-options"
									class="form-control form-control-sm"
									placeholder="e.g. #2, h#3"
								>
								<datalist id="stip-options">
									<option v-for="s in allStipulations" :key="s" :value="s"/>
								</datalist>
							</div>
							<div>
								<label class="form-label mb-1">Tag</label>
								<select v-model="workspace.filter.tag" class="form-select form-select-sm">
									<option value="">All tags</option>
									<option v-for="t in allTags" :key="t" :value="t">{{ t }}</option>
								</select>
							</div>
							<div>
								<label class="form-label mb-1">From</label>
								<div class="input-group input-group-sm">
									<input
										v-model="dateFromText"
										type="text"
										class="form-control p-mono"
										placeholder="dd/mm/yy"
										maxlength="8"
									>
									<input
										ref="fromPicker"
										type="date"
										class="visually-hidden"
										tabindex="-1"
										@change="onPickerChange('from', $event)"
									>
									<button
										type="button"
										class="p-btn p-btn-sm"
										title="Pick start date"
										@click="openPicker(fromPicker)"
									>
										<i class="fa-regular fa-calendar"/>
									</button>
								</div>
							</div>
							<div>
								<label class="form-label mb-1">To</label>
								<div class="input-group input-group-sm">
									<input
										v-model="dateToText"
										type="text"
										class="form-control p-mono"
										placeholder="dd/mm/yy"
										maxlength="8"
									>
									<input
										ref="toPicker"
										type="date"
										class="visually-hidden"
										tabindex="-1"
										@change="onPickerChange('to', $event)"
									>
									<button
										type="button"
										class="p-btn p-btn-sm"
										title="Pick end date"
										@click="openPicker(toPicker)"
									>
										<i class="fa-regular fa-calendar"/>
									</button>
								</div>
							</div>
						</div>
					</div>
				</div>
			</aside>

			<!-- Archive Main Area -->
			<main class="min-w-0">
				<div class="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-3 pb-2 border-bottom">
					<input
						v-model="workspace.filter.search"
						type="search"
						class="form-control form-control-sm"
						style="max-width: 420px;"
						placeholder="Search title, author, stipulation, tag, notes, FEN..."
					>

					<div class="d-flex align-items-center gap-2">
						<button
							type="button"
							class="p-link-btn"
							:style="{ color: workspace.libraryView === 'grid' ? 'var(--p-accent)' : undefined, fontWeight: workspace.libraryView === 'grid' ? '600' : undefined }"
							@click="workspace.libraryView = 'grid'"
						>
							Grid
						</button>
						<span class="p-meta-tag">&middot;</span>
						<button
							type="button"
							class="p-link-btn"
							:style="{ color: workspace.libraryView === 'list' ? 'var(--p-accent)' : undefined, fontWeight: workspace.libraryView === 'list' ? '600' : undefined }"
							@click="workspace.libraryView = 'list'"
						>
							List
						</button>
					</div>
				</div>

				<div v-if="!workspace.initialized" class="py-5 text-center text-muted small">
					Loading library...
				</div>

				<div v-else-if="!filteredCompositions.length" class="py-5 text-center">
					<div class="text-muted small mb-3">
						<template v-if="!workspace.compositions.length">
							No compositions yet. Create a new composition or import an Olive (.olv) file or JSON backup.
						</template>
						<template v-else>
							No compositions match your current search or filters.
						</template>
					</div>
					<div class="d-flex justify-content-center gap-2">
						<button type="button" class="p-btn p-btn-sm p-btn-primary" @click="createNewComposition(false)">
							New Composition
						</button>
						<button v-if="hasActiveFilters" type="button" class="p-btn p-btn-sm" @click="clearFilters">
							Clear Filters
						</button>
					</div>
				</div>

				<!-- GRID VIEW -->
				<div v-else-if="workspace.libraryView === 'grid'" class="p-lib-grid">
					<article
						v-for="item in filteredCompositions"
						:key="item.id"
						class="p-lib-entry"
						:class="{ 'is-active': item.id === workspace.activeCompositionId }"
						@click="Workspace.openComposition(item.id, 0)"
					>
						<img
							:fen="item.activeDraft.fen"
							data-border="0"
							data-coordinates="false"
							data-size="32"
							class="p-lib-diagram"
						>
						<div class="d-flex justify-content-between align-items-start gap-2 mt-2">
							<div class="min-w-0 flex-grow-1">
								<div class="p-lib-title text-truncate" :title="item.title">
									{{ item.title }}
								</div>
								<div class="p-meta-tag text-truncate">
									<span v-if="item.stipulation" class="fw-semibold" style="color: var(--p-text);">{{ item.stipulation }}</span>
									<span v-if="item.stipulation && item.authors.length"> &middot; </span>
									<span v-if="item.authors.length">{{ item.authors.join(", ") }}</span>
								</div>
								<div class="p-meta-tag">
									<span class="p-status-text" :class="{ 'is-published': item.status === 'published' }">{{ item.status }}</span>
									&middot; {{ versionCount(item.id) }} {{ versionCount(item.id) === 1 ? "version" : "versions" }}
									&middot; {{ formatShortDate(item.updatedAt) }}
								</div>
							</div>

							<button
								type="button"
								class="p-menu-trigger"
								title="Composition actions"
								aria-label="Composition actions"
								@click.stop="toggleMenu(item.id)"
							>
								&#8943;
							</button>
						</div>

						<div v-if="openMenuId === item.id" class="p-card-menu" @click.stop>
							<button type="button" @click="runMenuAction(() => Workspace.openComposition(item.id, 7))">
								Open in Popeye
							</button>
							<button type="button" @click="runMenuAction(() => renameCompositionPrompt(item))">
								Rename
							</button>
							<button type="button" @click="runMenuAction(() => Workspace.duplicateComposition(item.id))">
								Duplicate
							</button>
							<div class="p-menu-sep"/>
							<button type="button" @click="runMenuAction(() => exportSingleOlive(item))">
								Export Olive (.olv)
							</button>
							<button type="button" @click="runMenuAction(() => exportSingleJson(item))">
								Export JSON (.json)
							</button>
							<div class="p-menu-sep"/>
							<button type="button" class="is-danger" @click="runMenuAction(() => deleteCompositionPrompt(item))">
								Delete
							</button>
						</div>
					</article>
				</div>

				<!-- LIST VIEW -->
				<div v-else class="overflow-auto">
					<table class="p-lib-table">
						<thead>
							<tr>
								<th style="width: 52px;"/>
								<th>Title</th>
								<th>Stipulation</th>
								<th>Authors</th>
								<th>Status</th>
								<th>Versions</th>
								<th>Edited</th>
								<th class="text-end">Actions</th>
							</tr>
						</thead>
						<tbody>
							<tr v-for="item in filteredCompositions" :key="item.id">
								<td>
									<img
										:fen="item.activeDraft.fen"
										data-border="0"
										data-coordinates="false"
										data-size="26"
										style="width: 40px; height: auto; border: 1px solid var(--p-border); cursor: pointer;"
										@click="Workspace.openComposition(item.id, 0)"
									>
								</td>
								<td>
									<button
										type="button"
										class="p-link-btn fw-semibold"
										style="color: var(--p-text); font-family: var(--p-font-serif); font-size: 0.9rem;"
										@click="Workspace.openComposition(item.id, 0)"
									>
										{{ item.title }}
									</button>
								</td>
								<td>{{ item.stipulation || "—" }}</td>
								<td class="text-muted">{{ item.authors.join(", ") || "—" }}</td>
								<td>
									<span class="p-status-text" :class="{ 'is-published': item.status === 'published' }">{{ item.status }}</span>
								</td>
								<td class="text-muted">{{ versionCount(item.id) }}</td>
								<td class="text-muted">{{ formatShortDate(item.updatedAt) }}</td>
								<td class="text-end">
									<div class="d-inline-flex gap-2">
										<button type="button" class="p-link-btn" @click="Workspace.openComposition(item.id, 0)">Open</button>
										<button type="button" class="p-link-btn" @click="Workspace.openComposition(item.id, 7)">Popeye</button>
										<button type="button" class="p-link-btn" @click="exportSingleOlive(item)">.olv</button>
										<button type="button" class="p-link-btn" @click="exportSingleJson(item)">.json</button>
										<button type="button" class="p-link-btn is-danger" @click="deleteCompositionPrompt(item)">Delete</button>
									</div>
								</td>
							</tr>
						</tbody>
					</table>
				</div>
			</main>
		</div>
	</div>
</template>

<script setup lang="ts">
	import { computed, onMounted, onUnmounted, ref, watch } from "vue";

	import { alert, confirm } from "app/meta/dialogs";
	import { pt } from "app/tools/library/i18n";
	import {
		allStipulations,
		allTags,
		backupHealth,
		filteredCompositions,
		Workspace,
		workspace,
	} from "app/tools/library/workspace";

	import type { LibraryComposition, LibraryFolder } from "app/tools/library/types";

	const fromPicker = ref<HTMLInputElement | null>(null);
	const toPicker = ref<HTMLInputElement | null>(null);
	const newFolderName = ref("");
	const dateFromText = ref("");
	const dateToText = ref("");
	const filtersOpen = ref(false);
	const openMenuId = ref<string | null>(null);

	function parseDdMmYy(str: string, endOfDay: boolean): number | undefined {
		const m = str.trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{2}|\d{4})$/);
		if(!m) return undefined;
		const day = Number(m[1]);
		const month = Number(m[2]) - 1;
		const yr = m[3].length === 2 ? 2000 + Number(m[3]) : Number(m[3]);
		const d = new Date(yr, month, day, endOfDay ? 23 : 0, endOfDay ? 59 : 0, endOfDay ? 59 : 0);
		return Number.isNaN(d.getTime()) ? undefined : d.getTime();
	}

	function openPicker(el: HTMLInputElement | null): void {
		if(!el) return;
		if(typeof el.showPicker === "function") el.showPicker();
		else el.click();
	}

	function onPickerChange(which: "from" | "to", event: Event): void {
		const val = (event.target as HTMLInputElement).value;
		if(!val) return;
		const [y, m, d] = val.split("-");
		const formatted = `${d}/${m}/${y.slice(-2)}`;
		if(which === "from") dateFromText.value = formatted;
		else dateToText.value = formatted;
	}

	function closeMenu(): void {
		openMenuId.value = null;
	}

	function toggleMenu(id: string): void {
		openMenuId.value = openMenuId.value === id ? null : id;
	}

	function runMenuAction(action: () => void | Promise<void>): void {
		openMenuId.value = null;
		void action();
	}

	onMounted(() => window.addEventListener("click", closeMenu));
	onUnmounted(() => window.removeEventListener("click", closeMenu));

	const activeFilterCount = computed(() => {
		let n = 0;
		if(workspace.filter.status !== "all") n++;
		if(workspace.filter.stipulation) n++;
		if(workspace.filter.tag) n++;
		if(workspace.filter.dateFrom !== undefined || workspace.filter.dateTo !== undefined) n++;
		return n;
	});

	watch(dateFromText, val => {
		workspace.filter.dateFrom = parseDdMmYy(val, false);
	});
	watch(dateToText, val => {
		workspace.filter.dateTo = parseDdMmYy(val, true);
	});

	const unfiledCount = computed(() =>
		workspace.compositions.filter(c => c.folderId === null).length
	);

	const hasActiveFilters = computed(() => activeFilterCount.value > 0 || Boolean(workspace.filter.search));

	function versionCount(id: string): number {
		return workspace.versionCounts[id] ?? 0;
	}

	function clearFilters(): void {
		workspace.filter.search = "";
		workspace.filter.stipulation = "";
		workspace.filter.tag = "";
		workspace.filter.status = "all";
		dateFromText.value = "";
		dateToText.value = "";
	}

	function formatShortDate(ts: number): string {
		return new Date(ts).toLocaleDateString();
	}

	async function createNewComposition(fromCurrentBoard: boolean): Promise<void> {
		await Workspace.createNew({
			title: "Untitled Composition",
			fromCurrentBoard,
			openInEditor: true,
		});
	}

	async function addFolder(): Promise<void> {
		const name = newFolderName.value.trim();
		if(!name) return;
		await Workspace.createFolder(name);
		newFolderName.value = "";
	}

	async function renameFolderPrompt(folder: LibraryFolder): Promise<void> {
		const next = window.prompt("Rename collection:", folder.name);
		if(next && next.trim()) {
			await Workspace.renameFolder(folder.id, next);
		}
	}

	async function renameCompositionPrompt(item: LibraryComposition): Promise<void> {
		const next = window.prompt("Rename composition:", item.title);
		if(next && next.trim()) {
			await Workspace.updateMeta(item.id, { title: next.trim() });
		}
	}

	async function deleteFolderPrompt(folder: LibraryFolder): Promise<void> {
		const ok = await confirm(`Delete collection "${folder.name}"? Compositions inside will be moved to Unfiled.`);
		if(ok) await Workspace.deleteFolder(folder.id);
	}

	async function deleteCompositionPrompt(item: LibraryComposition): Promise<void> {
		const ok = await confirm(`Delete "${item.title}" and all its version history?`);
		if(ok) await Workspace.deleteComposition(item.id);
	}

	function downloadText(filename: string, content: string, mime = "application/json"): void {
		const blob = new Blob([content], { type: mime });
		const url = URL.createObjectURL(blob);
		const a = document.createElement("a");
		a.href = url;
		a.download = filename;
		a.click();
		URL.revokeObjectURL(url);
	}

	async function exportSingleJson(item: LibraryComposition): Promise<void> {
		const json = await Workspace.exportCompositionJson(item.id);
		if(!json) return;
		const slug = item.title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "composition";
		downloadText(`${slug}.json`, json);
	}

	function exportSingleOlive(item: LibraryComposition): void {
		const olv = Workspace.exportCompositionOlive(item);
		const slug = item.title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "composition";
		downloadText(`${slug}.olv`, olv, "text/yaml");
	}
</script>
