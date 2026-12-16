import { Main, P, SQ, Twin } from "app/meta/popeye/base";

export interface CompactSolutionResult {
	ok: boolean;
	compact: string;
	reason?: string;
	raw: string;
}

const TWIN_RE = new RegExp(`^(?:${Twin})$`);
const MOVE_TOKEN_RE = new RegExp(
	String.raw`^(?<count>\d+\.(?:\.\.)?)?(?<body_all>${Main.replace(/\?<[^>]+>/g, "")}(?:\/${Main.replace(/\?<[^>]+>/g, "")})*)(?<tail>(?:\s*(?:[+#=!?\]]|\bep\.|\bzugzwang\.|\bthreat:|\bdia\b|\bbut\b))*)$`
);
const SINGLE_MOVE_RE = new RegExp(
	String.raw`^(?<prefix>(?:[nwb])?r?)(?<piece>${P})?(?<from>${SQ})(?<sep>[-*])(?<to>${SQ})(?<rest>.*)$`
);

interface TreeNode {
	indent: number;
	text: string;
	children: TreeNode[];
}

export function stripRawPopeyeHtml(html: string): string {
	return html
		.replace(/<br\s*\/?>/gi, "\n")
		.replace(/<[^>]+>/g, "")
		.replace(/&lt;/g, "<")
		.replace(/&gt;/g, ">")
		.replace(/&amp;/g, "&")
		.replace(/&nbsp;/g, " ");
}

function compactSingleMove(move: string): string {
	const trimmed = move.trim();
	if(!trimmed || trimmed.startsWith("0-0")) return trimmed;

	const m = SINGLE_MOVE_RE.exec(trimmed);
	if(!m?.groups) return trimmed;

	const { prefix, piece, from, sep, to, rest } = m.groups;
	const capture = sep === "*" ? "x" : "";

	let restClean = rest.replace(/\s+ep\.$/, " e.p.");
	// Compact chained multi-step moves (e.g. a1-b2-c3) if present
	restClean = restClean.replace(new RegExp(`([-*])(${SQ})`, "g"), (_, s: string, sq: string) =>
		`${s === "*" ? "x" : "-"}${sq}`
	);

	if(!piece) {
		// Pawn move: d2-d4 -> d4, c4*d3 -> cxd3
		return capture ? `${prefix}${from[0]}x${to}${restClean}` : `${prefix}${to}${restClean}`;
	}

	return `${prefix}${piece}${capture}${to}${restClean}`;
}

function compactMoveSegment(segment: string): string {
	// Handle compound moves separated by '/' (e.g. Rokagogo: Ke1-e3/wRe8-e2)
	return segment.split("/").map(compactSingleMove).join("/");
}

function compactLineText(line: string): { ok: boolean; text: string } {
	let s = line.trim();
	if(!s) return { ok: true, text: "" };

	s = s.replace(/\s+zugzwang\.?/gi, " zz.");
	s = s.replace(/\s+threat:/gi, " (thr.");
	const hasThreatOpen = s.includes(" (thr.");

	// Replace move expressions inside the line using structured token matching
	const stepRe = new RegExp(
		String.raw`(?<count>\d+\.(?:\.\.)?)?(?<main>(?:0-0(?:-0)?|(?:[nwb])?r?${P}?${SQ}[-*]${SQ}(?:\s*ep\.)?(?:[-*]${SQ})*(?:\[[^\]]+\])*(?:=(?:[nwb])?${P})?(?:\[[^\]]+\])*)(?:\/(?:0-0(?:-0)?|(?:[nwb])?r?${P}?${SQ}[-*]${SQ}(?:\s*ep\.)?(?:[-*]${SQ})*(?:\[[^\]]+\])*(?:=(?:[nwb])?${P})?(?:\[[^\]]+\])*))*)(?<end>\s*[+#=!?]+)?`,
		"g"
	);

	let matchedAny = false;
	const out = s.replace(stepRe, (_, count = "", main = "", end = "") => {
		matchedAny = true;
		const compacted = compactMoveSegment(main);
		const endClean = end ? end.replace(/\s+/g, "") : "";
		return `${count}${compacted}${endClean}`;
	});

	if(!matchedAny && !/^(?:but|dia|setplay|try)\b/i.test(s)) {
		return { ok: false, text: s };
	}

	const normalized = out.replace(/\s{2,}/g, " ").trim();
	return { ok: true, text: hasThreatOpen ? `${normalized}` : normalized };
}

function buildIndentTree(lines: { indent: number; text: string }[]): TreeNode[] {
	const roots: TreeNode[] = [];
	const stack: TreeNode[] = [];

	for(const item of lines) {
		const node: TreeNode = { indent: item.indent, text: item.text, children: [] };
		while(stack.length && stack[stack.length - 1].indent >= item.indent) {
			stack.pop();
		}
		if(stack.length === 0) {
			roots.push(node);
		} else {
			stack[stack.length - 1].children.push(node);
		}
		stack.push(node);
	}
	return roots;
}

function formatNode(node: TreeNode, isRoot = true): string {
	const head = node.text;
	const hasThreat = head.endsWith("(thr.");

	if(node.children.length === 0) {
		return hasThreat ? `${head} ...)` : head;
	}

	if(hasThreat) {
		// First child(ren) with deeper indent than next sibling form the threat
		const first = formatNode(node.children[0], false);
		const rest = node.children.slice(1).map(c => formatNode(c, false));
		const threatPart = `${head} ${first})`;
		return rest.length ? `${threatPart}\n  ${rest.join("\n  ")}` : threatPart;
	}

	// Single linear continuation -> join inline
	if(node.children.length === 1 && !head.includes("!") && !head.includes("?")) {
		return `${head} ${formatNode(node.children[0], false)}`;
	}

	const childStrs = node.children.map(c => formatNode(c, false));
	if(isRoot) {
		// Keep top-level key + variations concise
		const allShort = childStrs.every(c => !c.includes("\n") && c.length < 48);
		if(allShort && childStrs.length <= 6) {
			return `${head}; ${childStrs.join("; ")}`;
		}
		return `${head}\n  ${childStrs.join("\n  ")}`;
	}

	return `${head} (${childStrs.join("; ")})`;
}

export function formatCompactSolution(rawHtmlOrText: string): CompactSolutionResult {
	const raw = stripRawPopeyeHtml(rawHtmlOrText).trim();
	if(!raw) {
		return { ok: false, compact: "", reason: "No Popeye output yet.", raw: "" };
	}

	const lines = raw.split(/\r?\n/);
	const sections: { twinHeader?: string; bodyLines: { indent: number; text: string }[] }[] = [];
	let currentSection: { twinHeader?: string; bodyLines: { indent: number; text: string }[] } = { bodyLines: [] };
	let totalMoves = 0;

	for(const rawLine of lines) {
		const trimmed = rawLine.trim();
		if(!trimmed) continue;

		// Ignore Popeye banner and timing footer
		if(/^Popeye\s+(?:wasm|WASM)/i.test(trimmed)) continue;
		if(/^(?:solution finished|Partial solution)\.\s*Time\s*=|^Partial solution\s+Time\s*=/i.test(trimmed)) continue;
		if(/^(?:no solution|sorry|error)/i.test(trimmed)) {
			return { ok: false, compact: raw, reason: "Solver did not produce a compactable solution.", raw };
		}

		// Twin header e.g. "a)" or "b) nPf2" or "+e) shift a2 ==> b2"
		if(/^(?:\+)?[a-z]\)(?:\s+.*)?$/i.test(trimmed) && (TWIN_RE.test(trimmed) || /^(?:\+)?[a-z]\)$/i.test(trimmed))) {
			if(currentSection.twinHeader || currentSection.bodyLines.length) {
				sections.push(currentSection);
			}
			currentSection = { twinHeader: trimmed.replace(/\s{2,}/g, " "), bodyLines: [] };
			continue;
		}

		const indent = rawLine.length - rawLine.trimStart().length;
		const compacted = compactLineText(trimmed);
		if(!compacted.ok) {
			return {
				ok: false,
				compact: raw,
				reason: `Unrecognised syntax on line "${trimmed}"; showing raw output.`,
				raw,
			};
		}
		totalMoves++;
		currentSection.bodyLines.push({ indent, text: compacted.text });
	}

	if(currentSection.twinHeader || currentSection.bodyLines.length) {
		sections.push(currentSection);
	}

	if(totalMoves === 0) {
		return { ok: false, compact: raw, reason: "No solution moves found in output.", raw };
	}

	const formattedSections = sections.map(sec => {
		const tree = buildIndentTree(sec.bodyLines);
		const body = tree.map(node => formatNode(node, true)).join("\n");
		return sec.twinHeader ? `${sec.twinHeader}\n${body}` : body;
	});

	return {
		ok: true,
		compact: formattedSections.join("\n\n").trim(),
		raw,
	};
}

// Keep unused import guard clean if MOVE_TOKEN_RE is referenced in tests/diagnostics
export { MOVE_TOKEN_RE };
