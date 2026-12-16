export interface StipulationPreset {
	value: string;
	label: string;
}

export const COMMON_STIPULATIONS: StipulationPreset[] = [
	{ value: "#2", label: "#2 — Direct mate in 2" },
	{ value: "#3", label: "#3 — Direct mate in 3" },
	{ value: "#4", label: "#4 — Direct mate in 4" },
	{ value: "h#2", label: "h#2 — Helpmate in 2" },
	{ value: "h#2.5", label: "h#2.5 — Helpmate in 2.5" },
	{ value: "h#3", label: "h#3 — Helpmate in 3" },
	{ value: "s#2", label: "s#2 — Selfmate in 2" },
	{ value: "s#3", label: "s#3 — Selfmate in 3" },
	{ value: "r#2", label: "r#2 — Reflexmate in 2" },
	{ value: "ser-h#5", label: "ser-h#5 — Series helpmate in 5" },
	{ value: "ser-#5", label: "ser-#5 — Series mate in 5" },
	{ value: "ser-s#5", label: "ser-s#5 — Series selfmate in 5" },
	{ value: "=2", label: "=2 — Direct stalemate in 2" },
	{ value: "h=2", label: "h=2 — Helpstalemate in 2" },
	{ value: "dia4.0", label: "dia4.0 — Proof game (4.0 moves)" },
];

const STIP_LINE_RE = /^(\s*)(s?stip(?:ulation)?)\s+(.+)$/i;

export function extractStipulationFromPopeyeInput(popeyeInput: string): string {
	for(const raw of popeyeInput.split(/\r?\n/)) {
		const m = STIP_LINE_RE.exec(raw);
		if(m) return m[3].trim();
	}
	return "";
}

export function syncStipulationToPopeyeInput(popeyeInput: string, stipulation: string): string {
	const clean = stipulation.trim();
	const lines = popeyeInput ? popeyeInput.split(/\r?\n/) : [];
	let found = false;
	const out: string[] = [];

	for(const raw of lines) {
		const m = STIP_LINE_RE.exec(raw);
		if(m) {
			if(!found) {
				found = true;
				if(clean) out.push(`${m[1]}${m[2]} ${clean}`);
			}
			continue;
		}
		out.push(raw);
	}

	if(!found && clean) {
		out.unshift(`Stipulation ${clean}`);
	}

	return out.join("\n").replace(/\n{3,}/g, "\n\n").trim();
}

export function describeStipulation(stip: string): string {
	const s = stip.trim();
	if(!s) return "Enter a stipulation or pick a preset (e.g. #2, h#2, s#3).";

	const ser = /^ser-(h|s|r)?([#=])(\d+(?:\.[05])?)$/i.exec(s);
	if(ser) {
		const genre = ser[1]?.toLowerCase() === "h"
			? "helpmate"
			: ser[1]?.toLowerCase() === "s"
				? "selfmate"
				: ser[1]?.toLowerCase() === "r"
					? "reflexmate"
					: ser[2] === "="
						? "stalemate"
						: "mate";
		return `Series ${genre} in ${ser[3]}`;
	}

	const std = /^(h|s|r)?([#=])(\d+(?:\.[05])?)$/i.exec(s);
	if(std) {
		const prefix = std[1]?.toLowerCase();
		const goal = std[2] === "=" ? "stalemate" : "mate";
		const name = prefix === "h"
			? `Help${goal}`
			: prefix === "s"
				? `Self${goal}`
				: prefix === "r"
					? `Reflex${goal}`
					: `Direct ${goal}`;
		return `${name} in ${std[3]}`;
	}

	const pg = /^(?:dia|pg)\s*(\d+(?:\.\d+)?)$/i.exec(s);
	if(pg) return `Proof game (${pg[1]} moves)`;

	return "Custom Popeye stipulation";
}
