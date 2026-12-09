// 組合所有百科詞條：技法詞條 + 由基礎語料產生的行星、星座、宮位、相位、格局、盤型詞條。
import { TECHNIQUES, type Entry } from "./corpus/encyclopedia";
import { PLANETS, SIGNS, HOUSES } from "./corpus/base";
import { PATTERN_TEXT, SHAPE_TEXT } from "./corpus/chartFeatures";
import { ASPECT_KIND_TEXT } from "./corpus/aspects";
import {
  BODY_NAMES, BODY_EN, SIGN_NAMES, SIGN_EN, HOUSE_NAMES, ASPECT_NAMES, ASPECT_ANGLES, PATTERN_NAMES, SHAPE_NAMES,
  ELEMENT_NAMES, MODALITY_NAMES, elementOf, modalityOf, glyph, SIGN_GLYPHS,
} from "./labels";

const rulerOf = ["火星", "金星", "水星", "月亮", "太陽", "水星", "金星", "冥王星（傳統：火星）", "木星", "土星", "天王星（傳統：土星）", "海王星（傳統：木星）"];

export function allEntries(): Entry[] {
  const out: Entry[] = [...TECHNIQUES];
  for (const [k, p] of Object.entries(PLANETS)) {
    out.push({
      id: `b-${k}`, category: "行星與點", title: BODY_NAMES[k], glyph: glyph(k), en: BODY_EN[k],
      summary: `代表${p.role}。`,
      body: [
        `關鍵字：${p.keywords.join("、")}。`,
        `發揮得好時，${p.light}；失衡時，${p.shadow}。`,
        `在關係中：${p.relational}。在行運中，它帶來${p.transit}。`,
        `給自己的提問：${p.question}`,
      ],
    });
  }
  SIGNS.forEach((s, i) => {
    out.push({
      id: `s-${i}`, category: "星座", title: SIGN_NAMES[i], glyph: SIGN_GLYPHS[i], en: SIGN_EN[i],
      summary: `${ELEMENT_NAMES[elementOf(i)]}象、${MODALITY_NAMES[modalityOf(i)]}星座，守護星為${rulerOf[i]}。「${s.motto}」`,
      body: [
        `行星落在${SIGN_NAMES[i]}時，會以${s.style}的方式表現。`,
        `關鍵字：${s.keywords.join("、")}。這個星座需要${s.need}。`,
        `天賦是${s.light}；需要留意的是${s.shadow}。`,
      ],
    });
  });
  HOUSES.forEach((h, i) => {
    out.push({
      id: `h-${i + 1}`, category: "宮位", title: HOUSE_NAMES[i], en: `${i + 1}${["st", "nd", "rd"][i] ?? "th"} House`,
      summary: h.domain + "。",
      body: [`關鍵字：${h.keywords.join("、")}。`, `這一宮被強調時，${h.emphasis}。`, `提問：${h.question}`],
    });
  });
  for (const [k, t] of Object.entries(ASPECT_KIND_TEXT)) {
    out.push({ id: `a-${k}`, category: "相位", title: `${ASPECT_NAMES[k]}（${ASPECT_ANGLES[k]}°）`, summary: t, body: [t] });
  }
  for (const [k, t] of Object.entries(PATTERN_TEXT)) {
    out.push({ id: `p-${k}`, category: "格局", title: PATTERN_NAMES[k], summary: t.one, body: [t.text, t.advice] });
  }
  for (const [k, t] of Object.entries(SHAPE_TEXT)) {
    out.push({ id: `sh-${k}`, category: "盤型", title: SHAPE_NAMES[k], summary: t.one, body: [t.text] });
  }
  return out;
}

export const CATEGORIES = ["基礎", "行星與點", "星座", "宮位", "相位", "格局", "盤型", "預測", "關係", "古典", "擇時", "進階"];
