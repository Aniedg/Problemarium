<template>
	<div
		v-if="workspace.showExport"
		class="modal fade show d-block"
		tabindex="-1"
		role="dialog"
		style="background: rgba(0, 0, 0, 0.45);"
		@click.self="workspace.showExport = false"
	>
		<div class="modal-dialog modal-lg modal-dialog-scrollable">
			<div class="modal-content">
				<div class="modal-header">
					<h5 class="modal-title" style="font-family: var(--p-font-serif);">
						{{ pt("exportTitle") }}
					</h5>
					<button
						type="button"
						class="btn-close"
						aria-label="Close"
						@click="workspace.showExport = false"
					/>
				</div>
				<div class="modal-body d-flex flex-column gap-4">
					<div>
						<h6 class="fw-semibold mb-2" style="font-size: 0.95rem;">{{ pt("diagramFen") }}</h6>
						<div class="d-flex flex-wrap gap-2">
							<CopyButton v-if="status.envReady && !env.isTouch" :factory="() => copyImage(getBlob)" class="btn-secondary">
								{{ $t("edit.copyImage") }}
							</CopyButton>
							<CopyButton :factory="copyFen" class="btn-secondary">
								{{ pt("copyFen") }}
							</CopyButton>
							<button type="button" class="btn btn-secondary" @click="downloadPng">
								<i class="fa-solid fa-download"/>{{ $t("edit.save") }}
							</button>
						</div>
					</div>

					<div v-if="activeComposition" class="pt-3 border-top">
						<h6 class="fw-semibold mb-2" style="font-size: 0.95rem;">{{ pt("compositionFiles") }}</h6>
						<div class="d-flex flex-wrap gap-2">
							<button type="button" class="btn btn-secondary" @click="exportOlive">
								{{ pt("exportOlive") }}
							</button>
							<button type="button" class="btn btn-secondary" @click="exportJson">
								{{ pt("exportJson") }}
							</button>
						</div>
					</div>

					<div class="pt-3 border-top">
						<h6 class="fw-semibold mb-2" style="font-size: 0.95rem;">{{ pt("interactiveSolution") }}</h6>
						<div class="d-flex flex-wrap align-items-center gap-2">
							<CopyButton
								v-if="state.popeye.intOutput"
								:factory="Popeye.copyAPI"
								class="btn-secondary"
							>
								{{ pt("embedInteractiveSolution") }}
							</CopyButton>
							<span v-else class="p-meta-tag">
								{{ pt("runPopeyeFirst") }}
							</span>
						</div>
					</div>

					<details class="pt-3 border-top">
						<summary class="fw-semibold" style="font-size: 0.95rem; cursor: pointer;">
							{{ pt("developerOptions") }}
						</summary>
						<div class="mt-3 d-flex flex-wrap gap-2 mb-3">
							<CopyButton :factory="API.copyUrl" class="btn-secondary">
								{{ $t("edit.imageUrl") }}
							</CopyButton>
							<ShareButton/>
						</div>
						<div class="p-modal-section">
							<ApiPanel/>
						</div>
					</details>
				</div>
				<div class="modal-footer">
					<button type="button" class="p-btn p-btn-ghost" @click="workspace.showExport = false">
						{{ pt("close") }}
					</button>
				</div>
			</div>
		</div>
	</div>
</template>

<script setup lang="ts">
	import { state, status } from "app/store";
	import { env } from "app/meta/env";
	import { API } from "app/tools/api";
	import { Popeye } from "app/tools/popeye/popeye";
	import { copyImage } from "app/interface/copy";
	import { currentFEN } from "app/interface/squares";
	import { getBlob } from "app/view/render";
	import { pt } from "app/tools/library/i18n";
	import { activeComposition, Workspace, workspace } from "app/tools/library/workspace";
	import CopyButton from "@/components/copyButton.vue";
	import ShareButton from "../edit/shareButton.vue";
	import ApiPanel from "../api.vue";

	function copyFen(): string {
		return currentFEN.value;
	}

	async function downloadPng(): Promise<void> {
		const blob = await getBlob();
		if(!blob) return;
		const url = URL.createObjectURL(blob);
		const a = document.createElement("a");
		a.href = url;
		a.download = "board.png";
		a.click();
		URL.revokeObjectURL(url);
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

	function exportOlive(): void {
		if(!activeComposition.value) return;
		const olv = Workspace.exportCompositionOlive(activeComposition.value);
		const slug = activeComposition.value.title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "composition";
		downloadText(`${slug}.olv`, olv, "text/yaml");
	}

	async function exportJson(): Promise<void> {
		if(!activeComposition.value) return;
		const json = await Workspace.exportCompositionJson(activeComposition.value.id);
		if(!json) return;
		const slug = activeComposition.value.title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "composition";
		downloadText(`${slug}.json`, json);
	}
</script>
