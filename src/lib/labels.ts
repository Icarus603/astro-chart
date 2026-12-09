// 名稱、符號、分類。所有介面文字從這裡取，避免散落各處。

export const SIGN_KEYS = [
  "aries", "taurus", "gemini", "cancer", "leo", "virgo",
  "libra", "scorpio", "sagittarius", "capricorn", "aquarius", "pisces",
] as const;

export const SIGN_NAMES = ["牡羊", "金牛", "雙子", "巨蟹", "獅子", "處女", "天秤", "天蠍", "射手", "摩羯", "水瓶", "雙魚"];
export const SIGN_EN = ["Aries", "Taurus", "Gemini", "Cancer", "Leo", "Virgo", "Libra", "Scorpio", "Sagittarius", "Capricorn", "Aquarius", "Pisces"];
const VS = "︎";
export const SIGN_GLYPHS = ["♈", "♉", "♊", "♋", "♌", "♍", "♎", "♏", "♐", "♑", "♒", "♓"].map((g) => g + VS);

export const ELEMENT_NAMES: Record<string, string> = { fire: "火", earth: "土", air: "風", water: "水" };
export const MODALITY_NAMES: Record<string, string> = { cardinal: "基本", fixed: "固定", mutable: "變動" };

export const BODY_NAMES: Record<string, string> = {
  sun: "太陽", moon: "月亮", mercury: "水星", venus: "金星", mars: "火星", jupiter: "木星", saturn: "土星",
  uranus: "天王星", neptune: "海王星", pluto: "冥王星", chiron: "凱龍", node: "北交點", snode: "南交點",
  lilith: "莉莉絲", ceres: "穀神星", pallas: "智神星", juno: "婚神星", vesta: "灶神星",
  asc: "上升", mc: "天頂", dsc: "下降", ic: "天底", vertex: "宿命點", fortune: "福點",
};

export const BODY_EN: Record<string, string> = {
  sun: "Sun", moon: "Moon", mercury: "Mercury", venus: "Venus", mars: "Mars", jupiter: "Jupiter", saturn: "Saturn",
  uranus: "Uranus", neptune: "Neptune", pluto: "Pluto", chiron: "Chiron", node: "North Node", snode: "South Node",
  lilith: "Black Moon Lilith", ceres: "Ceres", pallas: "Pallas", juno: "Juno", vesta: "Vesta",
  asc: "Ascendant", mc: "Midheaven", dsc: "Descendant", ic: "Imum Coeli", vertex: "Vertex", fortune: "Part of Fortune",
};

export const BODY_GLYPHS: Record<string, string> = {
  sun: "☉", moon: "☽", mercury: "☿", venus: "♀", mars: "♂", jupiter: "♃", saturn: "♄",
  uranus: "♅", neptune: "♆", pluto: "♇", chiron: "⚷", node: "☊", snode: "☋", lilith: "⚸",
  ceres: "⚳", pallas: "⚴", juno: "⚵", vesta: "⚶", asc: "AC", mc: "MC", dsc: "DC", ic: "IC", vertex: "Vx", fortune: "⊗",
};
export const glyph = (k: string) => (BODY_GLYPHS[k] ?? k) + (BODY_GLYPHS[k]?.length === 1 ? VS : "");
export const bodyName = (k: string) => BODY_NAMES[k] ?? k;

export const PLANETS10 = ["sun", "moon", "mercury", "venus", "mars", "jupiter", "saturn", "uranus", "neptune", "pluto"];
export const PERSONAL = ["sun", "moon", "mercury", "venus", "mars"];

export const ASPECT_NAMES: Record<string, string> = {
  conjunction: "合相", sextile: "六分相", square: "四分相", trine: "三分相", opposition: "對分相",
  semisextile: "半六分相", semisquare: "半四分相", sesquiquadrate: "八分之三相", quincunx: "梅花相位",
  quintile: "五分相", biquintile: "倍五分相",
};
export const ASPECT_SHORT: Record<string, string> = {
  conjunction: "合", sextile: "六合", square: "刑", trine: "拱", opposition: "沖",
  semisextile: "半六合", semisquare: "半刑", sesquiquadrate: "補八分", quincunx: "梅花",
  quintile: "五分", biquintile: "倍五分",
};
export const ASPECT_GLYPHS: Record<string, string> = {
  conjunction: "☌", sextile: "⚹", square: "□", trine: "△", opposition: "☍",
  semisextile: "⚺", semisquare: "∠", sesquiquadrate: "⚼", quincunx: "⚻", quintile: "Q", biquintile: "bQ",
};
export const ASPECT_ANGLES: Record<string, number> = {
  conjunction: 0, sextile: 60, square: 90, trine: 120, opposition: 180, semisextile: 30, semisquare: 45,
  sesquiquadrate: 135, quincunx: 150, quintile: 72, biquintile: 144,
};
/** 相位性質：harmonious 和諧、tense 緊張、neutral 合相、minor 次要 */
export function aspectNature(kind: string): "harmonious" | "tense" | "neutral" | "minor" {
  if (kind === "conjunction") return "neutral";
  if (kind === "trine" || kind === "sextile") return "harmonious";
  if (kind === "square" || kind === "opposition") return "tense";
  return "minor";
}
export const MAJOR_ASPECTS = ["conjunction", "sextile", "square", "trine", "opposition"];

export const HOUSE_NAMES = ["第一宮", "第二宮", "第三宮", "第四宮", "第五宮", "第六宮", "第七宮", "第八宮", "第九宮", "第十宮", "第十一宮", "第十二宮"];
export const HOUSE_TOPICS = [
  "自我與外在形象", "金錢與價值", "溝通與學習", "家庭與根源", "創造與戀愛", "工作與健康",
  "伴侶與合作", "親密與共享資源", "信念與遠行", "事業與名聲", "朋友與社群", "潛意識與隱退",
];

export const HOUSE_SYSTEMS: [string, string][] = [
  ["P", "Placidus"], ["W", "整宮制"], ["E", "等宮制"], ["K", "Koch"], ["O", "Porphyry"],
  ["R", "Regiomontanus"], ["C", "Campanus"], ["B", "Alcabitius"],
];
export const AYANAMSAS: [number, string][] = [
  [1, "Lahiri"], [0, "Fagan/Bradley"], [3, "Raman"], [5, "Krishnamurti"], [27, "True Citra"],
];

export const PATTERN_NAMES: Record<string, string> = {
  grandTrine: "大三角", tSquare: "T 三角", grandCross: "大十字", yod: "上帝之指", kite: "風箏",
  mysticRectangle: "神秘矩形", stellium: "星群",
};
export const SHAPE_NAMES: Record<string, string> = {
  bundle: "集中型", bowl: "碗型", bucket: "提桶型", locomotive: "火車頭型", seesaw: "蹺蹺板型", splash: "散落型", splay: "扇展型",
};
export const DIGNITY_NAMES: Record<string, string> = {
  domicile: "入廟", exaltation: "擢升", detriment: "失勢", fall: "落陷",
};
export const SOLAR_PHASE_NAMES: Record<string, string> = { combust: "日燃", cazimi: "日心", underBeams: "日光下" };
export const MOON_PHASES = ["新月", "眉月", "上弦月", "盈凸月", "滿月", "虧凸月", "下弦月", "殘月"];
export const LUNATION_NAMES: Record<string, string> = { newMoon: "新月", firstQuarter: "上弦", fullMoon: "滿月", lastQuarter: "下弦" };
export const ECLIPSE_NAMES: Record<string, string> = { total: "全食", annular: "環食", hybrid: "全環食", partial: "偏食", penumbral: "半影食" };

export const TECHNIQUE_NAMES: Record<string, string> = { transit: "行運", progression: "次限推運", solarArc: "太陽弧" };

export function fmtDeg(lon: number, withSign = true): string {
  const s = Math.floor((((lon % 360) + 360) % 360) / 30);
  const d = (((lon % 360) + 360) % 360) - s * 30;
  let deg = Math.floor(d);
  let min = Math.round((d - deg) * 60);
  if (min === 60) { deg += 1; min = 0; }
  return `${deg}°${String(min).padStart(2, "0")}′${withSign ? " " + SIGN_NAMES[s] : ""}`;
}
export function signOf(lon: number) {
  return Math.floor((((lon % 360) + 360) % 360) / 30);
}
export function elementOf(sign: number) {
  return ["fire", "earth", "air", "water"][sign % 4];
}
export function modalityOf(sign: number) {
  return ["cardinal", "fixed", "mutable"][sign % 3];
}

export function fmtDate(iso: string, withTime = false): string {
  const d = new Date(iso);
  const p = (n: number) => String(n).padStart(2, "0");
  const base = `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
  return withTime ? `${base} ${p(d.getHours())}:${p(d.getMinutes())}` : base;
}
