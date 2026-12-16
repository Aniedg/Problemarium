<template>
	<aside class="p-side-panel is-right">
		<div class="d-flex justify-content-between align-items-center mb-3 pb-2 border-bottom">
			<span class="fw-semibold">{{ pt("history") }} ({{ workspace.activeVersions.length }})</span>
			<div class="d-flex align-items-center gap-2">
				<button
					v-if="activeComposition && workspace.activeVersions.length >= 2"
					type="button"
					class="p-link-btn"
					:class="{ 'fw-semibold': compareMode }"
					@click="toggleCompareMode"
				>
					{{ compareMode ? pt("done") : pt("compare") }}
				</button>
				<button
					type="button"
					class="p-link-btn"
					@click="workspace.rightPanelOpen = false"
				>
					{{ pt("hide") }}
				</button>
			</div>
		</div>

		<template v-if="activeComposition">
			<!-- Current Working Draft -->
			<div class="pb-2 mb-2 border-bottom">
				<div class="d-flex justify-content-between align-items-center">
					<span class="fw-semibold" style="font-size: 0.9rem;">{{ pt("workingDraft") }}</span>
					<span class="p-meta-tag">{{ draftStatusText }}</span>
				</div>
				<div class="p-meta-tag mt-1">
					Changes save automatically. Save a version to preserve a particular stage of your composition.
				</div>
			</div>

			<!-- Save Version form -->
			<form class="mb-3 pb-3 border-bottom" @submit.prevent="createCheckpoint">
				<input
					ref="labelEl"
					v-model="labelInput"
					type="text"
					class="form-control mb-2"
					:placeholder="pt('checkpointPlaceholder')"
				>
				<input
					v-model="notesInput"
					type="text"
					class="form-control mb-2"
					:placeholder="pt('notesOptionalPlaceholder')"
				>
				<button type="submit" class="p-btn p-btn-sm p-btn-primary w-100">
					{{ pt("saveCheckpoint") }}
				</button>
			</form>

			<!-- Comparison selection bar -->
			<div
				v-if="compareMode"
				class="p-2 mb-3 border rounded d-flex justify-content-between align-items-center gap-2"
				style="background: var(--p-accent-soft);"
			>
				<span class="small fw-semibold">
					{{ selectedIds.length === 0 ? "Pick 2 versions" : selectedIds.length === 1 ? "Pick 1 more" : "Ready to compare" }}
				</span>
				<div class="d-flex gap-2">
					<button
						v-if="selectedIds.length === 2"
						type="button"
						class="p-btn p-btn-sm p-btn-primary"
						@click="compareSelected"
					>
						Compare
					</button>
					<button type="button" class="p-link-btn" @click="toggleCompareMode">
						Cancel
					</button>
				</div>
			</div>

			<!-- Empty state -->
			<div v-if="!workspace.activeVersions.length" class="py-3 text-center">
				<div class="fw-semibold mb-1" style="font-size: 0.9rem;">{{ pt("noCheckpointsYet") }}</div>
				<p class="p-meta-tag mb-0">
					{{ pt("noCheckpointsDesc") }}
				</p>
			</div>

			<!-- Chronological Checkpoints List -->
			<div v-else class="d-flex flex-column gap-1">
				<div
					v-for="ver in workspace.activeVersions"
					:key="ver.id"
					class="p-history-row"
					:class="{ 'is-current': expandedId === ver.id }"
					@click="toggleExpand(ver.id)"
				>
					<div class="d-flex align-items-start gap-2">
						<button
							v-if="compareMode"
							type="button"
							class="p-btn p-btn-sm mt-1"
							:class="{ 'p-btn-primary': selectedIds.includes(ver.id) }"
							:disabled="selectedIds.length >= 2 && !selectedIds.includes(ver.id)"
							style="min-width: 30px; min-height: 26px; padding: 0 0.45rem;"
							@click.stop="toggleSelectId(ver.id)"
						>
							{{ selectedIds[0] === ver.id ? "A" : selectedIds[1] === ver.id ? "B" : "+" }}
						</button>
						<div class="flex-grow-1 min-w-0">
							<div class="d-flex justify-content-between align-items-baseline gap-1">
								<span class="fw-semibold text-truncate" style="font-size: 0.9rem;">{{ ver.label }}</span>
								<span v-if="ver.stipulation" class="p-meta-tag fw-semibold">{{ ver.stipulation }}</span>
							</div>
							<div class="p-meta-tag">{{ formatDate(ver.createdAt) }}</div>
							<div v-if="ver.versionNotes && expandedId === ver.id" class="p-meta-tag mt-1">
								{{ ver.versionNotes }}
							</div>

							<div v-if="expandedId === ver.id" class="mt-2 pt-2 border-top" @click.stop>
								<div class="text-center mb-2">
									<img
										:fen="ver.fen"
										data-border="0"
										data-coordinates="false"
										data-size="38"
										class="border"
										style="width: 192px; height: auto;"
									>
								</div>
								<div class="d-flex align-items-center gap-1">
									<button
										type="button"
										class="p-btn p-btn-sm flex-grow-1"
										@click="compareWithDraft(ver)"
									>
										{{ pt("compare") }}
									</button>
									<button
										type="button"
										class="p-btn p-btn-sm p-btn-primary flex-grow-1"
										@click="restore(ver)"
									>
										{{ pt("restore") }}
									</button>
									<button
										type="button"
										class="p-btn p-btn-sm p-btn-danger"
										@click="remove(ver)"
									>
										{{ pt("delete") }}
									</button>
								</div>
							</div>
						</div>
					</div>
				</div>
			</div>
		</template>

		<div v-else class="small text-muted">
			Save this scratch board to your library to create checkpoints and compare versions.
		</div>
	</aside>
</template>

<script setup lang="ts">
	import { computed, nextTick, ref, watch } from "vue";

	import { confirm } from "app/meta/dialogs";
	import { pt } from "app/tools/library/i18n";
	import { activeComposition, captureLiveSnapshot, Workspace, workspace } from "app/tools/library/workspace";

	import type { CompositionVersion } from "app/tools/library/types";

	const labelEl = ref<HTMLInputElement | null>(null);
	const labelInput = ref("");
	const notesInput = ref("");
	const compareMode = ref(false);
	const selectedIds = ref<string[]>([]);
	const expandedId = ref<string | null>(null);

	const draftStatusText = computed(() => {
		if(workspace.savingState === "saving") return pt("saving");
		if(workspace.savingState === "unsaved") return pt("unsaved");
		return pt("saved");
	});

	watch(() => workspace.focusCheckpointTick, () => {
		nextTick(() => labelEl.value?.focus());
	});

	function toggleCompareMode(): void {
		compareMode.value = !compareMode.value;
		if(!compareMode.value) selectedIds.value = [];
	}

	function toggleSelectId(id: string): void {
		if(selectedIds.value.includes(id)) {
			selectedIds.value = selectedIds.value.filter(x => x !== id);
		} else if(selectedIds.value.length < 2) {
			selectedIds.value = [...selectedIds.value, id];
		}
	}

	function toggleExpand(id: string): void {
		expandedId.value = expandedId.value === id ? null : id;
	}

	function formatDate(ts: number): string {
		return new Date(ts).toLocaleString();
	}

	async function createCheckpoint(): Promise<void> {
		const label = labelInput.value.trim() || `v${workspace.activeVersions.length + 1}`;
		const created = await Workspace.saveCheckpoint(label, notesInput.value);
		if(created) expandedId.value = created.id;
		labelInput.value = "";
		notesInput.value = "";
	}

	async function restore(ver: CompositionVersion): Promise<void> {
		const ok = await confirm(
			`Restore "${ver.label}" into the working draft? All existing checkpoints will be preserved.`
		);
		if(!ok) return;
		await Workspace.restoreVersion(ver.id);
	}

	async function remove(ver: CompositionVersion): Promise<void> {
		const ok = await confirm(`Delete checkpoint "${ver.label}"?`);
		if(!ok) return;
		selectedIds.value = selectedIds.value.filter(id => id !== ver.id);
		if(expandedId.value === ver.id) expandedId.value = null;
		await Workspace.deleteVersion(ver.id);
	}

	function compareWithDraft(ver: CompositionVersion): void {
		const draft = captureLiveSnapshot();
		Workspace.openComparison(ver, draft, ver.label, "Working Draft");
	}

	function compareSelected(): void {
		if(selectedIds.value.length !== 2) return;
		const a = workspace.activeVersions.find(v => v.id === selectedIds.value[0]);
		const b = workspace.activeVersions.find(v => v.id === selectedIds.value[1]);
		if(!a || !b) return;
		const [older, newer] = a.createdAt <= b.createdAt ? [a, b] : [b, a];
		Workspace.openComparison(older, newer, older.label, newer.label);
	}
</script>
