<template>
	<div v-show="state.compute == 'py'">
		<div v-show="!state.popeye.playing && !state.popeye.editMap">
			<textarea
				v-model="state.popeye.input"
				class="form-control p-mono mb-2"
				style="font-size: 13px;"
				rows="5"
				:disabled="state.popeye.running"
				:placeholder="placeholder"
			/>
			<div class="mb-3 d-flex flex-wrap align-items-center justify-content-between gap-2">
				<button
					type="button"
					class="p-btn p-btn-sm"
					:disabled="state.popeye.running"
					@click="Popeye.editMap"
				>
					<i class="fa-solid fa-pen-to-square"/>{{ $t("popeye.mapping") }}
				</button>
				<div class="d-flex align-items-center gap-2">
					<button
						v-if="!state.popeye.running && state.popeye.output"
						type="button"
						class="p-btn p-btn-sm"
						:disabled="state.popeye.error"
						@click="Popeye.play"
					>
						{{ $t("popeye.playSolution") }}
					</button>
					<template v-if="!state.popeye.running">
						<button
							v-if="state.play.playing || !state.popeye.input.trim()"
							type="button"
							class="p-btn p-btn-sm p-btn-primary"
							disabled
							:title="state.play.playing ? $t('popeye.exitPlayFirst') : $t('popeye.inputFirst')"
						>
							<i class="fa-solid fa-play"/>{{ $t("popeye.run") }}
						</button>
						<button
							v-else
							type="button"
							class="p-btn p-btn-sm p-btn-primary"
							:title="$t('popeye.runTitle')"
							@click="Popeye.run"
						>
							<i class="fa-solid fa-play"/>{{ $t("popeye.run") }}
						</button>
					</template>
					<button
						v-else
						type="button"
						class="p-btn p-btn-sm"
						@click="Popeye.cancel"
					>
						<i class="fa-solid fa-stop"/>{{ $t("common.cancel") }}
					</button>
				</div>
			</div>
		</div>
		<div v-if="!state.popeye.playing && state.popeye.editMap">
			<textarea
				v-model="state.popeye.mapping"
				class="form-control mb-2"
				rows="5"
				:placeholder="$t('popeye.mapPlaceholder')"
			/>
			<div class="mb-3 row">
				<div class="col">
					<div class="btn-gap">
						<button type="button" class="btn btn-primary" @click="Popeye.saveMap">
							{{ $t("popeye.saveSetting") }}
						</button>
						<button type="button" class="btn btn-secondary" @click="state.popeye.editMap = false">
							{{ $t("common.cancel") }}
						</button>
					</div>
				</div>
				<div class="col-auto text-end">
					<button type="button" class="btn btn-secondary" @click="Popeye.resetMap">
						{{ $t("common.reset") }}
					</button>
				</div>
			</div>
		</div>
		<div v-if="state.popeye.playing" class="mb-3 row">
			<div class="col">
				<div class="btn-gap">
					<button
						type="button"
						class="btn btn-secondary"
						:disabled="state.popeye.index <= 0"
						@click="Popeye.move(0)"
					>
						<i class="fa-solid fa-angles-left fa-fw"/>
					</button>
					<button
						type="button"
						class="btn btn-secondary"
						:disabled="state.popeye.index <= 0"
						@click="Popeye.moveBy(-1)"
					>
						<i class="fa-solid fa-angle-left fa-fw"/>
					</button>
					<button
						type="button"
						class="btn btn-secondary"
						:disabled="state.popeye.index >= state.popeye.steps.length - 1"
						@click="Popeye.moveBy(1)"
					>
						<i class="fa-solid fa-angle-right fa-fw"/>
					</button>
					<button
						type="button"
						class="btn btn-secondary"
						:disabled="state.popeye.index >= state.popeye.steps.length - 1"
						@click="Popeye.move(state.popeye.steps.length - 1)"
					>
						<i class="fa-solid fa-angles-right fa-fw"/>
					</button>
				</div>
			</div>
			<div class="col-auto text-end">
				<button type="button" class="btn btn-secondary" @click="Popeye.exit">
					{{ $t("common.exitPlaying") }}
				</button>
			</div>
		</div>
		<div v-if="state.popeye.output && !state.popeye.running" class="p-tabs mb-2" role="tablist" aria-label="Solution view">
			<button
				type="button"
				role="tab"
				:aria-selected="effectiveView === 'raw'"
				:class="{ active: effectiveView === 'raw' }"
				@click="setView('raw')"
			>
				Raw
			</button>
			<button
				type="button"
				role="tab"
				:aria-selected="effectiveView === 'compact'"
				:class="{ active: effectiveView === 'compact' }"
				@click="setView('compact')"
			>
				Compact
			</button>
			<button
				type="button"
				role="tab"
				:aria-selected="effectiveView === 'interactive'"
				:class="{ active: effectiveView === 'interactive' }"
				:disabled="state.popeye.error"
				@click="setView('interactive')"
			>
				Interactive
			</button>
		</div>

		<div
			v-show="state.popeye.output && effectiveView !== 'compact'"
			id="Output"
			class="form-control"
			@click="Popeye.step($event)"
			v-html="state.popeye.output"
		/>

		<div v-if="state.popeye.output && effectiveView === 'compact'">
			<div
				v-if="!compactResult.ok && compactResult.reason"
				class="p-meta-tag mb-1"
				style="color: var(--p-danger);"
			>
				{{ compactResult.reason }}
			</div>
			<pre
				class="form-control p-mono mb-0"
				style="max-height: 280px; overflow-y: auto; font-size: 13px; white-space: pre-wrap;"
			>{{ compactResult.compact }}</pre>
			<div class="mt-2">
				<CopyButton :factory="copyCompact" class="btn-secondary btn-sm">
					Copy Compact Solution
				</CopyButton>
			</div>
		</div>

		<div class="mt-2 d-flex justify-content-between align-items-center gap-2">
			<a
				href="https://github.com/thomas-maeder/popeye/blob/master/py-engl.txt"
				target="_blank"
				class="p-btn p-btn-sm text-decoration-none"
			>
				<i class="fa-solid fa-book-open"/>{{ $t("popeye.docs") }}
			</a>
		</div>
	</div>
</template>

<script setup lang="ts">
	import { computed, ref } from "vue";
	import { useI18n } from "vue-i18n";

	import { state } from "app/store";
	import { Popeye } from "app/tools/popeye/popeye";
	import { formatCompactSolution } from "app/tools/popeye/compactSolution";
	import CopyButton from "@/components/copyButton.vue";

	const { t } = useI18n();
	const viewMode = ref<"raw" | "compact">("raw");

	const effectiveView = computed(() =>
		state.popeye.playing ? "interactive" : viewMode.value
	);

	const compactResult = computed(() =>
		formatCompactSolution(state.popeye.intOutput || state.popeye.output)
	);

	function setView(mode: "raw" | "compact" | "interactive"): void {
		if(mode === "interactive") {
			if(!state.popeye.playing && !state.popeye.error) Popeye.play();
			return;
		}
		if(state.popeye.playing) Popeye.exit();
		viewMode.value = mode;
	}

	function copyCompact(): string {
		return compactResult.value.compact;
	}

	// The Popeye instructions themselves are not translated.
	const placeholder = computed(() => t("popeye.example") + "\n=============\nStipulation #2\nOption Variation");
</script>
