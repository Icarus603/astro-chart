/// <reference types="bun" />
import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { buildReport, reportToMarkdown } from "../src/lib/interp/report";
import { factors, detectMotifs, describeBody } from "../src/lib/interp/engine";
import { answer, INTENTS } from "../src/lib/interp/qa";
import type { Chart } from "../src/lib/types";

const load = (f: string) => JSON.parse(readFileSync(new URL(`./fixtures/${f}`, import.meta.url), "utf8")) as Chart;
const chart = load("chart.json");
const unknown = load("chart-unknown-time.json");
const bad = /undefined|NaN|\[object|null/;

describe("報告", () => {
  test("完整時間的報告", () => {
    const r = buildReport(chart, "測試");
    expect(r.sections.length).toBeGreaterThanOrEqual(9);
    const md = reportToMarkdown(r, "測試");
    expect(md).not.toMatch(bad);
    expect(md.length).toBeGreaterThan(3000);
    // 同一個要素不會在兩個章節重複出現
    const ids = r.sections.flatMap((s) => s.paragraphs.map((p) => p.factor?.id));
    expect(new Set(ids).size).toBe(ids.length);
  });
  test("時間未知時不談宮位", () => {
    const r = buildReport(unknown, "測試");
    const md = reportToMarkdown(r, "測試");
    expect(md).not.toMatch(bad);
    expect(md).not.toContain("命主星");
    expect(factors(unknown).some((f) => f.kind === "planetHouse")).toBe(false);
  });
  test("每顆星的詳細說明都沒有空洞", () => {
    for (const b of chart.bodies) {
      const d = describeBody(chart, b.key);
      for (const p of d.parts) expect(p.text.text + p.label).not.toMatch(bad);
    }
  });
  test("主題偵測有依據", () => {
    for (const m of detectMotifs(chart)) expect(m.evidence.length).toBeGreaterThan(0);
  });
});

describe("問答", () => {
  test("所有意圖都能回答且附依據", () => {
    for (const it of INTENTS) {
      const a = answer(chart, it.questions[0], []);
      expect(a.intent?.id).toBe(it.id);
      expect(a.paragraphs.join("")).not.toMatch(bad);
      if (!it.forecast) expect(a.evidence.length).toBeGreaterThan(0);
    }
  });
});
