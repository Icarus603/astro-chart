// 列印／存成 PDF：macOS 以視窗標題當預設檔名，所以列印前先把標題換成「誰的什麼」，印完再換回來。
import { getCurrentWindow } from "@tauri-apps/api/window";
import { api } from "./api";
import { app } from "./state.svelte";

const safe = (s: string) => s.replace(/[\\/:*?"<>|]/g, "－").trim();

export async function printDoc() {
  const title = safe(app.printTitle ?? (app.current ? `${app.current.name}的星盤` : "星盤"));
  const prevDoc = document.title;
  const win = getCurrentWindow();
  const prevWin = await win.title().catch(() => "星盤");
  document.title = title;
  await win.setTitle(title).catch(() => {});
  try {
    await api.printPage();
  } finally {
    setTimeout(() => {
      document.title = prevDoc;
      win.setTitle(prevWin).catch(() => {});
    }, 1500);
  }
}
