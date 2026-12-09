// 關係解讀：比較盤相位與宮位疊入的文字、關係指標。
import type { Aspect, Chart, Synastry } from "$lib/types";
import { SYN_PAIRS, SYN_OVERLAY_HOUSE } from "$lib/corpus/relations";
import { PAIRS } from "$lib/corpus/aspects";
import { PLANETS, HOUSES } from "$lib/corpus/base";
import { bodyName, ASPECT_NAMES, aspectNature, SIGN_NAMES, HOUSE_NAMES } from "$lib/labels";
import { pairKey, factors } from "./engine";

const W: Record<string, number> = { sun: 5, moon: 5, venus: 4.5, mars: 4, asc: 4, mercury: 3, jupiter: 2.5, saturn: 3, mc: 2, node: 2, uranus: 1.5, neptune: 1.5, pluto: 1.8, chiron: 1.2 };

export function synWeight(a: Aspect) {
  const k = { conjunction: 1.3, opposition: 1.1, square: 1.1, trine: 1, sextile: 0.8 }[a.kind as "trine"] ?? 0.5;
  return ((W[a.a] ?? 1) + (W[a.b] ?? 1)) * k * (0.5 + a.exactness);
}

export function synAspectText(a: Aspect, nameA: string, nameB: string): { title: string; text: string } {
  const title = `${nameA}的${bodyName(a.a)} ${ASPECT_NAMES[a.kind]} ${nameB}的${bodyName(a.b)}`;
  const nat = aspectNature(a.kind);
  const soft = nat === "harmonious" || a.kind === "conjunction";
  const key = pairKey(a.a, a.b);
  const sp = SYN_PAIRS[key] ?? SYN_PAIRS[`${a.b}-${a.a}`];
  if (sp) return { title, text: `「${sp[0]}」：${soft ? sp[1] : sp[2]}` };
  const pr = PAIRS[key];
  const ra = PLANETS[a.a]?.relational ?? bodyName(a.a);
  const rb = PLANETS[a.b]?.relational ?? bodyName(a.b);
  if (pr) {
    return { title, text: `這組相位和「${pr[0]}」有關。${nameA}的${bodyName(a.a)}：${ra}；${nameB}的${bodyName(a.b)}：${rb}。${soft ? "兩者互相成全，是關係中自然順暢的地方。" : "兩者彼此拉扯，是需要多花心思理解的地方，也是關係成長的動力。"}` };
  }
  return { title, text: `${nameA}的${bodyName(a.a)}與${nameB}的${bodyName(a.b)}${soft ? "相互呼應" : "互相牽動"}：${ra}。` };
}

export function overlayText(owner: string, body: string, house: number, other: string) {
  return `${owner}的${bodyName(body)}${SYN_OVERLAY_HOUSE[house - 1].replace("對方", other)}`;
}

export interface RelationScores {
  attraction: number;
  harmony: number;
  friction: number;
  depth: number;
  communication: number;
}

/** 關係指標（0–100），依相位類型與參與的行星加權。只是參考，不是配對分數。 */
export function scores(s: Synastry): RelationScores {
  let attraction = 0, harmony = 0, friction = 0, depth = 0, communication = 0;
  for (const a of s.aspects) {
    const w = synWeight(a);
    const nat = aspectNature(a.kind);
    const keys = [a.a, a.b];
    const has = (...k: string[]) => k.some((x) => keys.includes(x));
    if (has("venus", "mars") && (keys.includes("venus") || keys.includes("mars"))) attraction += w * (keys.includes("venus") && keys.includes("mars") ? 2 : 1);
    if (nat === "harmonious" || (a.kind === "conjunction" && !has("saturn", "pluto", "mars"))) harmony += w;
    if (nat === "tense" || (a.kind === "conjunction" && has("saturn", "mars", "pluto", "uranus"))) friction += w;
    if (has("pluto", "saturn", "node", "moon")) depth += w * 0.7;
    if (has("mercury")) communication += w * (nat === "tense" ? 0.6 : 1.2);
  }
  const f = (v: number, k: number) => Math.round(100 * (1 - Math.exp(-v / k)));
  return { attraction: f(attraction, 30), harmony: f(harmony, 60), friction: f(friction, 50), depth: f(depth, 40), communication: f(communication, 20) };
}

export function compositeHighlights(c: Chart) {
  return factors(c)
    .filter((f) => ["planetSign", "planetHouse", "angleSign", "pattern", "aspect"].includes(f.kind))
    .slice(0, 8)
    .map((f) => ({ title: f.title, text: f.text.replace(/你們/g, "你們").replace(/你的/g, "這段關係的").replace(/你/g, "這段關係") }));
}

export function relationBrief(nameA: string, nameB: string, s: Synastry, comp: Chart): string {
  const lines = [`【${nameA} 與 ${nameB} 的比較盤相位】`];
  for (const a of s.aspects.slice(0, 25)) lines.push(`- ${nameA}的${bodyName(a.a)} ${ASPECT_NAMES[a.kind]} ${nameB}的${bodyName(a.b)}（容許度 ${a.orb.toFixed(1)}°）`);
  if (s.overlays.length) {
    lines.push("【宮位疊入】");
    for (const o of s.overlays) lines.push(`- ${o.owner === "a" ? nameA : nameB}的${bodyName(o.body)}落入${o.owner === "a" ? nameB : nameA}的第 ${o.house} 宮（${HOUSES[o.house - 1].domain}）`);
  }
  lines.push("【組合中點盤】");
  for (const b of comp.bodies.filter((x) => x.kind === "planet")) lines.push(`- ${bodyName(b.key)}：${SIGN_NAMES[b.sign]}${comp.timeKnown ? `，${HOUSE_NAMES[b.house - 1]}` : ""}`);
  return lines.join("\n");
}
