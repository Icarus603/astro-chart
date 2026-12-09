// 問答引擎（偽 AI）：把問題對應到意圖，再依盤面挑出最相關的要素組成回答。
// 完全依規則運作，回答附上依據，可在盤上點回去。

import type { AspectEvent, Chart } from "$lib/types";
import { factors, detectMotifs, pick, type Factor } from "./engine";
import { eventTitle, eventText, eventWeight } from "./forecast";
import { PLANETS, HOUSES } from "$lib/corpus/base";
import { bodyName, SIGN_NAMES, HOUSE_NAMES } from "$lib/labels";

export interface Intent {
  id: string;
  group: string;
  questions: string[];
  keywords: string[];
  topic: string;
  prefer: string[];
  /** 回答開頭的語氣 */
  opener: string;
  forecast?: boolean;
}

export const INTENTS: Intent[] = [
  { id: "personality", group: "性格", topic: "self", opener: "說到你是怎樣的人",
    questions: ["我是一個怎樣的人？", "我的性格特點是什麼？", "別人眼中的我是什麼樣子？", "我的優點和缺點是什麼？"],
    keywords: ["性格", "個性", "我是誰", "怎樣的人", "特點", "優點", "缺點", "本性", "人格"], prefer: ["sign:sun", "sign:asc", "sign:moon", "ruler:1", "shape"] },
  { id: "first-impression", group: "性格", topic: "self", opener: "關於你給人的第一印象",
    questions: ["我給人的第一印象是什麼？", "別人第一次見到我會覺得怎樣？", "我的外在形象如何？"],
    keywords: ["第一印象", "外表", "形象", "外在", "氣質", "長相"], prefer: ["sign:asc", "ruler:1", "house:sun"] },
  { id: "strengths", group: "性格", topic: "growth", opener: "你的天賦",
    questions: ["我的天賦是什麼？", "我天生擅長什麼？", "我有什麼特別的才能？"],
    keywords: ["天賦", "才能", "擅長", "長處", "才華", "潛能", "優勢"], prefer: ["pattern:grandTrine", "sign:sun", "sign:mercury", "sign:jupiter"] },
  { id: "weakness", group: "性格", topic: "lesson", opener: "說到需要留意的地方",
    questions: ["我的盲點是什麼？", "我容易在哪裡卡住？", "我需要改進什麼？"],
    keywords: ["盲點", "卡住", "改進", "弱點", "陰影", "毛病", "壞習慣"], prefer: ["sign:saturn", "house:saturn", "sign:chiron", "pattern:tSquare"] },
  { id: "emotion", group: "情緒", topic: "emotion", opener: "你的情緒世界",
    questions: ["我的情緒模式是怎樣的？", "我需要什麼才會有安全感？", "我怎麼照顧自己的情緒？", "我為什麼容易焦慮？"],
    keywords: ["情緒", "安全感", "焦慮", "心情", "壓力", "內心", "感受", "情感需求", "不安"], prefer: ["sign:moon", "house:moon", "moonPhase"] },
  { id: "stress", group: "情緒", topic: "emotion", opener: "面對壓力的時候",
    questions: ["我壓力大時會怎樣？", "我該如何紓壓？", "什麼最容易讓我崩潰？"],
    keywords: ["紓壓", "崩潰", "壓力大", "放鬆", "疲憊", "累"], prefer: ["sign:moon", "sign:mars", "house:saturn"] },
  { id: "love-style", group: "愛情", topic: "love", opener: "說到你在愛裡的樣子",
    questions: ["我在愛情裡是什麼樣子？", "我的戀愛模式是什麼？", "我怎麼表達愛？", "我談戀愛的優缺點？"],
    keywords: ["戀愛", "愛情", "感情", "喜歡", "表達愛", "談戀愛", "戀人"], prefer: ["sign:venus", "house:venus", "sign:mars", "sign:moon"] },
  { id: "partner", group: "愛情", topic: "love", opener: "關於你會被怎樣的人吸引",
    questions: ["我適合什麼樣的伴侶？", "我會被什麼樣的人吸引？", "我的理想對象是怎樣的？", "我未來的另一半是什麼樣子？"],
    keywords: ["伴侶", "另一半", "對象", "吸引", "理想型", "老公", "老婆", "男朋友", "女朋友", "適合的人"], prefer: ["ruler:7", "house:venus", "sign:venus", "sign:juno"] },
  { id: "marriage", group: "愛情", topic: "love", opener: "關於婚姻與承諾",
    questions: ["我的婚姻運如何？", "我適合結婚嗎？", "我對承諾的態度是什麼？"],
    keywords: ["婚姻", "結婚", "承諾", "婚", "長久", "定下來"], prefer: ["ruler:7", "sign:juno", "house:saturn", "sign:saturn"] },
  { id: "love-problem", group: "愛情", topic: "love", opener: "說到感情裡反覆出現的課題",
    questions: ["我在感情裡常遇到什麼問題？", "為什麼我的感情總是不順？", "我在關係中要學的功課是什麼？"],
    keywords: ["不順", "分手", "吵架", "感情問題", "受傷", "失戀", "功課", "總是"], prefer: ["house:pluto", "sign:lilith", "ruler:7", "house:chiron"] },
  { id: "career-direction", group: "事業", topic: "career", opener: "關於你的事業方向",
    questions: ["我適合什麼工作？", "我的事業方向是什麼？", "我適合什麼行業？", "我應該轉職嗎？"],
    keywords: ["工作", "事業", "職業", "行業", "轉職", "職涯", "方向", "適合做什麼", "上班"], prefer: ["sign:mc", "ruler:10", "house:sun", "house:saturn", "ruler:6"] },
  { id: "career-style", group: "事業", topic: "career", opener: "說到你的工作風格",
    questions: ["我的工作風格是什麼？", "我適合當主管嗎？", "我適合創業還是上班？", "我和同事相處得怎樣？"],
    keywords: ["主管", "創業", "工作風格", "同事", "老闆", "領導", "團隊"], prefer: ["sign:mars", "house:mars", "ruler:6", "sign:saturn"] },
  { id: "money", group: "金錢", topic: "money", opener: "關於你和金錢的關係",
    questions: ["我的財運如何？", "我適合怎麼賺錢？", "我的金錢觀是什麼？", "我適合投資嗎？"],
    keywords: ["財運", "錢", "賺錢", "投資", "財富", "收入", "存錢", "花錢", "理財", "金錢"], prefer: ["ruler:2", "house:venus", "house:jupiter", "ruler:8", "sign:venus"] },
  { id: "family", group: "家庭", topic: "family", opener: "關於你的家庭與根源",
    questions: ["我和家人的關係如何？", "原生家庭對我有什麼影響？", "我和父母的關係？", "我心中的家是什麼樣子？"],
    keywords: ["家人", "家庭", "原生家庭", "父母", "媽媽", "爸爸", "母親", "父親", "家"], prefer: ["ruler:4", "house:moon", "sign:moon", "sign:saturn"] },
  { id: "children", group: "家庭", topic: "creativity", opener: "說到孩子與創造",
    questions: ["我和孩子的緣分如何？", "我會是怎樣的父母？"],
    keywords: ["孩子", "小孩", "子女", "生小孩", "父母角色"], prefer: ["ruler:5", "house:moon", "sign:moon"] },
  { id: "communication", group: "溝通", topic: "communication", opener: "關於你怎麼思考與說話",
    questions: ["我的溝通方式是什麼？", "我適合怎樣學習？", "我的思考有什麼特色？"],
    keywords: ["溝通", "說話", "思考", "學習", "讀書", "考試", "寫作", "表達"], prefer: ["sign:mercury", "house:mercury", "ruler:3"] },
  { id: "study", group: "溝通", topic: "study", opener: "說到學習與信念",
    questions: ["我適合出國或進修嗎？", "我相信什麼？", "我適合讀什麼？"],
    keywords: ["出國", "進修", "留學", "信念", "信仰", "宗教", "哲學", "旅行"], prefer: ["sign:jupiter", "house:jupiter", "ruler:9"] },
  { id: "friends", group: "社群", topic: "friends", opener: "關於朋友與群體",
    questions: ["我的人緣如何？", "我適合什麼樣的朋友圈？", "我在團體中扮演什麼角色？"],
    keywords: ["朋友", "人緣", "社交", "團體", "人脈", "社群"], prefer: ["ruler:11", "house:uranus", "sign:venus"] },
  { id: "health", group: "身心", topic: "health", opener: "關於身體與作息（僅為傾向，不是醫療建議）",
    questions: ["我要注意哪方面的健康？", "我適合怎樣的作息？", "我適合什麼運動？"],
    keywords: ["健康", "身體", "作息", "運動", "睡眠", "生病", "養生"], prefer: ["sign:asc", "ruler:6", "sign:mars", "house:moon"] },
  { id: "purpose", group: "人生", topic: "lesson", opener: "關於你此生的方向",
    questions: ["我的人生使命是什麼？", "我這輩子要學的功課是什麼？", "我該往哪裡走？"],
    keywords: ["使命", "人生方向", "功課", "意義", "這輩子", "此生", "目的", "靈魂"], prefer: ["sign:node", "house:node", "sign:saturn", "sign:chiron"] },
  { id: "wound", group: "人生", topic: "lesson", opener: "說到你的舊傷與療癒",
    questions: ["我內心最深的傷是什麼？", "我要怎麼療癒自己？"],
    keywords: ["傷", "療癒", "創傷", "痛", "自卑", "不夠好"], prefer: ["sign:chiron", "house:chiron", "sign:saturn"] },
  { id: "spirit", group: "人生", topic: "spirit", opener: "你的內在世界",
    questions: ["我適合什麼樣的靈性修練？", "我的直覺準嗎？", "我需要獨處嗎？"],
    keywords: ["靈性", "直覺", "冥想", "獨處", "修行", "潛意識", "夢"], prefer: ["house:neptune", "ruler:12", "sign:neptune"] },
  { id: "creativity", group: "人生", topic: "creativity", opener: "說到你的創造力",
    questions: ["我適合什麼樣的興趣或創作？", "什麼事會讓我快樂？"],
    keywords: ["興趣", "創作", "藝術", "快樂", "玩", "嗜好"], prefer: ["ruler:5", "sign:venus", "sign:sun"] },
  { id: "this-year", group: "運勢", topic: "growth", opener: "看看接下來這段時間", forecast: true,
    questions: ["我今年的運勢如何？", "接下來一年要注意什麼？", "我最近運勢怎樣？", "接下來會發生什麼？"],
    keywords: ["今年", "運勢", "最近", "接下來", "明年", "未來", "流年", "這陣子"], prefer: [] },
  { id: "career-timing", group: "運勢", topic: "career", opener: "關於事業上的時機", forecast: true,
    questions: ["什麼時候事業會有突破？", "最近適合換工作嗎？"],
    keywords: ["什麼時候", "時機", "換工作", "升職", "突破"], prefer: ["sign:mc", "ruler:10"] },
  { id: "love-timing", group: "運勢", topic: "love", opener: "關於感情上的時機", forecast: true,
    questions: ["我什麼時候會遇到對的人？", "最近感情運如何？"],
    keywords: ["桃花", "遇到", "感情運", "脫單", "姻緣"], prefer: ["sign:venus", "ruler:7"] },
];

const SIMPLIFIED: [string, string][] = [["么", "麼"], ["样", "樣"], ["运", "運"], ["势", "勢"], ["爱", "愛"], ["业", "業"], ["钱", "錢"], ["财", "財"], ["适", "適"], ["个", "個"], ["么", "麼"], ["对", "對"], ["时", "時"], ["际", "際"], ["关", "關"], ["系", "係"], ["该", "該"], ["学", "學"], ["习", "習"], ["长", "長"], ["处", "處"], ["绪", "緒"], ["结", "結"], ["婚", "婚"], ["压", "壓"], ["灵", "靈"], ["气", "氣"], ["们", "們"], ["会", "會"], ["这", "這"], ["为", "為"], ["吗", "嗎"], ["欢", "歡"], ["职", "職"], ["转", "轉"], ["创", "創"], ["伤", "傷"], ["疗", "療"], ["愈", "癒"], ["梦", "夢"], ["体", "體"], ["觉", "覺"], ["亲", "親"], ["顺", "順"], ["间", "間"]];

function normalize(s: string) {
  let t = s.trim().toLowerCase().replace(/[？?！!。，,、\s]/g, "");
  for (const [a, b] of SIMPLIFIED) t = t.split(a).join(b);
  return t;
}

function bigrams(s: string) {
  const out = new Set<string>();
  for (let i = 0; i < s.length - 1; i++) out.add(s.slice(i, i + 2));
  return out;
}

export function matchIntent(q: string): { intent: Intent | null; score: number; alternatives: Intent[] } {
  const n = normalize(q);
  const qb = bigrams(n);
  const scored = INTENTS.map((it) => {
    let s = 0;
    for (const k of it.keywords) if (n.includes(normalize(k))) s += 2 + k.length * 0.6;
    let best = 0;
    for (const qq of it.questions) {
      const b = bigrams(normalize(qq));
      let inter = 0;
      for (const x of b) if (qb.has(x)) inter++;
      best = Math.max(best, inter / Math.max(1, Math.min(b.size, qb.size)));
    }
    s += best * 6;
    return { it, s };
  }).sort((a, b) => b.s - a.s);
  const top = scored[0];
  return { intent: top.s >= 2.5 ? top.it : null, score: top.s, alternatives: scored.slice(0, 4).map((x) => x.it) };
}

export interface Answer {
  title: string;
  paragraphs: string[];
  evidence: { label: string; keys: string[] }[];
  followups: string[];
  intent: Intent | null;
}

export function answer(chart: Chart, q: string, upcoming: AspectEvent[] = []): Answer {
  const { intent, alternatives } = matchIntent(q);
  if (!intent) {
    return {
      title: "我不太確定你想問的是哪一類問題",
      paragraphs: ["我的回答是依規則從你的盤面中挑選重點，因此需要先把問題對應到一個主題。你可以換個說法，或從下面幾個相近的問題中選一個。"],
      evidence: [],
      followups: alternatives.map((a) => a.questions[0]),
      intent: null,
    };
  }
  const all = factors(chart);
  const seed = q + chart.jdUt;
  const paragraphs: string[] = [];
  const evidence: { label: string; keys: string[] }[] = [];

  if (intent.forecast) {
    const ev = upcoming
      .filter((e) => intent.topic === "growth" || (PLANETS[e.target]?.topics ?? []).includes(intent.topic) || ["mc", "asc"].includes(e.target) && intent.topic === "career")
      .sort((a, b) => eventWeight(b) - eventWeight(a))
      .slice(0, 4);
    if (ev.length === 0) {
      paragraphs.push(`${intent.opener}：接下來一年沒有特別強烈的長期行運觸及相關的點，這通常代表平穩、可以按自己的節奏經營的時期。`);
    } else {
      paragraphs.push(`${intent.opener}，接下來一年最值得注意的是${ev.map(eventTitle).slice(0, 2).join("與")}。`);
      for (const e of ev) {
        const t = eventText(e);
        const when = e.exact.length ? `精準時間約在 ${e.exact.map((x) => x.slice(0, 10)).join("、")}` : `${e.start.slice(0, 10)} 起`;
        paragraphs.push(`${t.text}（${when}）${t.advice}`);
        evidence.push({ label: eventTitle(e), keys: [e.target] });
      }
    }
  }

  const prefer = intent.prefer.map((id) => all.find((f) => f.id === id || f.id.startsWith(id))).filter((f): f is Factor => !!f);
  const byTopic = all.filter((f) => f.topics.includes(intent.topic) && !prefer.includes(f)).slice(0, 6);
  const chosen = [...new Map([...prefer, ...byTopic].map((f) => [f.id, f])).values()]
    .sort((a, b) => b.weight - a.weight)
    .slice(0, intent.forecast ? 2 : 4);

  if (!intent.forecast && chosen.length) {
    const top = chosen[0];
    paragraphs.push(`${intent.opener}，${pick(["從你的盤來看，最關鍵的是", "盤面最突出的線索是", "最先要看的是"], seed)}「${top.title}」。`);
  }
  for (const f of chosen) {
    paragraphs.push(f.text);
    evidence.push({ label: f.title, keys: f.keys });
  }
  const motif = detectMotifs(chart).find((m) => m.topics.includes(intent.topic));
  if (motif && !intent.forecast) {
    paragraphs.push(`把這些放在一起看，你的盤有一個反覆出現的主題：「${motif.title}」。${motif.text}`);
    evidence.push({ label: `主題：${motif.title}`, keys: [] });
  }
  const adviceSource = chosen.find((f) => f.deep && f.kind !== "aspect");
  const p = chosen[0]?.keys[0] ? PLANETS[chosen[0].keys[0]] : null;
  const closing = motif?.advice ?? adviceSource?.deep ?? (p ? `可以問問自己：${p.question}` : "");
  if (closing) paragraphs.push(closing);

  const siblings = INTENTS.filter((i) => i.group === intent.group && i.id !== intent.id).map((i) => i.questions[0]);
  const others = INTENTS.filter((i) => i.group !== intent.group);
  const extra = [others[hashIdx(seed, others.length)], others[hashIdx(seed + "b", others.length)]].map((i) => i.questions[0]);
  return {
    title: intent.questions[0],
    paragraphs,
    evidence,
    followups: [...new Set([...siblings.slice(0, 2), ...extra])].slice(0, 4),
    intent,
  };
}

function hashIdx(s: string, n: number) {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
  return h % Math.max(1, n);
}

/** 與單一宮位相關的提問用 */
export function houseSummary(chart: Chart, house: number): string {
  const h = chart.houses[house - 1];
  const occ = h.occupants.filter((k) => PLANETS[k]).map(bodyName);
  return `${HOUSE_NAMES[house - 1]}（${HOUSES[house - 1].domain}）宮頭在${SIGN_NAMES[h.sign]}，守護星${bodyName(h.ruler)}落在${HOUSE_NAMES[h.rulerHouse - 1]}${occ.length ? `，宮內有${occ.join("、")}` : "，宮內沒有行星"}。`;
}
