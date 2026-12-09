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
  const place = [p.place?.name, p.place?.region, p.place?.country].filter(Boolean).join("，");
  return `出生：${b.year}-${pad(b.month)}-${pad(b.day)} ${time}，${place}（緯度 ${b.lat.toFixed(2)}、經度 ${b.lon.toFixed(2)}）`;
}

export interface Conv {
  id: string;
  title: string;
  createdAt: string;
  updatedAt: string;
  sessionId: string | null;
  started: boolean;
  included: string[];
  includeBirth: boolean;
  includeTransits: boolean;
  /** 帶入先前對話的紀錄，讓 Claude 記得以前聊過什麼 */
  includeHistory?: boolean;
  messages: Msg[];
}

const FILE = "ai-chats.json";

/** 背景資料的每一步都設時限，卡住就略過，不讓整段對話停在「整理資料」 */
function within<T>(p: Promise<T>, ms: number): Promise<T> {
  return Promise.race([p, new Promise<T>((_, rej) => setTimeout(() => rej(new Error("逾時")), ms))]);
}

function blank(): Conv {
  const now = new Date().toISOString();
  return { id: crypto.randomUUID(), title: "新對話", createdAt: now, updatedAt: now, sessionId: null, started: false, included: [], includeBirth: true, includeTransits: true, includeHistory: true, messages: [] };
}

class AiChat {
  convs = $state<Conv[]>([]);
  currentId = $state<string | null>(null);
  preparingId = $state<string | null>(null);
  runningId = $state<string | null>(null);
  loaded = false;
  /** 舊對話讀完之後才允許寫檔，避免用空陣列蓋掉硬碟上的紀錄 */
  private ready = false;
  private cancel: (() => void) | null = null;
  private saveTimer: ReturnType<typeof setTimeout> | null = null;

  get cur(): Conv | undefined { return this.convs.find((c) => c.id === this.currentId); }
  get messages() { return this.cur?.messages ?? []; }
  get included() { return this.cur?.included ?? []; }
  get locked() { return this.cur?.started ?? false; }
  get busy() { return !!this.cur && this.runningId === this.cur.id; }
  get preparing() { return !!this.cur && this.preparingId === this.cur.id; }
  get includeBirth() { return this.cur?.includeBirth ?? true; }
  set includeBirth(v: boolean) { if (this.cur && !this.cur.started) { this.cur.includeBirth = v; this.save(); } }
  get includeHistory() { return this.cur?.includeHistory ?? true; }
  set includeHistory(v: boolean) { if (this.cur && !this.cur.started) { this.cur.includeHistory = v; this.save(); } }
  get includeTransits() { return this.cur?.includeTransits ?? true; }
  set includeTransits(v: boolean) { if (this.cur && !this.cur.started) { this.cur.includeTransits = v; this.save(); } }

  async load() {
    if (this.loaded) return;
    this.loaded = true;
    try {
      const raw = await api.loadData(FILE);
      if (raw) this.convs = (JSON.parse(raw) as Conv[]).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    } catch { /* 讀不到就從空的開始 */ }
    // 上次中途被關掉的回答不留空泡泡
    for (const c of this.convs) while (c.messages.at(-1)?.role === "ai" && !c.messages.at(-1)!.text && !c.messages.at(-1)!.error) c.messages.pop();
    if (!this.currentId) this.currentId = this.convs[0]?.id ?? null;
    this.ready = true;
    // 視窗關閉或切到背景時，把還沒寫的內容寫掉
    window.addEventListener("pagehide", () => void this.flush());
    document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") void this.flush(); });
  }

  private async flush() {
    if (this.saveTimer) { clearTimeout(this.saveTimer); this.saveTimer = null; }
    if (!this.ready) return;
    const data = $state.snapshot(this.convs).filter((c) => c.messages.length > 0);
    try {
      await api.saveData(FILE, JSON.stringify(data));
      await api.saveAiMemory(this.memoryFiles(data));
    } catch (e) {
      app.notify(`對話儲存失敗：${e}`, "error");
    }
  }

  /** 把每段對話整理成 Markdown，外加一份目錄，給 Claude 需要時閱讀 */
  private memoryFiles(convs: Conv[]): [string, string][] {
    const sorted = [...convs].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    const day = (iso: string) => new Date(iso).toLocaleString("zh-TW", { hour12: false });
    const files: [string, string][] = [];
    const rows: string[] = [];
    for (const c of sorted) {
      const name = `conv-${c.id.slice(0, 8)}.md`;
      const who = c.included.map((id) => app.person(id)?.name).filter(Boolean).join("、");
      rows.push(`- ${day(c.updatedAt)}｜${c.title}｜${name}｜${c.messages.length} 則訊息`);
      files.push([name, [`# ${c.title}`, `開始於 ${day(c.createdAt)}，最後更新 ${day(c.updatedAt)}`, who ? `當時帶入的人物：${who}` : "", "", ...c.messages.filter((m) => m.text).map((m) => `## ${m.role === "user" ? "使用者" : "你（Claude）"}\n\n${m.text}\n`)].join("\n")]);
    }
    files.unshift(["index.md", ["# 對話目錄（由新到舊）", "", ...rows].join("\n")]);
    return files;
  }

  /** 關鍵時刻（送出、回完）立刻寫入；串流中的零碎更新才用延遲寫入 */
  private save(now = true) {
    if (now) { void this.flush(); return; }
    if (this.saveTimer) clearTimeout(this.saveTimer);
    this.saveTimer = setTimeout(() => void this.flush(), 400);
  }

  /** 開新對話；如果目前這個還是空的，就直接沿用 */
  newChat() {
    const empty = this.convs.find((c) => !c.started && c.messages.length === 0);
    if (empty) { this.currentId = empty.id; return; }
    const c = blank();
    this.convs = [c, ...this.convs];
    this.currentId = c.id;
  }

  open(id: string) { this.currentId = id; }

  remove(id: string) {
    if (this.runningId === id) { this.cancel?.(); this.runningId = null; }
    this.convs = this.convs.filter((c) => c.id !== id);
    if (this.currentId === id) this.currentId = this.convs[0]?.id ?? null;
    this.save();
  }

  toggle(id: string) {
    const c = this.cur;
    if (!c || c.started) return;
    c.included = c.included.includes(id) ? c.included.filter((x) => x !== id) : [...c.included, id];
  }

  /** 沒有對話時建一個，預設只帶「目前選中的人」 */
  ensureDefault() {
    if (!this.cur) this.newChat();
    const c = this.cur!;
    if (c.started || c.included.length) return;
    const id = app.current?.id ?? app.people[0]?.id;
    if (id) c.included = [id];
  }

  /** 告訴 Claude 歷史對話放在哪裡；內容它需要時自己去讀 */
  private history(c: Conv): string {
    const past = this.convs.filter((x) => x.id !== c.id && x.messages.some((m) => m.role === "ai" && m.text));
    if (!past.length) return "";
    return `【你對這位使用者的記憶】\n你們先前聊過 ${past.length} 段對話，都存成 Markdown，放在你的工作目錄的 memory/ 資料夾：memory/index.md 是目錄（日期、標題、檔名），每段對話一個檔案。你有唯讀的 Read、Grep、Glob 工具可以查。\n使用者提到「上次」「之前」「我跟你說過」，或你覺得先前的內容和現在的問題有關時，先讀 memory/index.md，再讀相關的檔案；不需要時不用讀，也不要每次都重複翻看。memory/ 裡也會有目前這段對話，只在你需要回頭確認時才看。`;
  }

  private async context(c: Conv): Promise<string> {
    const people = c.included.map((id) => app.person(id)).filter((p): p is Person => !!p);
    const out: string[] = [];
    const now = new Date();
    out.push(`【背景資料】現在是 ${now.toLocaleString("zh-TW", { dateStyle: "full", timeStyle: "short" })}。`);
    const h = app.settings.home;
    try {
      const sky = await within(api.skyNow(null, h.lat, h.lon, snap(app.settings.chart)), 15000);
      out.push("此刻的天象：" + sky.chart.bodies.filter((b) => b.kind !== "angle").map((b) => `${bodyName(b.key)} ${fmtDeg(b.lon)}${b.retrograde ? "（逆行）" : ""}`).join("；"));
      if (sky.voidOfCourse) out.push(`月亮目前空亡，到 ${fmtDate(sky.voidOfCourse[1], true)} 結束。`);
    } catch { /* 天象取不到不影響對話 */ }

    for (const p of people) {
      out.push("");
      out.push(`══ 人物：${p.name}${p.id === app.self?.id ? "（本人）" : ""} ══`);
      if (p.tags?.length) out.push(`標籤：${p.tags.join("、")}`);
      if (p.note?.trim()) out.push(`備註：${p.note.trim()}`);
      if (c.includeBirth) out.push(birthLine(p));
      try {
        const c = await within(app.chart(p.birth), 20000);
        out.push(chartBrief(c, p.name));
      } catch (e) { out.push(`（${p.name}的星盤計算失敗：${e}）`); }
      if (c.includeTransits) {
        try {
          const t0 = dateToJd(now);
          const ev = await within(api.transits(snap(p.birth), {
            startJd: t0, endJd: t0 + 365,
            movers: ["jupiter", "saturn", "uranus", "neptune", "pluto", "chiron", "node"],
            aspects: ["conjunction", "sextile", "square", "trine", "opposition"], orb: 1,
          }, snap(app.settings.chart)), 30000);
          const lines = ev.slice(0, 30).map((e) => `- ${bodyName(e.mover)} ${ASPECT_NAMES[e.kind]} 本命${bodyName(e.target)}：${fmtDate(e.start)} 至 ${fmtDate(e.end)}${e.exact.length ? `，精準日 ${e.exact.map((x) => fmtDate(x)).join("、")}` : ""}`);
          if (lines.length) out.push(`${p.name}未來一年的重要行運：\n${lines.join("\n")}`);
        } catch { /* 行運取不到就略過 */ }
      }
    }
    if (c.includeHistory !== false) {
      const h = this.history(c);
      if (h) out.push("", h);
    }
    return out.join("\n");
  }

  async send(text: string) {
    const c = this.cur;
    const q = text.trim();
    if (!c || !q || this.runningId || this.preparingId) return;
    c.messages.push({ role: "user", text: q });
    if (c.title === "新對話") c.title = q.length > 20 ? q.slice(0, 20) + "…" : q;
    c.updatedAt = new Date().toISOString();
    this.save();
    let prompt = q;
    if (!c.started) {
      this.preparingId = c.id;
      try {
        const ctx = await this.context(c);
        prompt = `${ctx}\n\n【使用者的第一句話】\n${q}`;
        c.started = true;
      } catch (e) {
        c.messages.push({ role: "ai", text: "", error: `整理背景資料失敗：${e}` });
        return;
      } finally {
        this.preparingId = null;
      }
    }
    c.messages.push({ role: "ai", text: "" });
    const m = c.messages[c.messages.length - 1];
    this.runningId = c.id;
    this.save();
    try {
    this.cancel = await runAi(prompt, (r) => {
      m.text = r.text;
      if (r.sessionId) c.sessionId = r.sessionId;
      if (r.status === "error") m.error = r.error;
      if (r.status === "done" || r.status === "error") {
        if (this.runningId === c.id) this.runningId = null;
        c.updatedAt = new Date().toISOString();
        this.save();
      }
    }, c.sessionId, CHAT_SYSTEM_PROMPT);
    } catch (e) {
      m.error = String(e);
      this.runningId = null;
    }
  }

  stop() { this.cancel?.(); this.runningId = null; this.save(); }
}

export const aiChat = new AiChat();
