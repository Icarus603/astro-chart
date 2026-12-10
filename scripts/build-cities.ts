// 將 GeoNames cities15000 + admin1 轉成精簡 TSV，供 Rust 端離線搜尋。
// 用法：bun scripts/build-cities.ts <geonames 目錄>
// 資料來源：GeoNames (https://www.geonames.org)，CC BY 4.0
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import * as OpenCC from "opencc-js";
import { pinyin } from "pinyin-pro";

// GeoNames 的中文別名多半是簡體；顯示名稱一律轉成臺灣用字（排在最前面），原本的寫法保留在後面，簡體輸入仍然搜得到
const toTw = OpenCC.Converter({ from: "cn", to: "tw" });

const dir = process.argv[2];
if (!dir) throw new Error("需要 GeoNames 目錄路徑");
const admin1 = new Map<string, string>();
for (const line of readFileSync(join(dir, "admin1CodesASCII.txt"), "utf8").split("\n")) {
  const [code, name] = line.split("\t");
  if (code && name) admin1.set(code, name);
}
const cjk = /[㐀-鿿]/;

// GeoNames 有約四分之一的中國城市沒有中文名（例如江油）。用中國行政區劃資料（省、地級、縣級名稱，
// 來源 github.com/modood/Administrative-divisions-of-China，WTFPL）依拼音對上，再轉成臺灣用字補進去。
const norm = (s: string) => s.toLowerCase().replace(/[üǖ]/g, "u").replace(/v/g, "u").replace(/[^a-z]/g, "");
const py = (zh: string) => norm(pinyin(zh, { toneType: "none", type: "array", v: true }).join(""));
const SUFFIX = /(特別行政區|自治縣|自治州|自治旗|地區|市|縣|县|区|區|盟|旗)$/;
type Cand = { zh: string; prov: string };
const byPinyin = new Map<string, Cand[]>();
{
  const tree = JSON.parse(readFileSync(join(import.meta.dir, "data/cn-divisions.json"), "utf8")) as Record<string, Record<string, string[]>>;
  const add = (zh: string, prov: string) => {
    const bare = zh.replace(SUFFIX, "");
    for (const form of new Set([zh, bare.length >= 2 ? bare : zh])) {
      const k = py(form);
      const list = byPinyin.get(k) ?? [];
      if (!list.some((c) => c.zh === zh)) list.push({ zh, prov: py(prov.replace(SUFFIX, "").replace(/(壮族|回族|维吾尔|维吾尔自治|自治)$/, "")) });
      byPinyin.set(k, list);
    }
  };
  for (const [prov, cities] of Object.entries(tree)) {
    add(prov, prov);
    for (const [city, areas] of Object.entries(cities)) {
      if (!/^(市辖区|县|省直辖县级行政区划|自治区直辖县级行政区划)$/.test(city)) add(city, prov);
      for (const a of areas) add(a, prov);
    }
  }
}
let filled = 0;
// GeoNames 的英文名常帶 "District"、"City"、"County" 或 ", 省" 之類的尾巴，先去掉再比對
const tidy = (a: string) => a.replace(/,.*$/, "").replace(/\b(district|city|county|autonomous|banner|prefecture|municipality|shi|xian|qu)\b/gi, "").trim();
function fillCn(ascii: string, region: string): string[] {
  const cands = byPinyin.get(norm(ascii)) ?? byPinyin.get(norm(tidy(ascii))) ?? [];
  if (!cands.length) return [];
  const rp = norm(region);
  const inProv = cands.filter((c) => c.prov && (rp.includes(c.prov) || c.prov.includes(rp)));
  const pick = inProv.length ? inProv : cands.length === 1 ? cands : [];
  // 省級與市級同名時（例如重慶）取較短的那個，其餘有歧義就不猜
  const uniq = [...new Set(pick.map((c) => c.zh))];
  return uniq.length === 1 ? uniq : [];
}
const out: string[] = [];
for (const line of readFileSync(join(dir, "cities15000.txt"), "utf8").split("\n")) {
  const f = line.split("\t");
  if (f.length < 18) continue;
  const [id, name, ascii, alt, lat, lon] = [f[0], f[1], f[2], f[3], f[4], f[5]];
  const country = f[8], a1 = f[10], pop = f[14], tz = f[17];
  if (!tz) continue;
  let raw = alt.split(",").filter((s) => cjk.test(s) && s.length <= 12);
  if (raw.length === 0 && country === "CN") {
    raw = fillCn(ascii, admin1.get(`${country}.${a1}`) ?? "");
    if (raw.length) filled++;
  }
  const zh = [...new Set([...raw.map(toTw), ...raw])].slice(0, 8);
  const region = admin1.get(`${country}.${a1}`) ?? "";
  const clean = (s: string) => s.replace(/[\t\n|]/g, " ");
  out.push([id, clean(name), clean(ascii), zh.map(clean).join("|"), country, clean(region),
    Number(lat).toFixed(4), Number(lon).toFixed(4), pop, tz].join("\t"));
}
writeFileSync(join(import.meta.dir, "../src-tauri/resources/cities.tsv"), out.join("\n") + "\n");
console.log(`寫出 ${out.length} 筆城市，補上中文名 ${filled} 筆`);
