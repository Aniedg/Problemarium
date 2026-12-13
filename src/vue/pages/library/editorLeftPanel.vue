<template>
	<aside class="p-side-panel is-left">
		<div class="p-tabs mb-3">
			<button
				type="button"
				:class="{ active: workspace.leftSection === 'compose' }"
				@click="workspace.leftSection = 'compose'"
			>
				<i class="fa-solid fa-pen-ruler me-1"/>{{ pt("compose") }}
			</button>
			<button
				type="button"
				:class="{ active: workspace.leftSection === 'popeye' }"
				@click="openSolverSection"
			>
				<i class="fa-solid fa-calculator me-1"/>{{ pt("popeye") }}
			</button>
		</div>

		<!-- COMPOSE WORKFLOW -->
		<div v-show="workspace.leftSection === 'compose'">
			<!-- Composition: Stipulation, Status, Authors -->
			<div v-if="activeComposition" class="d-flex flex-column gap-2 mb-3">
				<div class="row g-2">
					<div class="col-6">
						<label class="form-label mb-1 fw-semibold">{{ pt("stipulation") }}</label>
						<input
							:value="activeComposition.stipulation"
							type="text"
							class="form-control"
							placeholder="#2, h#3..."
							@change="onMetaText('stipulation', $event)"
						>
					</div>
					<div class="col-6">
						<label class="form-label mb-1 fw-semibold">{{ pt("status") }}</label>
						<select
							:value="activeComposition.status"
							class="form-select"
							aria-label="Composition status"
							@change="onStatusChange($event)"
						>
							<option value="draft">{{ pt("draft") }}</option>
							<option value="final">{{ pt("final") }}</option>
							<option value="published">{{ pt("published") }}</option>
						</select>
					</div>
				</div>
				<div>
					<label class="form-label mb-1 fw-semibold">{{ pt("authors") }}</label>
					<input
						:value="activeComposition.authors.join(', ')"
						type="text"
						class="form-control"
						placeholder="Jane Doe, John Smith"
						@change="onMetaList('authors', $event)"
					>
				</div>
			</div>
			<div v-else class="text-muted mb-3">
				Scratch board. Save to Library to track stipulation, authors, status, notes, and checkpoints.
			</div>

			<!-- Notes, Tags & Collection -->
			<template v-if="activeComposition">
				<button type="button" class="p-accordion-btn" @click="openNotes = !openNotes">
					<span><i class="fa-regular fa-note-sticky me-2"/>{{ pt("notesTagsCollection") }}</span>
					<i :class="openNotes ? 'fa-solid fa-chevron-up' : 'fa-solid fa-chevron-down'" class="p-meta-tag"/>
				</button>
				<div v-show="openNotes">
					<div class="pb-2 d-flex flex-column gap-2">
						<div>
							<label class="form-label mb-1">{{ pt("collection") }}</label>
							<select
								:value="activeComposition.folderId ?? ''"
								class="form-select"
								aria-label="Composition collection"
								@change="onFolderChange($event)"
							>
								<option value="">{{ pt("unfiled") }}</option>
								<option v-for="f in workspace.folders" :key="f.id" :value="f.id">
									{{ f.name }}
								</option>
							</select>
						</div>
						<div>
							<label class="form-label mb-1">{{ pt("tags") }}</label>
							<input
								:value="activeComposition.tags.join(', ')"
								type="text"
								class="form-control"
								placeholder="miniature, circe, pin"
								@change="onMetaList('tags', $event)"
							>
						</div>
						<div>
							<label class="form-label mb-1">{{ pt("notes") }}</label>
							<textarea
								:value="activeComposition.notes"
								rows="3"
								class="form-control"
								placeholder="Theme, source, dedication, or composition notes..."
								@change="onMetaText('notes', $event)"
							/>
						</div>
					</div>
				</div>
			</template>
		</div>

		<!-- SOLVERS (Popeye default + Stockfish + Syzygy) -->
		<div v-show="workspace.leftSection === 'popeye'">
			<div class="p-tabs mb-3" role="tablist" aria-label="Solver engine">
				<button
					type="button"
					role="tab"
					:aria-selected="state.compute === 'py'"
					:class="{ active: state.compute === 'py' }"
					@click="state.compute = 'py'"
				>
					Popeye
				</button>
				<button
					type="button"
					role="tab"
					:aria-selected="state.compute === 'sf'"
					:class="{ active: state.compute === 'sf' }"
					@click="state.compute = 'sf'"
				>
					Stockfish
				</button>
				<button
					type="button"
					role="tab"
					:aria-selected="state.compute === 'sy'"
					:class="{ active: state.compute === 'sy' }"
					@click="state.compute = 'sy'"
				>
					Syzygy
				</button>
			</div>

			<PopeyePanel/>
			<StockfishPanel/>
			<SyzygyPanel/>
		</div>
	</aside>
</template>

<script setup lang="ts">
	import { ref } from "vue";

	import { state } from "app/store";
	import { pt } from "app/tools/library/i18n";
	import { activeComposition, Workspace, workspace } from "app/tools/library/workspace";
	import PopeyePanel from "../compute/popeye.vue";
	import StockfishPanel from "../compute/stockfish.vue";
	import SyzygyPanel from "../compute/syzygy.vue";

	import type { CompositionStatus } from "app/tools/library/types";

	const openNotes = ref(false);

	function openSolverSection(): void {
		workspace.leftSection = "popeye";
		if(!["py", "sf", "sy"].includes(state.compute)) {
			state.compute = "py";
		}
	}

	function onStatusChange(event: Event): void {
		if(!activeComposition.value) return;
		const status = (event.target as HTMLSelectElement).value as CompositionStatus;
		Workspace.updateMeta(activeComposition.value.id, { status });
	}

	function onFolderChange(event: Event): void {
		if(!activeComposition.value) return;
		const val = (event.target as HTMLSelectElement).value;
		Workspace.updateMeta(activeComposition.value.id, { folderId: val || null });
	}

	function onMetaText(field: "stipulation" | "notes", event: Event): void {
		if(!activeComposition.value) return;
		const value = (event.target as HTMLInputElement | HTMLTextAreaElement).value;
		Workspace.updateMeta(activeComposition.value.id, { [field]: value });
	}

	function onMetaList(field: "authors" | "tags", event: Event): void {
		if(!activeComposition.value) return;
		const items = (event.target as HTMLInputElement).value
			.split(",")
			.map(s => s.trim())
			.filter(Boolean);
		Workspace.updateMeta(activeComposition.value.id, { [field]: items });
	}
</script>
