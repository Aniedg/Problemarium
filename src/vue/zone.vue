<template>
	<div class="text-center">
		<div class="d-inline-block" style="max-width: 100%;">
			<div
				id="Zone"
				class="d-inline-flex justify-content-center text-center"
			>
				<!-- Hidden backing inputs required by squares.ts -->
				<div id="EditZone" class="d-none" aria-hidden="true">
					<canvas id="SN"/>
					<div id="Squares">
						<div v-show="noEditing()" class="play-mask"/>
					</div>
				</div>
				<div
					id="DragZone"
					class="flex-grow-0 pb-2 align-items-start"
					:class="status.hor ? 'flex-column align-items-center' : 'flex-nowrap'"
				>
					<div
						class="position-relative d-inline-block"
						:class="{ 'mb-2': status.hor }"
						style="line-height: 0;"
						role="application"
					>
						<canvas id="CN"/>
						<div class="loader" :class="{ show: status.loading }">
							<div class="h-100 d-flex align-items-center justify-content-center">
								<i class="display-1 fa-solid fa-spinner fa-spin"/>
							</div>
						</div>
						<img id="PV">
					</div>
					<div v-show="!hideTemplate()" class="p-palette-frame" :class="{ 'ms-3': !status.hor }">
						<div class="p-palette-tabs" role="tablist" aria-label="Piece palette mode">
							<button
								type="button"
								role="tab"
								:aria-selected="paletteTab === 'standard'"
								:class="{ active: paletteTab === 'standard' }"
								@click="paletteTab = 'standard'"
							>
								{{ pt("standard") }}
							</button>
							<button
								type="button"
								role="tab"
								:aria-selected="paletteTab === 'fairy'"
								:class="{ active: paletteTab === 'fairy' }"
								@click="paletteTab = 'fairy'"
							>
								{{ pt("fairy") }}
							</button>
						</div>
						<div class="p-palette-body">
							<div v-show="paletteTab === 'standard'" class="p-palette-standard-wrap">
								<canvas
									id="TP"
									role="menu"
								/>
							</div>
							<FairyPicker v-show="paletteTab === 'fairy'"/>
						</div>
					</div>
				</div>
			</div>
		</div>
	</div>
</template>

<script setup lang="ts">
	import { ref } from "vue";

	import { status, noEditing, hideTemplate } from "app/store";
	import { pt } from "app/tools/library/i18n";
	import FairyPicker from "./pages/library/fairyPicker.vue";

	const paletteTab = ref<"standard" | "fairy">("standard");
</script>
