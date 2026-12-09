// 匯出星盤圖（PNG / SVG）與任意文字檔。
import { save } from "@tauri-apps/plugin-dialog";
import { api } from "./api";
import { app } from "./state.svelte";

export async function saveText(defaultPath: string, text: string, ext: string) {
  const path = await save({ defaultPath, filters: [{ name: ext.toUpperCase(), extensions: [ext] }] });
  if (!path) return false;
  await api.writeFile(path, new TextEncoder().encode(text));
  app.notify("已儲存");
  return true;
}

function inlineSvg(svg: SVGSVGElement): string {
  const clone = svg.cloneNode(true) as SVGSVGElement;
  const cs = getComputedStyle(document.documentElement);
  // 把 CSS 變數換成實際顏色，讓匯出的 SVG 在任何地方都能正確顯示
  let s = new XMLSerializer().serializeToString(clone);
  s = s.replace(/var\((--[\w-]+)\)/g, (_, v) => cs.getPropertyValue(v).trim() || "#d4b26a");
  if (!s.includes("xmlns=")) s = s.replace("<svg", '<svg xmlns="http://www.w3.org/2000/svg"');
  return s;
}

export async function exportCurrentChart(name = "星盤") {
  const svg = document.querySelector("svg.wheel") as SVGSVGElement | null;
  if (!svg) {
    app.notify("這一頁沒有星盤圖可以匯出", "error");
    return;
  }
  const path = await save({
    defaultPath: `${name}.png`,
    filters: [{ name: "PNG 圖片", extensions: ["png"] }, { name: "SVG 向量圖", extensions: ["svg"] }],
  });
  if (!path) return;
  const text = inlineSvg(svg);
  if (path.toLowerCase().endsWith(".svg")) {
    await api.writeFile(path, new TextEncoder().encode(text));
  } else {
    const size = 2000;
    const img = new Image();
    const url = URL.createObjectURL(new Blob([text], { type: "image/svg+xml" }));
    await new Promise<void>((res, rej) => {
      img.onload = () => res();
      img.onerror = () => rej(new Error("圖片轉換失敗"));
      img.src = url;
    });
    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "#0a0f1f";
    ctx.fillRect(0, 0, size, size);
    ctx.drawImage(img, 0, 0, size, size);
    URL.revokeObjectURL(url);
    const blob: Blob = await new Promise((r) => canvas.toBlob((b) => r(b!), "image/png"));
    await api.writeFile(path, new Uint8Array(await blob.arrayBuffer()));
  }
  app.notify("星盤圖已匯出");
}
