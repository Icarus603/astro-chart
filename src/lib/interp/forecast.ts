// 預測事件的文字組裝：行運、推運、太陽弧、天象。

import type { AspectEvent, LifeEvent, SkyEvent } from "$lib/types";
import { TRANSIT_PLANET, NATAL_TARGET, NATURE_VERB, LANDMARKS, PROG_MOON_SIGN, PROG_MOON_HOUSE, PROG_LUNATION } from "$lib/corpus/forecast";
import { PLANETS, SIGNS } from "$lib/corpus/base";
import { bodyName, ASPECT_NAMES, SIGN_NAMES, aspectNature, TECHNIQUE_NAMES, LUNATION_NAMES, ECLIPSE_NAMES, fmtDate } from "$lib/labels";

const SIGN_KEYS = ["aries","taurus","gemini","cancer","leo","virgo","libra","scorpio","sagittarius","capricorn","aquarius","pisces"];

/** 行運事件的重要度：外行星、觸及發光體與軸點者較重要 */
export function eventWeight(e: AspectEvent): number {
  const mover = (<Record<string, number>>{ pluto: 10, neptune: 9, uranus: 9, saturn: 8, chiron: 6, node: 5, jupiter: 6, mars: 3, sun: 2, venus: 2, mercury: 2, moon: 1 })[e.mover] ?? 2;
  const target = (<Record<string, number>>{ sun: 3, moon: 3, asc: 3, mc: 3, venus: 2, mars: 2, mercury: 2, saturn: 1.8, jupiter: 1.5, node: 1.5, chiron: 1.2 })[e.target] ?? 1;
  const kind = (<Record<string, number>>{ conjunction: 1.3, opposition: 1.15, square: 1.15, trine: 1, sextile: 0.8 })[e.kind] ?? 0.6;
  const tech = e.technique === "transit" ? 1 : 1.3;
  return mover * target * kind * tech;
}

export function landmark(e: AspectEvent) {
  return e.technique === "transit" ? LANDMARKS[`${e.mover}-${e.kind}-${e.target}`] : undefined;
}

export function eventTitle(e: AspectEvent): string {
  const lm = landmark(e);
  const prefix = e.technique === "transit" ? "行運" : e.technique === "progression" ? "推運" : "太陽弧";
  return lm ? lm.title : `${prefix}${bodyName(e.mover)}${ASPECT_NAMES[e.kind]}本命${bodyName(e.target)}`;
}

export function eventText(e: AspectEvent): { one: string; text: string; advice: string } {
  const lm = landmark(e);
  const tp = TRANSIT_PLANET[e.mover];
  const target = NATAL_TARGET[e.target] ?? `你的${PLANETS[e.target]?.role ?? bodyName(e.target)}`;
  const verb = NATURE_VERB[e.kind] ?? "影響";
  const nat = aspectNature(e.kind);
  if (lm) return { one: lm.text.split("，")[0] + "。", text: lm.text, advice: tp?.advice ?? "" };
  if (e.technique === "transit" && tp) {
    const tone = nat === "harmonious" ? "這是相對順利的影響，機會需要你主動去抓。" : nat === "tense" ? "這股力量帶著壓力，也帶著改變的契機。" : "這是一個鮮明的啟動點。";
    return {
      one: `${bodyName(e.mover)}${verb}${target}。`,
      text: `行運${bodyName(e.mover)}${ASPECT_NAMES[e.kind]}你的本命${bodyName(e.target)}：${tp.flavor}，${verb}${target}。${tone}${tp.duration}。`,
      advice: tp.advice,
    };
  }
  const label = TECHNIQUE_NAMES[e.technique];
  const mp = PLANETS[e.mover];
  return {
    one: `${label}${bodyName(e.mover)}${verb}${target}。`,
    text: `${label}的${bodyName(e.mover)}（${mp?.role ?? ""}）與本命${bodyName(e.target)}形成${ASPECT_NAMES[e.kind]}。這類推運相位變化緩慢、影響深遠，象徵內在發展到了一個節點：${verb}${target}，通常前後一年都能感受到。`,
    advice: nat === "tense" ? "這是內在成熟的考驗，給自己時間調整。" : "順著這股內在的發展往前走。",
  };
}

export function lifeEventText(l: LifeEvent): string {
  if (l.kind === "ingress" && l.body === "moon") return PROG_MOON_SIGN[SIGN_KEYS.indexOf(l.value)] ?? "";
  if (l.kind === "houseIngress") return PROG_MOON_HOUSE[Number(l.value) - 1] ?? "";
  if (l.kind === "lunation") return PROG_LUNATION[l.value] ?? "";
  const signIdx = SIGN_KEYS.indexOf(l.value);
  if (l.kind === "ingress") {
    const p = PLANETS[l.body];
    return `推運${bodyName(l.body)}進入${SIGN_NAMES[signIdx]}：你的${p?.role ?? ""}逐漸染上${SIGN_NAMES[signIdx]}的色彩，開始以${SIGNS[signIdx].style}的方式表現。這是一個長達數十年的轉變。`;
  }
  if (l.kind === "station") {
    return `推運${bodyName(l.body)}${l.value === "retrograde" ? "轉為逆行" : "恢復順行"}：你的${PLANETS[l.body]?.role ?? ""}${l.value === "retrograde" ? "會轉向內在，進入長期的反思與重新整理" : "從長期的內省中走出，開始向外展現"}。`;
  }
  return "";
}

export function lifeEventTitle(l: LifeEvent): string {
  const signIdx = SIGN_KEYS.indexOf(l.value);
  if (l.kind === "ingress") return `推運${bodyName(l.body)}進入${SIGN_NAMES[signIdx]}`;
  if (l.kind === "houseIngress") return `推運月亮進入第 ${l.value} 宮`;
  if (l.kind === "lunation") return `推運${LUNATION_NAMES[l.value]}`;
  if (l.kind === "station") return `推運${bodyName(l.body)}${l.value === "retrograde" ? "逆行" : "順行"}`;
  return "";
}

export function skyEventTitle(e: SkyEvent): string {
  const si = SIGN_KEYS.indexOf(e.value);
  switch (e.kind) {
    case "ingress": return `${bodyName(e.body)}進入${SIGN_NAMES[si]}`;
    case "station": return `${bodyName(e.body)}${e.value === "retrograde" ? "開始逆行" : "恢復順行"}`;
    case "lunation": return `${LUNATION_NAMES[e.value]}${e.lon != null ? `（${SIGN_NAMES[Math.floor(e.lon / 30)]}）` : ""}`;
    case "eclipse": return `${e.body === "sun" ? "日" : "月"}${ECLIPSE_NAMES[e.value]}${e.lon != null ? `（${SIGN_NAMES[Math.floor(e.lon / 30)]}）` : ""}`;
    case "voidStart": return "月亮空亡開始";
    case "voidEnd": return "月亮空亡結束";
  }
}

export function skyEventText(e: SkyEvent): string {
  const si = e.kind === "ingress" ? SIGN_KEYS.indexOf(e.value) : e.lon != null ? Math.floor(e.lon / 30) : SIGN_KEYS.indexOf(e.value);
  switch (e.kind) {
    case "ingress": {
      const p = PLANETS[e.body];
      return `${bodyName(e.body)}進入${SIGN_NAMES[si]}，集體的${p?.role ?? ""}轉為${SIGNS[si]?.style ?? ""}的氛圍。`;
    }
    case "station":
      return e.value === "retrograde"
        ? `${bodyName(e.body)}停滯並轉為逆行：與${PLANETS[e.body]?.role ?? ""}有關的事，適合回顧、修正與重新評估，而非貿然開始。`
        : `${bodyName(e.body)}停滯後恢復順行：先前卡住或延宕的事開始往前推進。`;
    case "lunation":
      return e.value === "newMoon"
        ? `新月在${SIGN_NAMES[si]}，適合為「${SIGNS[si].keywords.slice(0, 2).join("、")}」相關的事許下新的意圖。`
        : e.value === "fullMoon"
          ? `滿月在${SIGN_NAMES[si]}，情緒與成果達到高點，適合收成、釋放與看清楚。`
          : `${LUNATION_NAMES[e.value]}，月亮循環的轉折點，適合調整步伐。`;
    case "eclipse":
      return e.body === "sun"
        ? `日食是加強版的新月，常帶來意料之外的開始，影響可延續數月。`
        : `月食是加強版的滿月，帶來情緒的高峰與某些事的終結。`;
    case "voidStart":
      return "月亮在離開星座前不再形成主要相位，傳統上不宜開始重要的新計畫，適合休息、處理例行事務。";
    case "voidEnd":
      return "月亮進入新星座，空亡結束。";
  }
}

export function fmtRange(e: AspectEvent): string {
  return `${fmtDate(e.start)} → ${fmtDate(e.end)}`;
}
