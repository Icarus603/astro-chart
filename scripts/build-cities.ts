// 將 GeoNames cities15000 + admin1 轉成精簡 TSV，供 Rust 端離線搜尋。
// 用法：bun scripts/build-cities.ts <geonames 目錄>
// 資料來源：GeoNames (https://www.geonames.org)，CC BY 4.0
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import * as OpenCC from "opencc-js";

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
const out: string[] = [];
for (const line of readFileSync(join(dir, "cities15000.txt"), "utf8").split("\n")) {
  const f = line.split("\t");
  if (f.length < 18) continue;
  const [id, name, ascii, alt, lat, lon] = [f[0], f[1], f[2], f[3], f[4], f[5]];
  const country = f[8], a1 = f[10], pop = f[14], tz = f[17];
  if (!tz) continue;
  const raw = alt.split(",").filter((s) => cjk.test(s) && s.length <= 12);
  const zh = [...new Set([...raw.map(toTw), ...raw])].slice(0, 8);
  const region = admin1.get(`${country}.${a1}`) ?? "";
  const clean = (s: string) => s.replace(/[\t\n|]/g, " ");
  out.push([id, clean(name), clean(ascii), zh.map(clean).join("|"), country, clean(region),
    Number(lat).toFixed(4), Number(lon).toFixed(4), pop, tz].join("\t"));
}
writeFileSync(join(import.meta.dir, "../src-tauri/resources/cities.tsv"), out.join("\n") + "\n");
console.log(`寫出 ${out.length} 筆城市`);
