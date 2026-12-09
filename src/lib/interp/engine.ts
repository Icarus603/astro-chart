// 解讀引擎（偽 AI）：把盤面拆成「要素」，計算權重，合併主題，再用語料組裝成文字。
// 完全在本機運作，不呼叫任何模型。

import type { Aspect, Body, Chart } from "$lib/types";
import { PLANETS, SIGNS, HOUSES } from "$lib/corpus/base";
import { PLANET_SIGN } from "$lib/corpus/planetSign";
import { PLANET_HOUSE } from "$lib/corpus/planetHouse";
import { PAIRS, ASPECT_MODIFIERS, ASPECT_KIND_TEXT } from "$lib/corpus/aspects";
import {
  PATTERN_TEXT, SHAPE_TEXT, ELEMENT_TEXT, MODALITY_TEXT, DIGNITY_TEXT, RETRO_TEXT, SOLAR_PHASE_TEXT, OOB_TEXT,
  MOON_PHASE_TEXT, HEMISPHERE_TEXT, MOTIFS, RULER_IN_HOUSE,
} from "$lib/corpus/chartFeatures";
import {
  bodyName, SIGN_NAMES, HOUSE_NAMES, ASPECT_NAMES, PATTERN_NAMES, SHAPE_NAMES, ELEMENT_NAMES, MODALITY_NAMES,
  aspectNature, PLANETS10, DIGNITY_NAMES,
} from "$lib/labels";

export interface Text {
  one: string;
  text: string;
  deep?: string;
}

export interface Factor extends Text {
  id: string;
  kind: string;
  title: string;
  keys: string[];
  weight: number;
  topics: string[];
}

// ───────── 小工具 ─────────

/** 依字串產生穩定的雜湊，讓同一張盤每次產生的措辭一致 */
export function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}
export function pick<T>(arr: T[], seed: string): T {
  return arr[hash(seed) % arr.length];
}
const norm = (x: number) => ((x % 360) + 360) % 360;
const sep = (a: number, b: number) => { const d = Math.abs(norm(a - b)); return d > 180 ? 360 - d : d; };

const ORDER = [...PLANETS10, "chiron", "node", "snode", "lilith", "ceres", "pallas", "juno", "vesta", "asc", "mc", "dsc", "ic", "vertex", "fortune"];
function pairKey(a: string, b: string) {
  return ORDER.indexOf(a) <= ORDER.indexOf(b) ? `${a}-${b}` : `${b}-${a}`;
}

// ───────── 單一要素的文字 ─────────

export function planetSignText(key: string, sign: number): Text {
  const hand = PLANET_SIGN[key]?.[sign];
  const p = PLANETS[key];
  const s = SIGNS[sign];
  const deep = p && s
    ? `光明面：${p.light}，也帶著${s.light}。陰影面：${p.shadow}；${s.shadow}。給你的提問：${p.question}`
    : undefined;
  if (hand) return { one: hand[0], text: hand[1], deep };
  if (!p) return { one: "", text: "" };
  return {
    one: `你的${p.role}帶著${SIGN_NAMES[sign]}座「${s.motto}」的色彩。`,
    text: `${bodyName(key)}在${SIGN_NAMES[sign]}，代表你的${p.role}會以${s.style}的方式表現。${s.light}是這個位置的禮物，在這裡你需要${s.need}；需要留意的是${s.shadow}。`,
    deep,
  };
}

export function planetHouseText(key: string, house: number): Text {
  const h = HOUSES[house - 1];
  const p = PLANETS[key];
  const hand = PLANET_HOUSE[key]?.[house - 1];
  const deep = p && h ? `這個位置的提問：${h.question}　${p.question}` : undefined;
  if (hand) return { one: hand[0], text: hand[1], deep };
  if (!p || !h) return { one: "", text: "" };
  return {
    one: `你的${p.role}在「${h.domain}」中特別活躍。`,
    text: `${bodyName(key)}在${HOUSE_NAMES[house - 1]}，你的${p.role}會在${h.domain}這個生活領域展開。${p.light}的力量會在這裡被看見，而${p.shadow}也最常在這裡出現。`,
    deep,
  };
}

export function aspectText(a: Aspect, seed = ""): Text & { title: string } {
  const title = `${bodyName(a.a)}${ASPECT_NAMES[a.kind]}${bodyName(a.b)}`;
  const nat = aspectNature(a.kind);
  const pair = PAIRS[pairKey(a.a, a.b)];
  let body: string;
  let one: string;
  if (pair) {
    const idx = a.kind === "conjunction" ? 1 : nat === "harmonious" ? 2 : nat === "tense" ? 3 : 3;
    body = pair[idx];
    if (nat === "minor") body = `${ASPECT_KIND_TEXT[a.kind]}${pair[3]}`;
    one = `「${pair[0]}」${a.kind === "conjunction" ? "融為一體" : nat === "harmonious" ? "彼此支援" : "彼此拉扯"}。`;
  } else {
    const pa = PLANETS[a.a];
    const pb = PLANETS[a.b];
    const ra = pa?.role ?? bodyName(a.a);
    const rb = pb?.role ?? bodyName(a.b);
    const how = a.kind === "conjunction" ? "緊緊結合在一起" : nat === "harmonious" ? "互相支持、流動順暢" : nat === "tense" ? "互相拉扯、需要調和" : "以細微的方式互相影響";
    body = `你的${ra}和${rb}${how}。${ASPECT_KIND_TEXT[a.kind]}`;
    one = `${ra}與${rb}${a.kind === "conjunction" ? "合而為一" : nat === "harmonious" ? "互相支援" : "互相拉扯"}。`;
  }
  const mods: string[] = [];
  if (a.orb < 1) mods.push(pick(ASPECT_MODIFIERS.tight, seed + title));
  const deep = `${ASPECT_KIND_TEXT[a.kind]}${a.applying ? ASPECT_MODIFIERS.applying : ASPECT_MODIFIERS.separating}`;
  return { title, one, text: [body, ...mods].join(""), deep };
}

/** 一顆星的完整說明：星座、宮位、尊貴、逆行、日相、出界、主要相位 */
export function describeBody(chart: Chart, key: string): { title: string; parts: { label: string; text: Text }[] } {
  const b = chart.bodies.find((x) => x.key === key);
  if (!b) return { title: bodyName(key), parts: [] };
  const parts: { label: string; text: Text }[] = [];
  const signKey = key === "dsc" || key === "ic" ? null : key;
  if (signKey) parts.push({ label: `${bodyName(key)}在${SIGN_NAMES[b.sign]}`, text: planetSignText(key, b.sign) });
  else {
    const base = key === "dsc" ? "asc" : "mc";
    const opp = (b.sign + 6) % 12;
    void opp;
    parts.push({ label: `${bodyName(key)}在${SIGN_NAMES[b.sign]}`, text: {
      one: `${PLANETS[key].role}帶著${SIGN_NAMES[b.sign]}的特質。`,
      text: `${bodyName(key)}在${SIGN_NAMES[b.sign]}，描述${PLANETS[key].role}：你會被${SIGNS[b.sign].keywords.slice(0, 2).join("、")}的特質吸引，這也是${bodyName(base)}的對面，代表你需要從外在或他人身上學習的部分。`,
    } });
  }
  if ((chart.timeKnown || key === "sun") && b.kind !== "angle" && b.house) {
    parts.push({ label: `${bodyName(key)}在${HOUSE_NAMES[b.house - 1]}`, text: planetHouseText(key, b.house) });
  }
  if (b.dignity.essential) {
    parts.push({ label: DIGNITY_NAMES[b.dignity.essential], text: { one: DIGNITY_TEXT[b.dignity.essential], text: `${bodyName(key)}${DIGNITY_TEXT[b.dignity.essential]}` } });
  } else if (b.dignity.peregrine && PLANETS10.includes(key)) {
    parts.push({ label: "遊走", text: { one: DIGNITY_TEXT.peregrine, text: DIGNITY_TEXT.peregrine } });
  }
  if (b.retrograde && RETRO_TEXT[key]) parts.push({ label: "逆行", text: { one: RETRO_TEXT[key], text: RETRO_TEXT[key] } });
  if (b.solarPhase) parts.push({ label: { combust: "日燃", cazimi: "日心", underBeams: "日光下" }[b.solarPhase], text: { one: SOLAR_PHASE_TEXT[b.solarPhase], text: SOLAR_PHASE_TEXT[b.solarPhase] } });
  if (b.outOfBounds) parts.push({ label: "出界", text: { one: OOB_TEXT, text: OOB_TEXT } });
  const asps = chart.aspects.filter((a) => a.a === key || a.b === key).slice(0, 6);
  for (const a of asps) {
    const t = aspectText(a, key);
    parts.push({ label: t.title, text: t });
  }
  return { title: bodyName(key), parts };
}

// ───────── 權重 ─────────

const BASE_WEIGHT: Record<string, number> = {
  sun: 10, moon: 10, asc: 9, mc: 6, mercury: 6, venus: 6, mars: 6, jupiter: 5, saturn: 5,
  uranus: 3, neptune: 3, pluto: 3, chiron: 2.5, node: 2.5, lilith: 1.2, ceres: 1, pallas: 1, juno: 1.2, vesta: 1,
  fortune: 1, vertex: 1, snode: 1, dsc: 3, ic: 3,
};

export function bodyWeight(chart: Chart, b: Body): number {
  let w = BASE_WEIGHT[b.key] ?? 1;
  if (chart.rulership.chartRuler === b.key) w += 4;
  if (chart.timeKnown && b.kind !== "angle") {
    if ([1, 4, 7, 10].includes(b.house)) w *= 1.3;
    const angles = chart.bodies.filter((x) => x.kind === "angle");
    if (angles.some((a) => sep(a.lon, b.lon) < 5)) w *= 1.4;
  }
  if (b.dignity.essential === "domicile" || b.dignity.essential === "exaltation") w *= 1.15;
  if (b.dignity.essential === "detriment" || b.dignity.essential === "fall") w *= 1.08;
  if (b.stationary) w *= 1.2;
  if (chart.patterns.some((p) => p.members.includes(b.key))) w *= 1.15;
  return w;
}

const KIND_FACTOR: Record<string, number> = { conjunction: 1.2, opposition: 1.1, square: 1.1, trine: 1, sextile: 0.8 };

// ───────── 要素清單 ─────────

const HOUSE_TOPIC_EXTRA: Record<number, string[]> = { 5: ["love"], 7: ["love"], 8: ["love", "money"], 10: ["career"], 2: ["money"], 4: ["family"] };

export function factors(chart: Chart): Factor[] {
  const out: Factor[] = [];
  const W = new Map(chart.bodies.map((b) => [b.key, bodyWeight(chart, b)]));
  const visibleBodies = chart.bodies.filter((b) => !["dsc", "ic", "snode", "vertex"].includes(b.key));

  for (const b of visibleBodies) {
    if (b.key === "asc" || b.key === "mc") {
      const t = planetSignText(b.key, b.sign);
      out.push({ id: `sign:${b.key}`, kind: "angleSign", title: `${bodyName(b.key)}${SIGN_NAMES[b.sign]}`, keys: [b.key], weight: W.get(b.key)!, topics: PLANETS[b.key].topics, ...t });
      continue;
    }
    const p = PLANETS[b.key];
    if (!p) continue;
    const ts = planetSignText(b.key, b.sign);
    out.push({ id: `sign:${b.key}`, kind: "planetSign", title: `${bodyName(b.key)}在${SIGN_NAMES[b.sign]}`, keys: [b.key], weight: W.get(b.key)!, topics: p.topics, ...ts });
    if (chart.timeKnown) {
      const th = planetHouseText(b.key, b.house);
      const ht = [...new Set([...HOUSES[b.house - 1].topics, ...(HOUSE_TOPIC_EXTRA[b.house] ?? []), ...p.topics.slice(0, 1)])];
      out.push({ id: `house:${b.key}`, kind: "planetHouse", title: `${bodyName(b.key)}在${HOUSE_NAMES[b.house - 1]}`, keys: [b.key], weight: W.get(b.key)! * 0.9, topics: ht, ...th });
    }
    if (b.retrograde && RETRO_TEXT[b.key]) {
      out.push({ id: `retro:${b.key}`, kind: "retro", title: `${bodyName(b.key)}逆行`, keys: [b.key], weight: W.get(b.key)! * 0.35, topics: p.topics, one: RETRO_TEXT[b.key], text: RETRO_TEXT[b.key] });
    }
    if (b.dignity.essential && PLANETS10.includes(b.key)) {
      const t = DIGNITY_TEXT[b.dignity.essential];
      out.push({ id: `dignity:${b.key}`, kind: "dignity", title: `${bodyName(b.key)}${DIGNITY_NAMES[b.dignity.essential]}`, keys: [b.key], weight: W.get(b.key)! * 0.4, topics: p.topics, one: `${bodyName(b.key)}${t}`, text: `${bodyName(b.key)}${t}` });
    }
    if (b.solarPhase === "cazimi" || b.solarPhase === "combust") {
      out.push({ id: `solar:${b.key}`, kind: "solarPhase", title: `${bodyName(b.key)}${b.solarPhase === "cazimi" ? "日心" : "日燃"}`, keys: [b.key, "sun"], weight: W.get(b.key)! * 0.3, topics: p.topics, one: SOLAR_PHASE_TEXT[b.solarPhase], text: `${bodyName(b.key)}：${SOLAR_PHASE_TEXT[b.solarPhase]}` });
    }
    if (b.outOfBounds) {
      out.push({ id: `oob:${b.key}`, kind: "oob", title: `${bodyName(b.key)}出界`, keys: [b.key], weight: W.get(b.key)! * 0.35, topics: p.topics, one: OOB_TEXT, text: `${bodyName(b.key)}：${OOB_TEXT}` });
    }
  }

  for (const a of chart.aspects) {
    if (["dsc", "ic", "snode", "vertex", "fortune"].includes(a.a) || ["dsc", "ic", "snode", "vertex", "fortune"].includes(a.b)) continue;
    const wa = W.get(a.a) ?? 1;
    const wb = W.get(a.b) ?? 1;
    const kf = KIND_FACTOR[a.kind] ?? 0.5;
    const weight = ((wa + wb) / 2) * (0.5 + a.exactness) * kf;
    const t = aspectText(a, String(chart.jdUt));
    const topics = [...new Set([...(PLANETS[a.a]?.topics ?? []), ...(PLANETS[a.b]?.topics ?? [])])];
    out.push({ id: `aspect:${a.a}:${a.b}`, kind: "aspect", title: t.title, keys: [a.a, a.b], weight, topics, one: t.one, text: t.text, deep: t.deep });
  }

  for (const p of chart.patterns) {
    const pt = PATTERN_TEXT[p.kind];
    const members = p.members.map(bodyName).join("、");
    const where = p.kind === "stellium" ? (p.sign != null ? `在${SIGN_NAMES[p.sign]}` : `在${HOUSE_NAMES[(p.house ?? 1) - 1]}`) : "";
    const apex = p.apex ? `，頂點是${bodyName(p.apex)}` : "";
    const el = p.element ? `（${ELEMENT_NAMES[p.element]}象）` : "";
    const w = p.members.reduce((s, k) => s + (W.get(k) ?? 1), 0) * 0.45;
    const topics = [...new Set(p.members.flatMap((k) => PLANETS[k]?.topics ?? []))];
    if (p.kind === "stellium" && p.house) topics.push(...HOUSES[p.house - 1].topics);
    out.push({
      id: `pattern:${p.kind}:${p.members.join(",")}`, kind: "pattern", title: `${PATTERN_NAMES[p.kind]}${el}${where}`, keys: p.members,
      weight: w, topics: [...new Set(topics)], one: pt.one,
      text: `${pt.text}在你的盤中，由${members}組成${apex}${where ? "，集中" + where : ""}。`, deep: pt.advice,
    });
  }

  const shape = SHAPE_TEXT[chart.shape];
  if (shape) out.push({ id: "shape", kind: "shape", title: `盤型：${SHAPE_NAMES[chart.shape]}`, keys: [], weight: 4, topics: ["self"], one: shape.one, text: shape.text });

  // 元素與模式的偏重
  const els = chart.stats.elements;
  const total = Object.values(els).reduce((a, b) => a + b, 0) || 1;
  for (const [e, v] of Object.entries(els)) {
    const ratio = v / total;
    if (ratio >= 0.38) out.push({ id: `element:${e}:strong`, kind: "element", title: `${ELEMENT_NAMES[e]}元素強`, keys: chart.stats.elementCounts[e], weight: 5 + ratio * 6, topics: ["self"], one: ELEMENT_TEXT[e].strong.split("，")[0] + "。", text: ELEMENT_TEXT[e].strong });
    if (ratio <= 0.08) out.push({ id: `element:${e}:weak`, kind: "element", title: `${ELEMENT_NAMES[e]}元素缺乏`, keys: [], weight: 5, topics: ["self", "lesson"], one: ELEMENT_TEXT[e].weak.split("，")[0] + "。", text: ELEMENT_TEXT[e].weak });
  }
  const mods = chart.stats.modalities;
  const mt = Object.values(mods).reduce((a, b) => a + b, 0) || 1;
  for (const [m, v] of Object.entries(mods)) {
    const ratio = v / mt;
    if (ratio >= 0.5) out.push({ id: `modality:${m}:strong`, kind: "modality", title: `${MODALITY_NAMES[m]}模式強`, keys: chart.stats.modalityCounts[m], weight: 4, topics: ["self"], one: MODALITY_TEXT[m].strong.split("，")[0] + "。", text: MODALITY_TEXT[m].strong });
    if (ratio <= 0.08) out.push({ id: `modality:${m}:weak`, kind: "modality", title: `${MODALITY_NAMES[m]}模式缺乏`, keys: [], weight: 3, topics: ["self"], one: MODALITY_TEXT[m].weak, text: MODALITY_TEXT[m].weak });
  }

  // 半球
  if (chart.timeKnown) {
    const [e, w, n, s] = chart.stats.hemispheres;
    if (e >= 7) out.push({ id: "hemi:east", kind: "hemisphere", title: "東半球強", keys: [], weight: 3, topics: ["self"], one: HEMISPHERE_TEXT.east, text: HEMISPHERE_TEXT.east });
    if (w >= 7) out.push({ id: "hemi:west", kind: "hemisphere", title: "西半球強", keys: [], weight: 3, topics: ["love", "self"], one: HEMISPHERE_TEXT.west, text: HEMISPHERE_TEXT.west });
    if (n >= 7) out.push({ id: "hemi:north", kind: "hemisphere", title: "下半球強", keys: [], weight: 3, topics: ["family", "self"], one: HEMISPHERE_TEXT.north, text: HEMISPHERE_TEXT.north });
    if (s >= 7) out.push({ id: "hemi:south", kind: "hemisphere", title: "上半球強", keys: [], weight: 3, topics: ["career", "self"], one: HEMISPHERE_TEXT.south, text: HEMISPHERE_TEXT.south });
  }

  // 月相
  const mp = MOON_PHASE_TEXT[chart.moonPhase.phase];
  out.push({ id: "moonPhase", kind: "moonPhase", title: mp[0], keys: ["sun", "moon"], weight: 3.5, topics: ["self", "emotion"], one: mp[1].split("，")[0] + "。", text: mp[1] });

  // 宮主星
  if (chart.timeKnown) {
    for (const h of chart.houses) {
      const ruler = h.ruler;
      if (!h.rulerHouse) continue;
      const topics = [...HOUSES[h.house - 1].topics, ...(HOUSE_TOPIC_EXTRA[h.house] ?? [])];
      const isChart = h.house === 1;
      const same = h.rulerHouse === h.house;
      const text = isChart
        ? `你的命主星是${bodyName(ruler)}（上升${SIGN_NAMES[h.sign]}的守護星），它落在${HOUSE_NAMES[h.rulerHouse - 1]}、${SIGN_NAMES[h.rulerSign]}。這說明你的人生能量最常流向「${HOUSES[h.rulerHouse - 1].domain}」：${RULER_IN_HOUSE[h.rulerHouse - 1]}。`
        : same
          ? `${HOUSE_NAMES[h.house - 1]}的守護星${bodyName(ruler)}就在自己的宮位裡，讓「${HOUSES[h.house - 1].domain}」成為你能自主掌握、特別強烈的領域。`
          : `${HOUSE_NAMES[h.house - 1]}（${HOUSES[h.house - 1].domain}）的守護星${bodyName(ruler)}落在${HOUSE_NAMES[h.rulerHouse - 1]}，代表這個領域的事${RULER_IN_HOUSE[h.rulerHouse - 1]}。`;
      out.push({
        id: `ruler:${h.house}`, kind: isChart ? "chartRuler" : "ruler", title: isChart ? `命主星：${bodyName(ruler)}` : `${HOUSE_NAMES[h.house - 1]}主落${HOUSE_NAMES[h.rulerHouse - 1]}`,
        keys: [ruler], weight: isChart ? 9 : 2 + (W.get(ruler) ?? 1) * 0.15, topics: isChart ? ["self"] : topics, one: text.split("。")[0] + "。", text,
      });
    }
    for (const [a, b] of chart.rulership.mutualReceptions) {
      const t = `${bodyName(a)}與${bodyName(b)}互溶（彼此落在對方守護的星座），兩者像交換了房間的好友，能互相支援，讓這兩股力量比表面上更協調。`;
      out.push({ id: `reception:${a}:${b}`, kind: "reception", title: `${bodyName(a)}與${bodyName(b)}互溶`, keys: [a, b], weight: 3, topics: [...new Set([...PLANETS[a].topics, ...PLANETS[b].topics])], one: t.split("，")[0] + "。", text: t });
    }
  }
  if (chart.rulership.finalDispositors.length === 1) {
    const f = chart.rulership.finalDispositors[0];
    const t = `${bodyName(f)}是你盤中的最終定位星：所有行星的守護鏈最後都回到它，它像整張盤的總指揮，${PLANETS[f].role}是你人生的底色。`;
    out.push({ id: `final:${f}`, kind: "finalDispositor", title: `最終定位星：${bodyName(f)}`, keys: [f], weight: 5, topics: ["self"], one: t.split("：")[0] + "。", text: t });
  }

  // 張力與流動
  const major = chart.aspects.filter((a) => ["square", "opposition", "trine", "sextile"].includes(a.kind) && PLANETS10.includes(a.a) && PLANETS10.includes(a.b));
  const tense = major.filter((a) => a.kind === "square" || a.kind === "opposition").length;
  const soft = major.length - tense;
  void soft;

  return out.sort((x, y) => y.weight - x.weight);
}

// ───────── 主題偵測 ─────────

export interface DetectedMotif {
  id: string;
  title: string;
  text: string;
  advice: string;
  score: number;
  evidence: string[];
  topics: string[];
}

export function detectMotifs(chart: Chart): DetectedMotif[] {
  const out: DetectedMotif[] = [];
  const planets = chart.bodies.filter((b) => PLANETS10.includes(b.key) || b.key === "chiron");
  const keyBodies = new Set(["sun", "moon", "asc", "mc", chart.rulership.chartRuler]);
  for (const [id, m] of Object.entries(MOTIFS)) {
    if (id === "tension" || id === "flow") continue;
    let score = 0;
    const ev: string[] = [];
    for (const pk of m.planets) {
      const b = chart.bodies.find((x) => x.key === pk);
      if (!b) continue;
      const w = bodyWeight(chart, b);
      if (chart.timeKnown && [1, 4, 7, 10].includes(b.house)) { score += 2; ev.push(`${bodyName(pk)}在角宮`); }
      if (chart.timeKnown && chart.bodies.some((a) => a.kind === "angle" && sep(a.lon, b.lon) < 6)) { score += 2.5; ev.push(`${bodyName(pk)}靠近軸點`); }
      if (b.dignity.essential === "domicile" || b.dignity.essential === "exaltation") { score += 1; ev.push(`${bodyName(pk)}${DIGNITY_NAMES[b.dignity.essential]}`); }
      if (chart.rulership.chartRuler === pk) { score += 2; ev.push(`${bodyName(pk)}是命主星`); }
      const toLights = chart.aspects.filter((a) => (a.a === pk || a.b === pk) && ["sun", "moon", "asc", "mc"].includes(a.a === pk ? a.b : a.a) && a.exactness > 0.4);
      for (const a of toLights) { score += 1.2; ev.push(`${bodyName(a.a)}${ASPECT_NAMES[a.kind]}${bodyName(a.b)}`); }
      if (chart.rulership.finalDispositors.length === 1 && chart.rulership.finalDispositors[0] === pk) { score += 1.5; ev.push(`${bodyName(pk)}是最終定位星`); }
      void w;
    }
    for (const s of m.signs) {
      const inSign = planets.filter((b) => b.sign === s);
      for (const b of inSign) if (keyBodies.has(b.key)) { score += 1.5; ev.push(`${bodyName(b.key)}在${SIGN_NAMES[s]}`); }
      if (inSign.length >= 3) { score += 2; ev.push(`${SIGN_NAMES[s]}有 ${inSign.length} 顆星`); }
      const asc = chart.bodies.find((b) => b.key === "asc");
      if (asc && asc.sign === s) { score += 1.5; ev.push(`上升${SIGN_NAMES[s]}`); }
    }
    if (chart.timeKnown) {
      for (const h of m.houses) {
        const inHouse = planets.filter((b) => b.house === h && PLANETS10.includes(b.key));
        if (inHouse.length >= 2) { score += inHouse.length * 0.9; ev.push(`${HOUSE_NAMES[h - 1]}有 ${inHouse.length} 顆星`); }
        for (const b of inHouse) if (b.key === "sun" || b.key === "moon") { score += 1; ev.push(`${bodyName(b.key)}在${HOUSE_NAMES[h - 1]}`); }
      }
    }
    if (score >= 4) out.push({ id, title: m.title, text: m.text, advice: m.advice, score, evidence: [...new Set(ev)], topics: m.topics });
  }
  const major = chart.aspects.filter((a) => ["square", "opposition", "trine", "sextile"].includes(a.kind) && PLANETS10.includes(a.a) && PLANETS10.includes(a.b));
  const tense = major.filter((a) => a.kind === "square" || a.kind === "opposition");
  const soft = major.filter((a) => a.kind === "trine" || a.kind === "sextile");
  const hard = chart.patterns.filter((p) => ["tSquare", "grandCross"].includes(p.kind)).length;
  if (tense.length >= soft.length + 3 || hard) {
    out.push({ id: "tension", title: MOTIFS.tension.title, text: MOTIFS.tension.text, advice: MOTIFS.tension.advice, score: 4 + tense.length * 0.4 + hard * 2, evidence: [`緊張相位 ${tense.length} 個、和諧相位 ${soft.length} 個`, ...(hard ? ["盤中有 T 三角或大十字"] : [])], topics: MOTIFS.tension.topics });
  } else if (soft.length >= tense.length + 4) {
    out.push({ id: "flow", title: MOTIFS.flow.title, text: MOTIFS.flow.text, advice: MOTIFS.flow.advice, score: 4 + soft.length * 0.3, evidence: [`和諧相位 ${soft.length} 個、緊張相位 ${tense.length} 個`], topics: MOTIFS.flow.topics });
  }
  return out.sort((a, b) => b.score - a.score);
}

// ───────── 速寫 ─────────

export function signature(chart: Chart, name = "你"): string {
  const s = (k: string) => chart.bodies.find((b) => b.key === k);
  const sun = s("sun")!;
  const moon = s("moon")!;
  const asc = s("asc");
  const lead = `${name === "你" ? "你" : name}是太陽${SIGN_NAMES[sun.sign]}、月亮${SIGN_NAMES[moon.sign]}${asc ? `、上升${SIGN_NAMES[asc.sign]}` : ""}。`;
  const core = `核心帶著${SIGN_NAMES[sun.sign]}「${SIGNS[sun.sign].motto}」的意志，內心需要${SIGNS[moon.sign].need}`;
  const face = asc ? `，面對世界時則是${SIGNS[asc.sign].style}。` : "。";
  return lead + core + face;
}

export { pairKey };
