// 主題報告：依主題挑選權重最高、尚未用過的要素，用連接語串成文章。

import type { Chart } from "$lib/types";
import { factors, detectMotifs, signature, pick, type Factor, type DetectedMotif } from "./engine";
import { TOPIC_NAMES, PLANETS } from "$lib/corpus/base";
import { bodyName } from "$lib/labels";

export interface Section {
  id: string;
  title: string;
  lead: string;
  paragraphs: { text: string; factor?: Factor }[];
  advice?: string;
  evidence: string[];
}

export interface Report {
  signature: string;
  motifs: DetectedMotif[];
  sections: Section[];
}

const CONNECTORS = ["此外，", "同時，", "另一方面，", "值得一提的是，", "再看得深一點，", "與此呼應的是，", "你也會發現，"];

const SECTION_DEFS: { id: string; topic: string; lead: string; prefer: string[]; count: number }[] = [
  { id: "self", topic: "self", lead: "先從你是誰開始。", prefer: ["sign:sun", "sign:asc", "ruler:1", "house:sun", "shape"], count: 5 },
  { id: "emotion", topic: "emotion", lead: "接著看看你的內在與情緒。", prefer: ["sign:moon", "house:moon", "moonPhase"], count: 4 },
  { id: "love", topic: "love", lead: "在愛與關係裡，你是這樣的人。", prefer: ["sign:venus", "house:venus", "sign:mars", "ruler:7", "ruler:5"], count: 5 },
  { id: "career", topic: "career", lead: "關於志向與事業。", prefer: ["sign:mc", "ruler:10", "house:saturn", "house:sun", "ruler:6"], count: 5 },
  { id: "money", topic: "money", lead: "金錢與價值觀。", prefer: ["ruler:2", "house:venus", "house:jupiter", "ruler:8"], count: 4 },
  { id: "family", topic: "family", lead: "家庭與根源。", prefer: ["ruler:4", "house:moon"], count: 3 },
  { id: "communication", topic: "communication", lead: "你如何思考與表達。", prefer: ["sign:mercury", "house:mercury", "ruler:3"], count: 4 },
  { id: "study", topic: "study", lead: "學習、信念與遠方。", prefer: ["sign:jupiter", "house:jupiter", "ruler:9"], count: 3 },
  { id: "lesson", topic: "lesson", lead: "人生課題與成長方向。", prefer: ["sign:node", "house:node", "sign:saturn", "house:chiron", "sign:chiron"], count: 5 },
  { id: "spirit", topic: "spirit", lead: "最後，看看你的內在世界與靈性。", prefer: ["house:neptune", "ruler:12", "sign:neptune"], count: 3 },
];

function sectionFor(def: (typeof SECTION_DEFS)[number], all: Factor[], used: Set<string>, chart: Chart, seed: string): Section {
  const pool = all.filter((f) => f.topics.includes(def.topic) || def.prefer.includes(f.id));
  const preferred = def.prefer.map((id) => pool.find((f) => f.id === id)).filter((f): f is Factor => !!f && !used.has(f.id));
  const rest = pool.filter((f) => !used.has(f.id) && !preferred.includes(f)).sort((a, b) => b.weight - a.weight);
  // 兩顆重點偏好要素 + 依權重補滿
  const chosen = [...preferred.slice(0, 2), ...rest, ...preferred.slice(2)].slice(0, def.count);
  chosen.sort((a, b) => b.weight - a.weight);
  const paragraphs = chosen.map((f, i) => {
    used.add(f.id);
    let t = f.text;
    if (i > 0 && !/^(你|這|在)/.test(t)) t = pick(CONNECTORS, seed + f.id) + t;
    return { text: t, factor: f };
  });
  const top = chosen[0];
  const p = top?.keys[0] ? PLANETS[top.keys[0]] : null;
  return {
    id: def.id,
    title: TOPIC_NAMES[def.topic],
    lead: def.lead,
    paragraphs,
    advice: top?.deep && top.kind !== "aspect" ? top.deep : p ? `給你的提問：${p.question}` : undefined,
    evidence: chosen.map((f) => f.title),
  };
}

export function buildReport(chart: Chart, name = "你"): Report {
  const all = factors(chart);
  const motifs = detectMotifs(chart).slice(0, 4);
  const used = new Set<string>();
  const seed = String(chart.jdUt);
  const sections = SECTION_DEFS.filter((d) => chart.timeKnown || !["family"].includes(d.id)).map((d) => sectionFor(d, all, used, chart, seed));
  // 綜合：權重最高但還沒被提到的要素
  const left = all.filter((f) => !used.has(f.id) && f.weight > 4).slice(0, 4);
  if (left.length) {
    sections.push({
      id: "more", title: "其他值得注意的地方", lead: "這幾個特徵也在你的盤中相當顯眼。",
      paragraphs: left.map((f) => ({ text: f.text, factor: f })), evidence: left.map((f) => f.title),
    });
  }
  return { signature: signature(chart, name), motifs, sections: sections.filter((s) => s.paragraphs.length) };
}

/** 給盤面卡片用的重點摘要：前 N 個最重要的要素一句話 */
export function highlights(chart: Chart, n = 8): Factor[] {
  const seen = new Set<string>();
  return factors(chart).filter((f) => {
    const k = f.keys.join(",") + f.kind;
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  }).slice(0, n);
}

export function reportToMarkdown(r: Report, name: string): string {
  const lines = [`# ${name}的星盤解讀`, "", r.signature, ""];
  if (r.motifs.length) {
    lines.push("## 盤面主題", "");
    for (const m of r.motifs) lines.push(`### ${m.title}`, "", m.text, "", `> ${m.advice}`, "", `依據：${m.evidence.join("、")}`, "");
  }
  for (const s of r.sections) {
    lines.push(`## ${s.title}`, "", s.lead, "");
    for (const p of s.paragraphs) lines.push(p.text, "");
    if (s.advice) lines.push(`> ${s.advice}`, "");
  }
  lines.push("---", "由「星盤」App 依規則與預寫文本生成，僅供自我探索參考。");
  return lines.join("\n");
}

export { bodyName };
