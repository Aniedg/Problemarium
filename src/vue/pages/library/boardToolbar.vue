<template>
	<div class="p-board-toolbar mt-2">
		<div class="p-board-toolbar-group">
			<button
				type="button"
				class="p-btn p-btn-sm"
				:disabled="!canUndo || noEditing()"
				title="Undo (Ctrl/Cmd+Z)"
				@click="Workspace.undoBoard()"
			>
				<i class="fa-solid fa-rotate-left"/>{{ pt("undo") }}
			</button>
			<button
				type="button"
				class="p-btn p-btn-sm"
				:disabled="!canRedo || noEditing()"
				title="Redo (Ctrl/Cmd+Shift+Z)"
				@click="Workspace.redoBoard()"
			>
				<i class="fa-solid fa-rotate-right"/>{{ pt("redo") }}
			</button>
		</div>

		<div class="p-board-toolbar-group">
			<button
				type="button"
				class="p-btn p-btn-sm"
				:disabled="noEditing()"
				title="Clear board"
				@click="FEN.empty"
			>
				<i class="fa-solid fa-trash-can"/>{{ pt("clear") }}
			</button>
			<button
				type="button"
				class="p-btn p-btn-sm"
				:disabled="noEditing()"
				title="Initial chess position"
				@click="FEN.reset()"
			>
				<i class="fa-solid fa-flag-checkered"/>{{ pt("start") }}
			</button>
			<button
				type="button"
				class="p-btn p-btn-sm"
				:disabled="noEditing()"
				title="Flip board vertically"
				@click="FEN.invert(false)"
			>
				<i class="fa-solid fa-arrows-up-down"/>{{ pt("flip") }}
			</button>
		</div>

		<div class="p-board-toolbar-group position-relative">
			<button
				type="button"
				class="p-btn p-btn-sm"
				:class="{ 'is-active-tool': transformOpen }"
				:disabled="noEditing()"
				aria-haspopup="menu"
				:aria-expanded="transformOpen"
				@click.stop="transformOpen = !transformOpen"
			>
				<i class="fa-solid fa-up-down-left-right"/>{{ pt("transform") }}
				<i
					class="fa-solid fa-chevron-down ms-1"
					style="font-size: 0.65rem; transition: transform 150ms ease;"
					:style="{ transform: transformOpen ? 'rotate(180deg)' : undefined }"
				/>
			</button>
			<div
				v-if="transformOpen"
				class="p-transform-menu"
				role="menu"
				aria-label="Board transformations"
				@click.stop
			>
				<div class="p-meta-tag px-1 pb-1 fw-semibold">{{ pt("shift") }}</div>
				<div class="d-flex gap-1 pb-2">
					<button type="button" class="p-btn p-btn-sm flex-grow-1" title="Shift left" @click="runTransform(() => shiftBy(-1, 0))">
						<i class="fa-solid fa-arrow-left"/>
					</button>
					<button type="button" class="p-btn p-btn-sm flex-grow-1" title="Shift right" @click="runTransform(() => shiftBy(1, 0))">
						<i class="fa-solid fa-arrow-right"/>
					</button>
					<button type="button" class="p-btn p-btn-sm flex-grow-1" title="Shift up" @click="runTransform(() => shiftBy(0, -1))">
						<i class="fa-solid fa-arrow-up"/>
					</button>
					<button type="button" class="p-btn p-btn-sm flex-grow-1" title="Shift down" @click="runTransform(() => shiftBy(0, 1))">
						<i class="fa-solid fa-arrow-down"/>
					</button>
				</div>
				<div class="p-meta-tag px-1 pb-1 fw-semibold">{{ pt("rotateMirror") }}</div>
				<div class="d-flex gap-1 pb-2">
					<button type="button" class="p-btn p-btn-sm flex-grow-1" title="Rotate 90° CCW" @click="runTransform(() => rotateBy(-1))">
						<i class="fa-solid fa-rotate-left"/>
					</button>
					<button type="button" class="p-btn p-btn-sm flex-grow-1" title="Rotate 90° CW" @click="runTransform(() => rotateBy(1))">
						<i class="fa-solid fa-rotate-right"/>
					</button>
					<button type="button" class="p-btn p-btn-sm flex-grow-1" title="Mirror horizontally" @click="runTransform(() => mirrorBy('-'))">
						<i class="fa-solid fa-arrows-left-right"/>
					</button>
					<button type="button" class="p-btn p-btn-sm flex-grow-1" title="Mirror vertically" @click="runTransform(() => mirrorBy('|'))">
						<i class="fa-solid fa-arrows-up-down"/>
					</button>
				</div>
				<div class="p-meta-tag px-1 pb-1 fw-semibold">{{ pt("coloursNotation") }}</div>
				<div class="d-flex flex-column gap-1">
					<button type="button" class="p-btn p-btn-sm w-100 justify-content-start" @click="runTransform(() => FEN.invert(true))">
						{{ pt("swapColors") }}
					</button>
					<div class="d-flex gap-1">
						<button type="button" class="p-btn p-btn-sm flex-grow-1" @click="runTransform(() => FEN.color(1))">{{ pt("white") }}</button>
						<button type="button" class="p-btn p-btn-sm flex-grow-1" @click="runTransform(() => FEN.color(-1))">{{ pt("black") }}</button>
						<button type="button" class="p-btn p-btn-sm flex-grow-1" @click="runTransform(() => FEN.color(0))">{{ pt("neutral") }}</button>
					</div>
					<button
						v-if="!store.board.SN"
						type="button"
						class="p-btn p-btn-sm w-100 justify-content-start"
						@click="runTransform(() => FEN.fixSN())"
					>
						{{ pt("convertSN") }}
					</button>
				</div>
			</div>

			<button
				type="button"
				class="p-btn p-btn-sm"
				:class="{ 'p-btn-primary': state.tab === 6 || state.play.playing }"
				title="Play / Record Moves"
				@click="togglePlay"
			>
				<i class="fa-solid fa-gamepad"/>{{ pt("play") }}
			</button>
		</div>
	</div>
</template>

<script setup lang="ts">
	import { onBeforeUnmount, onMounted, ref } from "vue";

	import { state, store, noEditing } from "app/store";
	import { stopAnimation } from "app/view/animation";
	import { replace, createSnapshot, FEN } from "app/interface/squares";
	import { shift, mirror, rotate } from "app/meta/fen";
	import { setOption } from "app/interface/layout";
	import { pt } from "app/tools/library/i18n";
	import { canRedo, canUndo, Workspace } from "app/tools/library/workspace";

	const transformOpen = ref(false);

	function onKeydown(event: KeyboardEvent): void {
		if(event.key === "Escape") transformOpen.value = false;
	}

	onMounted(() => {
		window.addEventListener("keydown", onKeydown);
	});
	onBeforeUnmount(() => {
		window.removeEventListener("keydown", onKeydown);
	});

	function runTransform(fn: () => void): void {
		fn();
	}

	function togglePlay(): void {
		state.tab = state.tab === 6 ? 0 : 6;
	}

	function shiftBy(dx: number, dy: number): void {
		stopAnimation(true);
		const { w, h } = store.board;
		replace(shift(createSnapshot(), dx, dy, w, h));
	}

	function mirrorBy(d: string): void {
		stopAnimation(true);
		const { w, h } = store.board;
		replace(mirror(createSnapshot(), d, w, h));
	}

	function rotateBy(d: number): void {
		stopAnimation(true);
		const { w, h } = store.board;
		if(w !== h) setOption({ w: h, h: w });
		replace(rotate(createSnapshot(), d, w, h));
	}
</script>
