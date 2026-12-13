import { nextTick } from "vue";

import { deepAssign } from "app/meta/clone";
import { cnvGhost, cnvMain, cnvSquares, cnvTemplate, cnvTempGhost } from "app/meta/el";
import { SETTINGS_KEY, getRenderSize, search, state, status, store } from "app/store";
import { boardScale, draw, drawEmpty, drawTemplate, load } from "app/view/render";
import { callback, container, createSquares, paste, pushState, setFEN, setSquareSize, createSnapshot, toFEN } from "./squares";
import { getDimensions, PALETTE_SIZE, sanitizeBorder } from "app/meta/option";
import { env } from "app/meta/env";
import { dpr } from "app/meta/dpr";
import { redrawSDK } from "app/api/sdk-base";
import { BOARD_SIZE, ONE_SECOND, TEMPLATE_SIZE } from "app/meta/constants";

import type { BoardOptions, Border } from "app/meta/option";

const PX = "px";
const X_GAP = 2; // in rem

const Zone = document.getElementById("Zone") as HTMLDivElement;
const DragZone = document.getElementById("DragZone") as HTMLDivElement;
const EditZone = document.getElementById("EditZone") as HTMLDivElement;

function bodyWidth(): number {
	return document.body.clientWidth / (state.split ? 2 : 1);
}

function availableStageWidth(): number {
	const stage = Zone.closest(".p-board-stage") as HTMLElement | null;
	if(stage && stage.clientWidth > 0) {
		return Math.max(240, stage.clientWidth - 40);
	}
	return bodyWidth();
}

// On mobile devices, canvas context might get recycled
// when the app goes to background.
// We force re-render when we get back to ensure everything is in display.
document.addEventListener("visibilitychange", () => {
	if(document.visibilityState == "visible") {
		draw();
		drawTemplate();
	}
});

export async function setOption(
	o: Partial<BoardOptions>, force?: boolean
): Promise<void> {
	const options = store.board;
	const changed: Record<string, boolean> = {};
	for(const k in o) {
		const key = k as keyof BoardOptions;
		changed[key] = o[key] !== options[key];
	}
	Object.assign(options, o);
	const { border, margin, w, h } = getDimensions(options);

	// Decide mode
	const newMode = getMode(options, margin, border);
	changed.mode = newMode !== status.hor;
	status.hor = newMode;

	const prevScale = boardScale.value;
	boardScale.value = computeBoardScale(options, margin, border, status.hor);
	const scaleChanged = Math.abs(prevScale - boardScale.value) > 0.01;

	const dimChange = changed.w || changed.h;
	if(dimChange || force) createSquares();

	const shouldUpdateAsset = force || changed.set || changed.size;
	const shouldRedraw = shouldUpdateAsset || changed.border;
	const shouldDrawBoard = shouldRedraw || dimChange || scaleChanged;
	const shouldDrawTemplate = shouldRedraw || changed.mode;

	if(shouldDrawTemplate) setupTemplate(PALETTE_SIZE, border.size, margin);
	if(shouldDrawBoard) setupBoard(w, h);
	resize();

	// Async parts
	if(shouldUpdateAsset) {
		await load();
		redrawSDK();
	}
	if(shouldDrawBoard) draw();
	if(shouldDrawTemplate) drawTemplate();

	nextTick(resize); // Just in case; solves glitch in Popeye play mode
}

function computeBoardScale(
	o: BoardOptions, margin: IPoint, border: Border, hor: boolean
): number {
	const stage = Zone.closest(".p-board-stage") as HTMLElement | null;
	if(!stage || stage.clientWidth === 0) return 1;

	const availW = availableStageWidth();
	const availH = Math.max(300, window.innerHeight - 150);
	const baseW = o.w * o.size + 2 * border.size + margin.x;
	const baseH = o.h * o.size + 2 * border.size + margin.y;
	const tpW = hor ? (BOARD_SIZE * PALETTE_SIZE + 2 * border.size) : 236;
	const tpH = (hor ? TEMPLATE_SIZE : BOARD_SIZE) * PALETTE_SIZE + 2 * border.size;

	const maxBoardW = Math.min(480, hor ? availW : availW - tpW - 40);
	const maxBoardH = Math.min(480, hor ? availH - tpH - 36 : availH - 20);
	return Math.max(0.6, Math.min(maxBoardW / baseW, maxBoardH / baseH, 1.35));
}

function getMode(o: BoardOptions, margin: IPoint, border: Border): boolean {
	const rem = getREM();
	const NUM_BORDERS = 4; // 2 for board, 2 for template
	const SENSITIVITY = 0.2; // to prevent floating error
	return availableStageWidth() <
		o.w * o.size + TEMPLATE_SIZE * PALETTE_SIZE + margin.x +
		NUM_BORDERS * border.size +
		(2 * X_GAP + SENSITIVITY) * rem;
}

function setupTemplate(size: number, borderSize: number, margin: IPoint): void {
	let tw = (TEMPLATE_SIZE * size + 2 * borderSize) * dpr;
	let th = (BOARD_SIZE * size + 2 * borderSize) * dpr;
	if(status.hor) [tw, th] = [th + margin.x * dpr, tw];
	else th += margin.y * dpr;
	if(cnvTemplate.width !== tw || cnvTemplate.height !== th) {
		cnvTempGhost.width = cnvTemplate.width = tw;
		cnvTempGhost.height = cnvTemplate.height = th;
	}
}

function setupBoard(w: number, h: number): void {
	const bw = Math.round(w * dpr * boardScale.value);
	const bh = Math.round(h * dpr * boardScale.value);
	if(cnvMain.width !== bw || cnvMain.height !== bh) {
		cnvSquares.width = cnvGhost.width = cnvMain.width = bw;
		cnvSquares.height = cnvGhost.height = cnvMain.height = bh;
	}
	drawEmpty(cnvSquares.getContext("2d")!);
}

function setDimension(dim: Partial<BoardOptions>): void {
	const { w, h } = store.board;
	const shot = createSnapshot();
	setOption(dim);
	paste(shot, w, h);
}

export function resize(): void {
	Zone.style.maxWidth = "100%";
	cnvMain.style.width = Math.round(cnvMain.width / dpr) + PX;
	cnvMain.style.height = Math.round(cnvMain.height / dpr) + PX;
	cnvTemplate.style.width = Math.round(cnvTemplate.width / dpr) + PX;
	cnvTemplate.style.height = Math.round(cnvTemplate.height / dpr) + PX;

	const { w } = store.board;
	const r = getRenderSize(undefined, undefined, BOARD_SIZE);
	if(status.hor) {
		if(w > BOARD_SIZE) {
			cnvTemplate.style.width = r.width + PX;
		} else if(w < BOARD_SIZE) {
			const { width } = getRenderSize(cnvTemplate, true, w);
			cnvMain.style.width = width + PX;
		}
	}
	container.style.borderWidth = `${r.offset.y}px ${r.offset.r}px ${r.offset.b}px ${r.offset.x}px`;

	const rem = getREM();
	Zone.style.width = "unset";

	cnvGhost.style.width = cnvMain.clientWidth + PX;
	cnvGhost.style.height = cnvMain.clientHeight + PX;
	cnvTempGhost.style.width = cnvTemplate.clientWidth + PX;
	cnvTempGhost.style.height = cnvTemplate.clientHeight + PX;

	setSquareSize(r.s);

	const NUM_GAPS = 3; // 2 on the sides and 1 in between
	if(
		Zone.clientWidth <
		DragZone.clientWidth + cnvMain.clientWidth + NUM_GAPS * X_GAP * rem
	) {
		EditZone.style.marginTop = -DragZone.clientHeight + PX;
		EditZone.style.width = DragZone.clientWidth + PX;
		status.collapse = true;
	} else {
		EditZone.style.marginTop = "0";
		EditZone.style.width = "unset";
		status.collapse = false;
	}
}

function getREM(): number {
	return parseFloat(getComputedStyle(document.documentElement).fontSize);
}

export async function initLayout(): Promise<void> {
	window.addEventListener("resize", () => setOption({}));
	const fen = search.get("fen");
	await setOption({}, true);
	callback.draw = draw;
	callback.setOption = setOption;
	if(fen) {
		setFEN(fen, true);
		pushState();
	} else {
		toFEN();
	}
	setTimeout(resize, ONE_SECOND); // This is needed on old Safari
}

// Split mode RWD
if(!env.isTop) {
	function resizeSelf(): void {
		try {
			parent.resizeIframe();
		} catch {
			//
		}
	}
	if(typeof ResizeObserver !== "undefined") {
		const observer = new ResizeObserver(resizeSelf);
		observer.observe(document.body);
	} else {
		// fallback to MutationObserver
		const observer = new MutationObserver(resizeSelf);
		observer.observe(document.body, { childList: true });
	}
	resizeSelf(); // init
} else {
	window.resizeIframe = function() {
		const iframe = document.getElementsByTagName("iframe")[0];
		if(!iframe) return;
		iframe.style.minHeight = iframe.contentDocument!.body.scrollHeight + PX;
	};
}

declare global {
	interface Window {
		resizeIframe: Action;
	}
}

export const Layout = {
	setDimension,
	setBorder(el: HTMLInputElement) {
		const border = sanitizeBorder(el.value);
		if(!border) {
			el.value = store.board.border;
		} else {
			el.value = border;
			setOption({ border });
		}
	},
	get set() { return store.board.set; },
	set set(v) { setOption({ set: v }); },
	get size() { return store.board.size; },
	set size(v) { setOption({ size: v }); },
	get height() { return store.board.h; },
	set height(v) { setDimension({ h: v }); },
	get width() { return store.board.w; },
	set width(v) { setDimension({ w: v }); },
};

addEventListener("storage", e => {
	if(e.storageArea == localStorage && e.key == SETTINGS_KEY) {
		const settingsString = localStorage.getItem(SETTINGS_KEY);
		const settings = settingsString ? JSON.parse(settingsString) : null;
		deepAssign(store, settings, true);
		setOption({}, true);
	}
});
