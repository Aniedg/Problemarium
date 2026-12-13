export const COMMON_CONDITIONS = [
	"Circe",
	"AndernachChess",
	"AntiAndernachChess",
	"Madrasi",
	"Maximummer",
	"GridChess",
	"Take&MakeChess",
	"Sentinelles",
	"PatrolChess",
	"ChecklessChess",
	"NoCapture",
	"Isardam",
	"Bicolores",
	"ChameleonChess",
	"Annihilation",
];

export const COMMON_OPTIONS = [
	"Try",
	"SetPlay",
	"Duplex",
	"HalfDuplex",
	"NullMoves",
	"Intelligent",
	"WhiteToPlay",
];

export interface PopeyeDirectives {
	conditions: string[];
	twins: string[];
	options: string[];
}

export function parsePopeyeDirectives(input: string): PopeyeDirectives {
	const conditions: string[] = [];
	const twins: string[] = [];
	const options: string[] = [];

	for(const raw of input.split(/\r?\n/)) {
		const line = raw.trim();
		if(!line) continue;
		const condMatch = /^Condition\s+(.+)$/i.exec(line);
		if(condMatch) {
			for(const token of condMatch[1].trim().split(/\s+/)) {
				if(token && !conditions.includes(token)) conditions.push(token);
			}
			continue;
		}
		const twinMatch = /^Twin\s+(.+)$/i.exec(line);
		if(twinMatch) {
			twins.push(twinMatch[1].trim());
			continue;
		}
		const optMatch = /^Option\s+(.+)$/i.exec(line);
		if(optMatch) {
			for(const token of optMatch[1].trim().split(/\s+/)) {
				if(token && !options.includes(token)) options.push(token);
			}
		}
	}
	return { conditions, twins, options };
}

function appendLine(input: string, line: string): string {
	const trimmed = input.replace(/\s+$/, "");
	return trimmed ? `${trimmed}\n${line}` : line;
}

export function addPopeyeCondition(input: string, cond: string): string {
	const clean = cond.trim();
	if(!clean) return input;
	const { conditions } = parsePopeyeDirectives(input);
	if(conditions.some(c => c.toLowerCase() === clean.toLowerCase())) return input;
	return appendLine(input, `Condition ${clean}`);
}

export function removePopeyeCondition(input: string, cond: string): string {
	const target = cond.trim().toLowerCase();
	const lines = input.split(/\r?\n/);
	const out: string[] = [];
	for(const raw of lines) {
		const m = /^(\s*Condition\s+)(.+)$/i.exec(raw);
		if(!m) {
			out.push(raw);
			continue;
		}
		const remaining = m[2].trim().split(/\s+/).filter(t => t.toLowerCase() !== target);
		if(remaining.length > 0) {
			out.push(`Condition ${remaining.join(" ")}`);
		}
	}
	return out.join("\n").replace(/\n{3,}/g, "\n\n").trim();
}

export function addPopeyeTwin(input: string, twin: string): string {
	const clean = twin.trim();
	if(!clean) return input;
	return appendLine(input, `Twin ${clean}`);
}

export function removePopeyeTwin(input: string, index: number): string {
	const lines = input.split(/\r?\n/);
	let twinIdx = 0;
	const out = lines.filter(raw => {
		if(/^\s*Twin\s+/i.test(raw)) {
			const keep = twinIdx !== index;
			twinIdx++;
			return keep;
		}
		return true;
	});
	return out.join("\n").replace(/\n{3,}/g, "\n\n").trim();
}

export function togglePopeyeOption(input: string, option: string): string {
	const target = option.trim();
	if(!target) return input;
	const { options } = parsePopeyeDirectives(input);
	const exists = options.some(o => o.toLowerCase() === target.toLowerCase());
	if(!exists) {
		return appendLine(input, `Option ${target}`);
	}
	const lines = input.split(/\r?\n/);
	const out: string[] = [];
	for(const raw of lines) {
		const m = /^(\s*Option\s+)(.+)$/i.exec(raw);
		if(!m) {
			out.push(raw);
			continue;
		}
		const remaining = m[2].trim().split(/\s+/).filter(t => t.toLowerCase() !== target.toLowerCase());
		if(remaining.length > 0) {
			out.push(`Option ${remaining.join(" ")}`);
		}
	}
	return out.join("\n").replace(/\n{3,}/g, "\n\n").trim();
}
