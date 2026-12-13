import { defaultCustomMap, defaultPieceMap, isOrthodoxPiece } from "app/meta/popeye/base";

export type FairyColor = "w" | "b" | "n";

export interface FairyPieceEntry {
	popeyeCode: string;
	fenKey: string;
	name: string;
	isDefault: boolean;
}

const KNOWN_NAMES: Record<string, string> = {
	AL: "Alfil",
	AM: "Amazon",
	AN: "Antelope",
	AO: "Alfil-Knight",
	AR: "Archbishop",
	BE: "Bishop-Equihopper",
	BH: "Bishop-Hopper",
	BI: "Bouncer",
	BK: "Berolina King",
	BL: "Bishop-Lion",
	BM: "Bishop-Mao",
	BN: "Berolina Knight",
	BP: "Berolina Pawn",
	BR: "Bishop-Rook",
	BS: "Berolina Superpawn",
	BT: "Bishophopper-Twin",
	BU: "Bucephale",
	BW: "Bishop-Wazir",
	C: "Camel",
	CA: "Camel",
	CG: "Circle-Grasshopper",
	CH: "Chancellor",
	CP: "Chinese Pawn",
	CR: "Cardinal",
	CT: "Centaur",
	DA: "Dabbaba",
	DB: "Dabbaba",
	DG: "Double Grasshopper",
	DK: "Dabbaba-King",
	DO: "Dolphin",
	DR: "Dragon",
	DS: "Camelrider",
	DU: "Dummy",
	EA: "Eagle",
	EH: "Equihopper",
	EK: "Empress-King",
	EM: "Empress",
	EQ: "Equihopper",
	ET: "Eurasian",
	FA: "Ferz-Alfil",
	FE: "Ferz",
	FR: "Friend",
	G: "Grasshopper",
	GE: "Grasshopper-Equihopper",
	GF: "Grasshopper-Ferz",
	GH: "Grasshopper-Hopper",
	GI: "Giraffe",
	GL: "Grasshopper-Lion",
	GN: "Gnu",
	GR: "Grasshopper-Rook",
	GT: "Guard",
	GY: "Gryphon",
	HA: "Hamilcar",
	I: "Imitator",
	KA: "Kangaroo",
	KH: "King-Hopper",
	KL: "King-Lion",
	KO: "Kangaroo-Lion",
	KP: "Knight-Pawn",
	L: "Leo",
	LB: "Lion-Bishop",
	LE: "Leo",
	LH: "Lion-Hopper",
	LI: "Lion",
	LN: "Lion-Knight",
	LO: "Locust",
	LR: "Lion-Rook",
	LS: "Long-Leaper",
	M: "Mao",
	MA: "Mao",
	MG: "Marguerite",
	MH: "Mao-Hopper",
	ML: "Mao-Lion",
	MM: "Mammoth",
	MO: "Moa",
	MP: "Marine Pawn",
	MS: "Marine Knight",
	N: "Nightrider",
	NA: "Naiad",
	ND: "Nightrider-Dabbaba",
	NE: "Neutral",
	NH: "Nightrider-Hopper",
	NL: "Nightrider-Lion",
	NO: "Non-stop Equihopper",
	O: "Orphan",
	OA: "Orix",
	OH: "Orphan-Hopper",
	OK: "Orix-King",
	OR: "Orphan",
	PA: "Pao",
	PO: "Pao",
	PP: "Pao-Pawn",
	PR: "Princess",
	QE: "Queen-Equihopper",
	QF: "Queen-Ferz",
	QN: "Queen-Nightrider",
	QQ: "Queen-Hopper",
	RA: "Rabbit",
	RB: "Rook-Bishop",
	RE: "Rook-Equihopper",
	RF: "Rook-Ferz",
	RH: "Rhino",
	RK: "Rook-King",
	RL: "Rook-Lion",
	RM: "Rook-Mao",
	RN: "Rose-Knight",
	RO: "Rose",
	RP: "Rook-Pawn",
	RR: "Rook-Rider",
	RT: "Rook-Twin",
	RW: "Rook-Wazir",
	S: "Knight",
	SA: "Squirrel",
	SE: "Siren",
	SH: "Ship",
	SI: "Siren",
	SK: "Skipper",
	SO: "Sorceress",
	SP: "Superpawn",
	SQ: "Squirrel",
	SS: "Superknight",
	ST: "Sturm",
	SW: "Swallow",
	TH: "Triton",
	TR: "Triton",
	UU: "Ubi-Ubi",
	VA: "Vao",
	WA: "Wazir",
	WE: "Wazir-Equihopper",
	WR: "Wazir-Rook",
	Z: "Zebra",
	ZE: "Zebra",
	ZH: "Zebra-Hopper",
	ZR: "Zebrarider",
};

export function getFairyCatalog(): FairyPieceEntry[] {
	const entries: FairyPieceEntry[] = [];
	const defaultReverse = new Map<string, string>();
	for(const [fenKey, code] of Object.entries(defaultCustomMap)) {
		defaultReverse.set(`${fenKey}:${code}`, fenKey);
	}

	for(const [fenKey, codesStr] of Object.entries(defaultPieceMap)) {
		if(isOrthodoxPiece(fenKey)) continue;
		for(const rawCode of codesStr.split(",")) {
			const popeyeCode = rawCode.trim();
			if(!popeyeCode) continue;
			entries.push({
				popeyeCode,
				fenKey,
				name: KNOWN_NAMES[popeyeCode] ?? `Fairy ${popeyeCode}`,
				isDefault: defaultReverse.has(`${fenKey}:${popeyeCode}`),
			});
		}
	}

	entries.sort((a, b) => {
		if(a.isDefault !== b.isDefault) return a.isDefault ? -1 : 1;
		return a.name.localeCompare(b.name) || a.popeyeCode.localeCompare(b.popeyeCode);
	});
	return entries;
}

export function formatFairyToken(fenKey: string, color: FairyColor): string {
	const upper = fenKey.toUpperCase();
	if(color === "w") return upper;
	if(color === "b") return upper.toLowerCase();
	return `-${upper}`;
}

export function getFairyMappingState(
	fenKey: string,
	popeyeCode: string,
	customMap: Record<string, string>,
): "active" | "conflict" | "unmapped" {
	const upper = fenKey.toUpperCase();
	if(!(upper in customMap)) return "unmapped";
	return customMap[upper] === popeyeCode ? "active" : "conflict";
}
