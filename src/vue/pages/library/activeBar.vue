<template>
	<header class="p-topbar">
		<div class="d-flex align-items-center gap-2 flex-wrap">
			<button
				type="button"
				class="p-btn p-btn-sm"
				@click="Workspace.returnToLibrary()"
			>
				<i class="fa-solid fa-arrow-left"/>{{ pt("library") }}
			</button>
			<button
				type="button"
				class="p-btn p-btn-sm p-btn-ghost"
				:class="{ active: workspace.leftPanelOpen }"
				title="Toggle Composition Sidebar"
				@click="workspace.leftPanelOpen = !workspace.leftPanelOpen"
			>
				<i class="fa-solid fa-sliders"/>{{ pt("panel") }}
			</button>

			<template v-if="activeComposition">
				<span class="p-meta-tag d-none d-sm-inline">/</span>
				<input
					:value="activeComposition.title"
					type="text"
					class="form-control form-control-sm fw-semibold"
					style="width: 220px; max-width: 45vw; font-family: var(--p-font-serif);"
					aria-label="Composition title"
					@change="onTitleChange($event)"
				>
				<span v-if="activeComposition.stipulation" class="p-meta-tag fw-semibold" style="color: var(--p-text);">
					{{ activeComposition.stipulation }}
				</span>
				<span
					class="p-meta-tag d-none d-md-inline"
					title="All changes save automatically to your browser (IndexedDB)"
				>
					<template v-if="workspace.savingState === 'saving'">{{ pt("saving") }}</template>
					<template v-else>{{ pt("saved") }}</template>
				</span>
			</template>
			<template v-else>
				<span class="p-meta-tag">{{ pt("scratchBoard") }}</span>
			</template>
		</div>

		<div class="d-flex align-items-center gap-2 flex-wrap">
			<button type="button" class="p-btn p-btn-sm p-btn-ghost" @click="workspace.showExport = true">
				<i class="fa-solid fa-share-from-square"/>{{ pt("exportBtn") }}
			</button>
			<button type="button" class="p-btn p-btn-sm p-btn-ghost" @click="workspace.showSettings = true">
				<i class="fa-solid fa-gear"/>{{ pt("settings") }}
			</button>
			<template v-if="activeComposition">
				<button
					type="button"
					class="p-btn p-btn-sm p-btn-ghost"
					:class="{ active: workspace.rightPanelOpen }"
					@click="workspace.rightPanelOpen = !workspace.rightPanelOpen"
				>
					<i class="fa-solid fa-clock-rotate-left"/>{{ pt("history") }} ({{ workspace.activeVersions.length }})
				</button>
				<button type="button" class="p-btn p-btn-sm p-btn-primary" @click="quickCheckpoint">
					<i class="fa-solid fa-bookmark"/>{{ pt("saveCheckpoint") }}
				</button>
			</template>
			<button v-else type="button" class="p-btn p-btn-sm p-btn-primary" @click="saveScratchToLibrary">
				<i class="fa-solid fa-plus"/>{{ pt("saveToLibrary") }}
			</button>
		</div>
	</header>
</template>

<script setup lang="ts">
	import { pt } from "app/tools/library/i18n";
	import { activeComposition, Workspace, workspace } from "app/tools/library/workspace";

	function onTitleChange(event: Event): void {
		if(!activeComposition.value) return;
		const title = (event.target as HTMLInputElement).value.trim() || "Untitled Composition";
		Workspace.updateMeta(activeComposition.value.id, { title });
	}

	function quickCheckpoint(): void {
		workspace.rightPanelOpen = true;
		workspace.focusCheckpointTick++;
	}

	async function saveScratchToLibrary(): Promise<void> {
		await Workspace.createNew({
			title: "New Composition",
			fromCurrentBoard: true,
			openInEditor: true,
		});
	}
</script>
