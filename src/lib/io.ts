// 人物資料的匯入匯出（JSON、CSV）與日曆 .ics 產生。
import { app, newId } from "./state.svelte";
import type { BirthInput, Person } from "./types";

export function exportPeopleJson(): string {
  return JSON.stringify({ format: "astro-chart/people", version: 1, people: app.people }, null, 2);
}

function parseCsvLine(line: string): string[] {
  const out: string[] = [];
  let cur = "";
  let q = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (q) {
      if (c === '"' && line[i + 1] === '"') { cur += '"'; i++; }
      else if (c === '"') q = false;
      else cur += c;
    } else if (c === '"') q = true;
    else if (c === ",") { out.push(cur); cur = ""; }
    else cur += c;
  }
  out.push(cur);
  return out.map((s) => s.trim());
}

/** CSV 欄位：name,date(YYYY-MM-DD),time(HH:MM 或空白),lat,lon,tz,place,tags */
function fromCsv(text: string): Person[] {
  const lines = text.split(/\r?\n/).filter((l) => l.trim());
  const head = parseCsvLine(lines[0]).map((h) => h.toLowerCase());
  const idx = (k: string) => head.indexOf(k);
  if (idx("name") < 0 || idx("date") < 0) throw new Error("CSV 需要至少 name 與 date 欄位");
  return lines.slice(1).map((l) => {
    const f = parseCsvLine(l);
    const [y, m, d] = f[idx("date")].split(/[-/]/).map(Number);
    const t = idx("time") >= 0 ? f[idx("time")] : "";
    const [hh, mm] = t ? t.split(":").map(Number) : [12, 0];
    const birth: BirthInput = {
      year: y, month: m, day: d, hour: hh || 0, minute: mm || 0, second: 0,
      timePrecision: t ? "exact" : "unknown",
      lat: Number(f[idx("lat")] ?? 0), lon: Number(f[idx("lon")] ?? 0),
      tz: idx("tz") >= 0 ? f[idx("tz")] || "UTC" : "UTC",
    };
    const now = new Date().toISOString();
    return {
      id: newId(), name: f[idx("name")], tags: idx("tags") >= 0 && f[idx("tags")] ? f[idx("tags")].split(/[;|]/) : [],
      note: "", birth, place: { name: idx("place") >= 0 ? f[idx("place")] : "", country: "", region: "" },
      createdAt: now, updatedAt: now,
    };
  });
}

export async function importPeopleText(text: string, path = ""): Promise<number> {
  let list: Person[];
  if (path.toLowerCase().endsWith(".csv")) list = fromCsv(text);
  else {
    const data = JSON.parse(text);
    list = Array.isArray(data) ? data : data.people;
    if (!Array.isArray(list)) throw new Error("找不到人物清單");
  }
  let n = 0;
  for (const p of list) {
    if (!p?.name || !p?.birth) continue;
    const dup = app.people.some((x) => x.name === p.name && JSON.stringify(x.birth) === JSON.stringify(p.birth));
    if (dup) continue;
    if (!p.id || app.person(p.id)) p.id = newId();
    p.self = false;
    p.tags ??= [];
    p.note ??= "";
    p.place ??= { name: "", country: "", region: "" };
    app.people.push(p);
    n++;
  }
  await app.savePeople();
  return n;
}

export function buildIcs(events: { title: string; start: Date; end?: Date; description?: string }[]): string {
  const f = (d: Date) => d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  const esc = (s: string) => s.replace(/[\;,]/g, (m) => "\\" + m).replace(/\n/g, "\\n");
  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//astro-chart//ZH", "CALSCALE:GREGORIAN"];
  for (const e of events) {
    lines.push(
      "BEGIN:VEVENT",
      `UID:${crypto.randomUUID()}@astro-chart`,
      `DTSTAMP:${f(new Date())}`,
      `DTSTART:${f(e.start)}`,
      `DTEND:${f(e.end ?? new Date(e.start.getTime() + 30 * 60000))}`,
      `SUMMARY:${esc(e.title)}`,
    );
    if (e.description) lines.push(`DESCRIPTION:${esc(e.description)}`);
    lines.push("END:VEVENT");
  }
  lines.push("END:VCALENDAR");
  return lines.join("\r\n");
}
