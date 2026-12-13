<template>
	<header class="w-passive-100 mb-2">
		<div class="d-flex flex-wrap align-items-center gap-2">
			<div class="flex-grow-1" style="min-width: 220px;">
				<input
					v-model="currentFEN"
					type="text"
					class="form-control p-mono"
					:placeholder="$t('header.placeholder')"
					aria-label="FEN position"
					@input="onFenInput"
					@change="FEN.update"
					@keydown.enter="FEN.update"
				>
			</div>
			<div v-cloak class="d-flex align-items-center gap-2 flex-shrink-0">
				<span class="p-meta-tag fw-semibold p-mono" v-text="status.pieceCount"/>
				<button
					v-if="status.envReady && env.canCopy"
					type="button"
					class="p-btn p-btn-sm"
					:title="$t('common.copy')"
					@click="copy"
				>
					<i class="fa-regular fa-copy"/>
				</button>
				<button
					v-if="status.envReady && env.canPaste"
					type="button"
					class="p-btn p-btn-sm"
					:disabled="noEditing()"
					:title="$t('common.paste')"
					@click="paste"
				>
					<i class="fa-regular fa-paste"/>
				</button>
			</div>
		</div>
	</header>
</template>

<script setup lang="ts">
	import { status, noEditing } from "app/store";
	import { env } from "app/meta/env";
	import { currentFEN, setFEN, FEN } from "app/interface/squares";
	import { readText } from "app/interface/copy";

	function onFenInput(): void {
		if(noEditing()) return;
		const boardPart = currentFEN.value.trim().split(/\s+/)[0] || "";
		const slashes = boardPart.match(/\//g)?.length ?? 0;
		if(slashes >= 7) {
			FEN.update();
		}
	}

	function copy(): void {
		gtag("event", "fen_copy");
		navigator.clipboard.writeText(currentFEN.value);
	}

	async function paste(): Promise<void> {
		gtag("event", "fen_paste");
		setFEN(await readText(), true);
	}
</script>
