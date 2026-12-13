<template>
	<div
		v-if="workspace.showSettings"
		class="modal fade show d-block"
		tabindex="-1"
		role="dialog"
		style="background: rgba(0, 0, 0, 0.45);"
		@click.self="workspace.showSettings = false"
	>
		<div class="modal-dialog modal-lg modal-dialog-scrollable">
			<div class="modal-content">
				<div class="modal-header">
					<h5 class="modal-title" style="font-family: var(--p-font-serif);">
						{{ pt("settings") }}
					</h5>
					<button
						type="button"
						class="btn-close"
						aria-label="Close"
						@click="workspace.showSettings = false"
					/>
				</div>
				<div class="modal-body d-flex flex-column gap-4">
					<div class="pb-3 border-bottom d-flex flex-wrap justify-content-between align-items-center gap-3">
						<div>
							<h6 class="fw-semibold mb-1" style="font-size: 0.95rem;">{{ pt("theme") }}</h6>
							<div class="p-meta-tag">{{ pt("themeDesc") }}</div>
						</div>
						<button type="button" class="p-btn" @click="Workspace.toggleTheme()">
							{{ workspace.theme === "dark" ? pt("switchToLight") : pt("switchToDark") }}
						</button>
					</div>

					<div class="pb-3 border-bottom d-flex flex-wrap justify-content-between align-items-center gap-3">
						<div>
							<h6 class="fw-semibold mb-1" style="font-size: 0.95rem;">{{ pt("storageBackups") }}</h6>
							<div class="p-meta-tag">
								{{ pt("storageDesc") }} {{ backupHealth.label }}.
							</div>
						</div>
						<button
							type="button"
							class="p-btn p-btn-primary"
							:disabled="!workspace.compositions.length"
							@click="Workspace.downloadFullBackup()"
						>
							{{ pt("exportBackupNow") }}
						</button>
					</div>

					<div>
						<h6 class="fw-semibold mb-2" style="font-size: 0.95rem;">Board Appearance &amp; Notation</h6>
						<div class="p-settings-body">
							<Options/>
						</div>
					</div>
				</div>
				<div class="modal-footer">
					<button type="button" class="p-btn p-btn-ghost" @click="workspace.showSettings = false">
						{{ pt("done") }}
					</button>
				</div>
			</div>
		</div>
	</div>
</template>

<script setup lang="ts">
	import { pt } from "app/tools/library/i18n";
	import { backupHealth, Workspace, workspace } from "app/tools/library/workspace";
	import Options from "../options.vue";
</script>

<style scoped>
.p-settings-body :deep(section) {
	visibility: visible !important;
	margin-right: 0 !important;
}
</style>
