/// <reference types="bun" />
import { describe, expect, test } from "bun:test";
import { PLANET_SIGN } from "../src/lib/corpus/planetSign";
import { PLANET_HOUSE } from "../src/lib/corpus/planetHouse";
import { PAIRS } from "../src/lib/corpus/aspects";
import { PLANETS, SIGNS, HOUSES } from "../src/lib/corpus/base";
import { planetSignText, planetHouseText, aspectText } from "../src/lib/interp/engine";
import { matchIntent, INTENTS } from "../src/lib/interp/qa";

const P10 = ["sun", "moon", "mercury", "venus", "mars", "jupiter", "saturn", "uranus", "neptune", "pluto"];

describe("語料覆蓋率", () => {
  test("十大行星與上升、天頂、北交點的星座文本齊全", () => {
    for (const k of [...P10, "asc", "mc", "node"]) {
      expect(PLANET_SIGN[k]?.length).toBe(12);
      for (const [one, text] of PLANET_SIGN[k]) {
        expect(one.length).toBeGreaterThan(5);
        expect(text.length).toBeGreaterThan(30);
      }
    }
  });
  test("十大行星的宮位文本齊全", () => {
    for (const k of P10) {
      expect(PLANET_HOUSE[k]?.length).toBe(12);
      for (const [, text] of PLANET_HOUSE[k]) expect(text.length).toBeGreaterThan(20);
    }
  });
  test("45 組行星相位都有文本", () => {
    let n = 0;
    for (let i = 0; i < 10; i++) for (let j = i + 1; j < 10; j++) {
      expect(PAIRS[`${P10[i]}-${P10[j]}`]).toBeDefined();
      n++;
    }
    expect(n).toBe(45);
  });
  test("所有星體、星座、宮位都能組出文字", () => {
    for (const k of Object.keys(PLANETS)) for (let s = 0; s < 12; s++) {
      expect(planetSignText(k, s).text.length).toBeGreaterThan(10);
      expect(planetHouseText(k, s + 1).text.length).toBeGreaterThan(10);
    }
    expect(SIGNS.length).toBe(12);
    expect(HOUSES.length).toBe(12);
  });
  test("小行星相位走組合文本", () => {
    const t = aspectText({ a: "juno", b: "vesta", kind: "trine", angle: 120, orb: 1, maxOrb: 3, applying: true, exactness: 0.6 });
    expect(t.text).toContain("承諾");
  });
});

describe("問答意圖比對", () => {
  const cases: [string, string][] = [
    ["我適合什麼工作", "career-direction"],
    ["我的财运怎么样", "money"],
    ["我會被什麼樣的人吸引？", "partner"],
    ["今年運勢如何", "this-year"],
    ["我和媽媽的關係", "family"],
    ["我的人生使命", "purpose"],
  ];
  for (const [q, id] of cases) test(q, () => expect(matchIntent(q).intent?.id).toBe(id));
  test("無關問題不硬配", () => expect(matchIntent("今天晚餐吃什麼比較好吃").intent).toBeNull());
  test("每個預設問題都能配回自己的意圖", () => {
    for (const it of INTENTS) for (const q of it.questions) expect(matchIntent(q).intent?.id).toBe(it.id);
  });
});
