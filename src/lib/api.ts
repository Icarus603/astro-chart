import { invoke } from "@tauri-apps/api/core";
import type {
  AspectEvent,
  BirthInput,
  Chart,
  ChartSettings,
  City,
  ElectionWindow,
  Firdar,
  LifeEvent,
  Profection,
  RectifyCandidate,
  SkyEvent,
  Synastry,
  TimeResolution,
} from "./types";

export const api = {
  computeChart: (input: BirthInput, settings: ChartSettings) => invoke<Chart>("compute_chart", { input, settings }),
  computeChartAt: (iso: string, lat: number, lon: number, settings: ChartSettings) =>
    invoke<Chart>("compute_chart_at", { iso, lat, lon, settings }),
  resolveTime: (input: BirthInput) => invoke<TimeResolution>("resolve_time", { input }),
  searchCities: (query: string) => invoke<City[]>("search_cities", { query }),
  nearestCity: (lat: number, lon: number) => invoke<City | null>("nearest_city", { lat, lon }),
  listTimezones: () => invoke<string[]>("list_timezones"),
  transits: (
    natal: BirthInput,
    query: { startJd: number; endJd: number; movers: string[]; aspects: string[]; orb: number },
    settings: ChartSettings,
  ) => invoke<AspectEvent[]>("transits", { natal, query, settings }),
  progressions: (natal: BirthInput, target: string, start: string, end: string, settings: ChartSettings) =>
    invoke<{ chart: Chart; aspects: AspectEvent[]; life: LifeEvent[] }>("progressions", { natal, target, start, end, settings }),
  solarArc: (natal: BirthInput, target: string, start: string, end: string, settings: ChartSettings) =>
    invoke<{ chart: Chart; events: AspectEvent[] }>("solar_arc", { natal, target, start, end, settings }),
  returnChart: (natal: BirthInput, kind: "solar" | "lunar", after: string, lat: number, lon: number, settings: ChartSettings) =>
    invoke<Chart>("return_chart", { natal, kind, after, lat, lon, settings }),
  timeLords: (natal: BirthInput, settings: ChartSettings) =>
    invoke<{ profections: Profection[]; firdaria: Firdar[] }>("time_lords", { natal, settings }),
  relationship: (a: BirthInput, b: BirthInput, settings: ChartSettings) =>
    invoke<{ a: Chart; b: Chart; synastry: Synastry; composite: Chart; davison: Chart }>("relationship", { a, b, settings }),
  skyCalendar: (start: string, end: string, includeVoid: boolean, settings: ChartSettings) =>
    invoke<SkyEvent[]>("sky_calendar", { start, end, includeVoid, settings }),
  skyNow: (iso: string | null, lat: number, lon: number, settings: ChartSettings) =>
    invoke<{ chart: Chart; voidOfCourse: [string, string] | null; nextEvents: SkyEvent[] }>("sky_now", { iso, lat, lon, settings }),
  elect: (query: unknown, settings: ChartSettings) => invoke<ElectionWindow[]>("elect", { query, settings }),
  rectify: (query: unknown, settings: ChartSettings) => invoke<RectifyCandidate[]>("rectify", { query, settings }),
  loadData: (name: string) => invoke<string | null>("load_data", { name }),
  saveData: (name: string, content: string) => invoke<void>("save_data", { name, content }),
  writeFile: (path: string, data: Uint8Array) => invoke<void>("write_file", { path, data: Array.from(data) }),
  readTextFile: (path: string) => invoke<string>("read_text_file", { path }),
  aiStatus: (cliPath: string | null) => invoke<{ found: boolean; path: string | null; version: string | null }>("ai_status", { cliPath }),
  aiStart: (request: { id: string; system: string; prompt: string; model?: string; resume?: string; cliPath?: string }) =>
    invoke<void>("ai_start", { request }),
  aiCancel: (id: string) => invoke<void>("ai_cancel", { id }),
  saveAiMemory: (files: [string, string][]) => invoke<void>("save_ai_memory", { files }),
  printPage: () => invoke<void>("print_page"),
};

/** 儒略日 ↔ 日期 */
export function jdToDate(jd: number): Date {
  return new Date((jd - 2440587.5) * 86400000);
}
export function dateToJd(d: Date): number {
  return d.getTime() / 86400000 + 2440587.5;
}
export function isoNow(): string {
  return new Date().toISOString().replace(/\.\d{3}Z$/, "Z");
}
export function toIso(d: Date): string {
  return d.toISOString().replace(/\.\d{3}Z$/, "Z");
}
