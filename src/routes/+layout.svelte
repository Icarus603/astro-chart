<script lang="ts">
  import "../app.css";
  import { onMount } from "svelte";
  import { goto } from "$app/navigation";
  import { page } from "$app/state";
  import { listen } from "@tauri-apps/api/event";
  import { getCurrentWebview } from "@tauri-apps/api/webview";
  import { WebviewWindow } from "@tauri-apps/api/webviewWindow";
  import { app } from "$lib/state.svelte";
  import { api } from "$lib/api";
  import { importPeopleText } from "$lib/io";
  import { printDoc } from "$lib/print";
  import { updater } from "$lib/updater.svelte";
  import { exportCurrentChart } from "$lib/exporter";
  import Icon from "$lib/components/Icon.svelte";
  import PersonSwitcher from "$lib/components/PersonSwitcher.svelte";

  let { children } = $props();

  // 依用途分組：同組的頁面在導覽中靠在一起
  const groups: { title: string; items: [string, string, string][] }[] = [
    { title: "", items: [["/", "今日天空", "today"], ["/people", "人物庫", "people"]] },
    { title: "本命", items: [["/chart", "星盤", "chart"], ["/report", "解讀報告", "report"], ["/ask", "問答", "ask"], ["/ai", "AI 對話", "ai"]] },
    { title: "預測", items: [["/timeline", "行運時間軸", "timeline"], ["/forecast", "推運與回歸", "forecast"], ["/calendar", "天象日曆", "calendar"]] },
    { title: "關係與工具", items: [["/relations", "關係", "relations"], ["/tools", "擇時與校正", "tools"]] },
    { title: "學習", items: [["/guide", "新手導讀", "guide"], ["/encyclopedia", "百科", "encyclopedia"]] },
  ];

  onMount(() => {
    app.load().then(() => {
      updater.init();
      // 啟動後稍等一下再靜默檢查，不搶開機的運算
      if (app.settings.autoUpdate) setTimeout(() => updater.check(true), 6000);
    });
    const un: (() => void)[] = [];
    listen<string>("menu", async (e) => {
      const id = e.payload;
      if (id === "new-person") goto("/people?new=1");
      else if (id === "go-today") goto("/");
      else if (id === "go-people") goto("/people");
      else if (id === "go-calendar") goto("/calendar");
      else if (id === "print") printDoc();
      else if (id === "export-chart") exportCurrentChart();
      else if (id === "new-window") {
        const label = `chart-${Date.now()}`;
        new WebviewWindow(label, {
          url: `/chart?id=${app.currentId ?? ""}`,
          title: "星盤",
          width: 1200,
          height: 860,
          titleBarStyle: "overlay",
          hiddenTitle: true,
          backgroundColor: "#07090f",
        });
      }
    }).then((u) => un.push(u));
    getCurrentWebview()
      .onDragDropEvent(async (ev) => {
        if (ev.payload.type !== "drop") return;
        for (const path of ev.payload.paths) {
          try {
            const text = await api.readTextFile(path);
            const n = await importPeopleText(text, path);
            app.notify(`已匯入 ${n} 位人物`);
          } catch (e) {
            app.notify(`匯入失敗：${e}`, "error");
          }
        }
      })
      .then((u) => un.push(u));
    return () => un.forEach((f) => f());
  });

  const active = (href: string) => (href === "/" ? page.url.pathname === "/" : page.url.pathname.startsWith(href));
</script>

<div class="shell">
  <div class="drag" data-tauri-drag-region></div>
  <nav class="side no-print">
    <div class="brand" data-tauri-drag-region>
      <div class="logo display">星盤</div>
      <div class="logo-en">Astro Studio</div>
    </div>
    <PersonSwitcher />
    <div class="navlist">
      {#each groups as g (g.title)}
        <ul>
          {#if g.title}<li class="group">{g.title}</li>{/if}
          {#each g.items as [href, label, icon] (href)}
            <li>
              <a {href} class:on={active(href)} aria-current={active(href) ? "page" : undefined}>
                <Icon name={icon} />{label}
              </a>
            </li>
          {/each}
        </ul>
      {/each}
    </div>
    <div class="foot">
      <a href="/settings" class:on={active("/settings")}><Icon name="settings" />設定</a>
      {#if updater.status === "available" || updater.status === "downloading" || updater.status === "ready"}
        <button class="upd" onclick={() => (updater.status === "ready" ? updater.restart() : updater.status === "available" ? updater.install() : null)}>
          {#if updater.status === "available"}有新版 {updater.latest}，點此更新{:else if updater.status === "downloading"}下載中 {Math.round(updater.progress * 100)}%{:else}更新完成，點此重新啟動{/if}
        </button>
      {/if}
      <div class="tiny muted">資料只存在這台電腦</div>
    </div>
  </nav>
  <main>
    {#if app.loaded}
      {@render children()}
    {:else}
      <div class="empty"><span class="spinner"></span></div>
    {/if}
  </main>
  {#if app.toast}
    <div class="toast fade-in" class:error={app.toast.kind === "error"}>{app.toast.text}</div>
  {/if}
</div>

<style>
  .shell { display: flex; height: 100vh; overflow: hidden; }
  .drag { position: fixed; top: 0; left: 0; right: 0; height: 28px; z-index: 10; }
  nav.side {
    width: 264px; flex-shrink: 0; padding: var(--top) 20px 14px; display: flex; flex-direction: column; gap: 16px; overflow-y: auto;
    border-right: 1px solid var(--line); background: rgba(4, 6, 11, .6);
  }
  .brand { padding: 0 12px; display: flex; align-items: baseline; gap: 12px; }
  .logo { font-size: var(--d-1); --stroke: 0; color: var(--gold-2); letter-spacing: -0.02em; line-height: 1.2; margin: 0; white-space: nowrap; flex-shrink: 0; }
  .logo-en { font-family: var(--display); font-size: 15px; color: var(--gold-dim); line-height: 1; white-space: nowrap; }
  .navlist { display: flex; flex-direction: column; gap: 10px; }
  ul { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 1px; }
  .group { font-size: var(--fs-note); color: var(--slate); letter-spacing: .12em; padding: 0 12px 2px; line-height: 1.5; }
  a { display: flex; align-items: center; gap: 12px; height: 32px; padding: 0 12px; border-radius: 6px; color: var(--text-2); font-size: var(--fs-ui); line-height: 1; }
  a :global(.icon) { color: var(--gold-dim); transition: color .15s; }
  a:hover { color: var(--gold-2); background: rgba(212, 178, 106, .06); }
  a:hover :global(.icon), a.on :global(.icon) { color: var(--gold); }
  a.on { color: var(--gold-2); background: rgba(212, 178, 106, .12); }
  .foot { margin-top: auto; display: flex; flex-direction: column; gap: 4px; }
  .foot .tiny { padding: 0 12px; color: var(--slate); }
  main { flex: 1; overflow-y: auto; position: relative; }
  .upd { height: 32px; margin-bottom: 8px; border-radius: 16px; font-size: var(--fs-note); color: var(--gold-2); background: rgba(212, 178, 106, .12); border: 1px solid var(--gold-dim); }
  .toast {
    position: fixed; bottom: 24px; right: 24px; z-index: 100; padding: 12px 18px; border-radius: 8px; font-size: 14px;
    background: var(--bg-4); border: 1px solid var(--gold-dim); color: var(--gold-2); max-width: 420px;
  }
  .toast.error { border-color: var(--danger); color: var(--danger); }
</style>
