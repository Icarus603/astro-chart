// AI 對話：整段對話存在記憶體裡，換頁回來還在；背景資料只在對話開頭送一次，
// 之後靠 Claude Code 的 session（--resume）延續。
import { api, dateToJd } from "./api";
import { app, snap } from "./state.svelte";
import { chartBrief, runAi, CHAT_SYSTEM_PROMPT } from "./ai";
import { bodyName, fmtDeg, fmtDate, ASPECT_NAMES } from "./labels";
import type { Person } from "./types";

export interface Msg { role: "user" | "ai"; text: string; error?: string }

function birthLine(p: Person): string {
  const b = p.birth;
  const pad = (n: number) => String(n).padStart(2, "0");
  const time = b.timePrecision === "unknown" ? "出生時間不詳" : `${pad(b.hour)}:${pad(b.minute)}${b.timePrecision === "approx" ? "（大約）" : ""}`;
  const place = [p.place.name, p.place.region, p.place.country].filter(Boolean).join("，");
  return `出生：${b.year}-${pad(b.month)}-${pad(b.day)} ${time}，${place}（緯度 ${b.lat.toFixed(2)}、經度 ${b.lon.toFixed(2)}）`;
}

class AiChat {
  messages = $state<Msg[]>([]);
  busy = $state(false);
  preparing = $state(false);
  included = $state<string[]>([]);
  includeBirth = $state(true);
  includeTransits = $state(true);
  private sessionId: string | null = null;
  private cancel: (() => void) | null = null;
  private started = false;

  get locked() { return this.started; }

  reset() {
    this.cancel?.();
    this.messages = [];
    this.sessionId = null;
    this.started = false;
    this.busy = false;
    this.preparing = false;
  }

  toggle(id: string) {
    if (this.started) return;
    this.included = this.included.includes(id) ? this.included.filter((x) => x !== id) : [...this.included, id];
  }

  /** 第一次進頁面時預設只帶「目前選中的人」 */
  ensureDefault() {
    if (this.started || this.included.length) return;
    const id = app.current?.id ?? app.people[0]?.id;
    if (id) this.included = [id];
  }

  private async context(): Promise<string> {
    const people = this.included.map((id) => app.person(id)).filter((p): p is Person => !!p);
    const out: string[] = [];
    const now = new Date();
    out.push(`【背景資料】現在是 ${now.toLocaleString("zh-TW", { dateStyle: "full", timeStyle: "short" })}。`);
    const h = app.settings.home;
    try {
      const sky = await api.skyNow(null, h.lat, h.lon, snap(app.settings.chart));
      out.push("此刻的天象：" + sky.chart.bodies.filter((b) => b.kind !== "angle").map((b) => `${bodyName(b.key)} ${fmtDeg(b.lon)}${b.retrograde ? "（逆行）" : ""}`).join("；"));
      if (sky.voidOfCourse) out.push(`月亮目前空亡，到 ${fmtDate(sky.voidOfCourse[1], true)} 結束。`);
    } catch { /* 天象取不到不影響對話 */ }

    for (const p of people) {
      out.push("");
      out.push(`══ 人物：${p.name}${p.id === app.self?.id ? "（本人）" : ""} ══`);
      if (p.tags.length) out.push(`標籤：${p.tags.join("、")}`);
      if (p.note.trim()) out.push(`備註：${p.note.trim()}`);
      if (this.includeBirth) out.push(birthLine(p));
      try {
        const c = await app.chart(p.birth);
        out.push(chartBrief(c, p.name));
      } catch (e) { out.push(`（${p.name}的星盤計算失敗：${e}）`); }
      if (this.includeTransits) {
        try {
          const t0 = dateToJd(now);
          const ev = await api.transits(snap(p.birth), {
            startJd: t0, endJd: t0 + 365,
            movers: ["jupiter", "saturn", "uranus", "neptune", "pluto", "chiron", "node"],
            aspects: ["conjunction", "sextile", "square", "trine", "opposition"], orb: 1,
          }, snap(app.settings.chart));
          const lines = ev.slice(0, 30).map((e) => `- ${bodyName(e.mover)} ${ASPECT_NAMES[e.kind]} 本命${bodyName(e.target)}：${fmtDate(e.start)} 至 ${fmtDate(e.end)}${e.exact.length ? `，精準日 ${e.exact.map((x) => fmtDate(x)).join("、")}` : ""}`);
          if (lines.length) out.push(`${p.name}未來一年的重要行運：\n${lines.join("\n")}`);
        } catch { /* 行運取不到就略過 */ }
      }
    }
    return out.join("\n");
  }

  async send(text: string) {
    const q = text.trim();
    if (!q || this.busy || this.preparing) return;
    this.messages.push({ role: "user", text: q });
    let prompt = q;
    if (!this.started) {
      this.preparing = true;
      const ctx = await this.context();
      this.preparing = false;
      prompt = `${ctx}\n\n【使用者的第一句話】\n${q}`;
      this.started = true;
    }
    this.messages.push({ role: "ai", text: "" });
    const idx = this.messages.length - 1;
    this.busy = true;
    this.cancel = await runAi(prompt, (r) => {
      this.messages[idx].text = r.text;
      if (r.sessionId) this.sessionId = r.sessionId;
      if (r.status === "error") this.messages[idx].error = r.error;
      if (r.status === "done" || r.status === "error") this.busy = false;
    }, this.sessionId, CHAT_SYSTEM_PROMPT);
  }

  stop() { this.cancel?.(); this.busy = false; }
}

export const aiChat = new AiChat();
