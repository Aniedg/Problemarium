<template>
	<div class="p-app">
		<Library v-show="state.tab == 9"/>

		<div v-show="state.tab != 9" class="p-editor-root">
			<ActiveBar/>
			<div
				class="p-editor-shell"
				:class="{
					'no-left': !workspace.leftPanelOpen,
					'no-right': !workspace.rightPanelOpen,
				}"
			>
				<EditorLeftPanel v-show="workspace.leftPanelOpen"/>

				<main class="p-board-stage">
					<div class="p-board-stage-inner">
						<FenHeader/>
						<Zone/>
						<BoardToolbar/>
						<div v-if="state.tab === 6" class="p-modal-section p-play-drawer mx-auto mt-2">
							<PlayPanel/>
						</div>
					</div>
				</main>

				<VersionHistory v-show="workspace.rightPanelOpen"/>
			</div>
		</div>

		<div v-if="state.tab == 9" class="container-xl px-3 mt-auto">
			<hr class="my-3" style="border-color: var(--p-border);">
			<AppFooter/>
		</div>

		<VersionCompare/>
		<SettingsModal/>
		<DatabaseModal/>
		<ExportModal/>
		<Alert/>
		<Confirm/>
		<iframe v-if="state.split" src="."/>
	</div>
</template>

<script setup lang="ts">
	import { state } from "app/store";
	import { workspace } from "app/tools/library/workspace";
	import Alert from "./dialogs/alert.vue";
	import Confirm from "./dialogs/confirm.vue";
	import FenHeader from "./header.vue";
	import Zone from "./zone.vue";
	import AppFooter from "./footer.vue";
	import PlayPanel from "./pages/play.vue";
	import Library from "./pages/library/library.vue";
	import ActiveBar from "./pages/library/activeBar.vue";
	import EditorLeftPanel from "./pages/library/editorLeftPanel.vue";
	import BoardToolbar from "./pages/library/boardToolbar.vue";
	import VersionHistory from "./pages/library/versionHistory.vue";
	import VersionCompare from "./pages/library/versionCompare.vue";
	import SettingsModal from "./pages/library/settingsModal.vue";
	import DatabaseModal from "./pages/library/databaseModal.vue";
	import ExportModal from "./pages/library/exportModal.vue";
</script>
