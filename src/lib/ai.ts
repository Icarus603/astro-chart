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

export async function runAi(prompt: string, onUpdate: (r: AiRun) => void, resume: string | null = null): Promise<() => void> {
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
      id, system: SYSTEM_PROMPT, prompt,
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
      if (/^[-*]\s/m.test(t)) return `<ul>${t.split("\n").map((l) => `<li>${l.replace(/^[-*]\s/, "")}</li>`).join("")}</ul>`;
      return `<p>${t.replace(/\n/g, "<br>")}</p>`;
    })
    .join("")
    .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>");
}
