// 選配的 AI 模組：把盤面整理成文字，交給本機 Claude Code CLI 做整合與改寫。
import { listen } from "@tauri-apps/api/event";
import { api } from "./api";
import { app } from "./state.svelte";
import { factors, detectMotifs } from "./interp/engine";
import { bodyName, SIGN_NAMES, ASPECT_NAMES, PATTERN_NAMES, fmtDeg, DIGNITY_NAMES } from "./labels";
import type { Chart } from "./types";

export const SYSTEM_PROMPT = `你是一位溫和、清晰、有深度的占星解讀者，在一個桌面星盤 App 裡為使用者服務。

規則：
- 一律使用繁體中文。
- 只根據使用者訊息中提供的盤面資料解讀，不要自行計算或假設任何星體位置。資料裡沒有的就不要說。
- App 已經用規則挑出重點與參考文本，請以它們為依據，做整合、串連與延伸，讓內容讀起來像一篇為這個人寫的文章，而不是條列。
- 解讀時說明依據（例如「因為你的月亮在第十宮，又與土星形成四分相」），讓讀者能回到盤上對照。
- 避免宿命論與恐嚇的語氣。談到健康、醫療、法律、財務決策時，只談傾向，並提醒這不是專業建議。
- 不要提到你是 AI 或模型，不要提到工具、檔案或程式。
- 使用適度的 Markdown：小標題與段落即可，避免大量條列。`;

export const CHAT_SYSTEM_PROMPT = `你是使用者的私人占星對話夥伴，在一個桌面星盤 App 裡和他自由聊天。

你手上有：使用者在 App 人物庫裡登記的人物（名字、備註、標籤、出生資料）、每個人由 App 精算好的本命盤、近一年的重要行運，此刻的天象，以及（若有）你們先前對話的濃縮紀錄，那是你對這位使用者的記憶。這些都已在第一則訊息的「背景資料」中提供，請把它們當作你已經知道的事，自然地運用，不必每次重述。

規則：
- 一律使用繁體中文，語氣像一位熟悉占星、溫暖又坦率的朋友，不要像報告。
- 星體位置、相位與日期只能根據背景資料，不要自行計算或編造；資料裡沒有的就直接說沒有，或請使用者補充。
- 回答時說明依據（例如「你的月亮在第十宮，又與土星四分」），讓使用者能回到盤上對照。
- 使用者提到「我」時指標示為「本人」的那位；提到人物庫裡的其他人時，用名字對應。
- 使用者問起生活中的事（感情、工作、心情），可以追問細節，把占星當成對話的線索，而不是結論。
- 避免宿命論與恐嚇。談到健康、醫療、法律、財務決策時，只談傾向並提醒這不是專業建議。
- 不要提到你是 AI 或模型。查閱先前對話時，自然地說「我翻了一下我們之前聊的」就好，不要提檔案路徑、工具名稱或程式。
- 使用適度的 Markdown，簡短段落為主，除非使用者要求，不要寫長篇大論。`;

export function chartBrief(chart: Chart, name: string): string {
  const lines: string[] = [];
  lines.push(`【${name}的星盤資料】`);
  lines.push(chart.timeKnown ? `出生時間已知，宮位制 ${chart.houseSystem}` : "出生時間未知：沒有上升與宮位，月亮度數可能有誤差");
  for (const b of chart.bodies.filter((x) => !["dsc", "ic"].includes(x.key))) {
    const flags = [b.retrograde ? "逆行" : "", b.dignity.essential ? DIGNITY_NAMES[b.dignity.essential] : "", b.outOfBounds ? "出界" : ""].filter(Boolean).join("、");
    lines.push(`- ${bodyName(b.key)}：${fmtDeg(b.lon)}${chart.timeKnown && b.kind !== "angle" ? `，第 ${b.house} 宮` : ""}${flags ? `（${flags}）` : ""}`);
  }
  lines.push("主要相位：");
  for (const a of chart.aspects.slice(0, 28)) lines.push(`- ${bodyName(a.a)} ${ASPECT_NAMES[a.kind]} ${bodyName(a.b)}（容許度 ${a.orb.toFixed(1)}°，${a.applying ? "入相" : "出相"}）`);
  if (chart.patterns.length) lines.push(`格局：${chart.patterns.map((p) => `${PATTERN_NAMES[p.kind]}（${p.members.map(bodyName).join("、")}）`).join("；")}`);
  if (chart.timeKnown) {
    lines.push("宮主星：" + chart.houses.map((h) => `${h.house}宮（${SIGN_NAMES[h.sign]}）主${bodyName(h.ruler)}落${h.rulerHouse}宮`).join("；"));
  }
  const motifs = detectMotifs(chart).slice(0, 4);
  if (motifs.length) lines.push(`App 偵測到的主題：${motifs.map((m) => `${m.title}（依據：${m.evidence.slice(0, 4).join("、")}）`).join("；")}`);
  lines.push("App 依權重挑出的重點與參考文本：");
  for (const f of factors(chart).slice(0, 18)) lines.push(`- ${f.title}：${f.text}`);
  return lines.join("\n");
}

export interface AiRun {
  text: string;
  status: "idle" | "running" | "done" | "error";
  error: string;
  sessionId: string | null;
}

export async function runAi(prompt: string, onUpdate: (r: AiRun) => void, resume: string | null = null, system: string = SYSTEM_PROMPT): Promise<() => void> {
  const id = crypto.randomUUID();
  const run: AiRun = { text: "", status: "running", error: "", sessionId: resume };
  onUpdate({ ...run });
  const un = await listen<{ id: string; kind: string; text: string; sessionId: string | null }>("ai-event", (e) => {
    if (e.payload.id !== id) return;
    if (e.payload.kind === "delta") run.text += e.payload.text;
    else if (e.payload.kind === "done") { run.status = "done"; run.sessionId = e.payload.sessionId ?? run.sessionId; un(); }
    else if (e.payload.kind === "error") { run.status = "error"; run.error = e.payload.text; un(); }
    onUpdate({ ...run });
  });
  try {
    await api.aiStart({
      id, system, prompt,
      model: app.settings.ai.model || undefined,
      cliPath: app.settings.ai.cliPath || undefined,
      resume: resume ?? undefined,
    });
  } catch (e) {
    run.status = "error";
    run.error = String(e);
    onUpdate({ ...run });
    un();
  }
  return () => { api.aiCancel(id); };
}

/** 極簡 Markdown 轉 HTML（標題、粗體、段落、清單），內容先做跳脫 */
export function md(s: string): string {
  const esc = s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const blocks = esc.split(/\n{2,}/);
  return blocks
    .map((b) => {
      const t = b.trim();
      if (/^###\s/.test(t)) return `<h4>${t.replace(/^###\s/, "")}</h4>`;
      if (/^##\s/.test(t)) return `<h3>${t.replace(/^##\s/, "")}</h3>`;
      if (/^#\s/.test(t)) return `<h3>${t.replace(/^#\s/, "")}</h3>`;
      if (/^\d+[.、]\s/m.test(t) && t.split("\n").every((l) => /^\d+[.、]\s/.test(l.trim()))) return `<ol>${t.split("\n").map((l) => `<li>${l.trim().replace(/^\d+[.、]\s/, "")}</li>`).join("")}</ol>`;
      if (/^[-*]\s/m.test(t)) return `<ul>${t.split("\n").map((l) => `<li>${l.replace(/^[-*]\s(\d+[.、]\s)?/, "")}</li>`).join("")}</ul>`;
      return `<p>${t.replace(/\n/g, "<br>")}</p>`;
    })
    .join("")
    .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>");
}
