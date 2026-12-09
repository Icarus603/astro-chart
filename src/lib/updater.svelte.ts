// 自動更新：從 GitHub Release 的 latest.json 檢查新版，下載後以簽章驗證再安裝。
import { check, type Update } from "@tauri-apps/plugin-updater";
import { relaunch } from "@tauri-apps/plugin-process";
import { getVersion } from "@tauri-apps/api/app";

type Status = "idle" | "checking" | "uptodate" | "available" | "downloading" | "ready" | "error";

class Updater {
  status = $state<Status>("idle");
  current = $state("");
  latest = $state("");
  notes = $state("");
  progress = $state(0);
  error = $state("");
  private handle: Update | null = null;

  async init() {
    this.current = await getVersion().catch(() => "");
  }

  async check(silent = false) {
    if (this.status === "checking" || this.status === "downloading") return;
    this.status = "checking";
    this.error = "";
    try {
      const u = await check();
      if (u) {
        this.handle = u;
        this.latest = u.version;
        this.notes = u.body ?? "";
        this.status = "available";
      } else {
        this.status = "uptodate";
      }
    } catch (e) {
      this.status = silent ? "idle" : "error";
      this.error = String(e);
    }
  }

  async install() {
    if (!this.handle) return;
    this.status = "downloading";
    this.progress = 0;
    let total = 0, got = 0;
    try {
      await this.handle.downloadAndInstall((ev) => {
        if (ev.event === "Started") total = ev.data.contentLength ?? 0;
        else if (ev.event === "Progress") { got += ev.data.chunkLength; if (total) this.progress = got / total; }
        else if (ev.event === "Finished") this.progress = 1;
      });
      this.status = "ready";
    } catch (e) {
      this.status = "error";
      this.error = String(e);
    }
  }

  restart() { return relaunch(); }
}

export const updater = new Updater();
