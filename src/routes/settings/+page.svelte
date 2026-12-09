<script lang="ts">
  import { app, defaultChartSettings } from "$lib/state.svelte";
  import { api } from "$lib/api";
  import { runAi } from "$lib/ai";
  import { HOUSE_SYSTEMS, AYANAMSAS, ASPECT_NAMES, BODY_NAMES } from "$lib/labels";
  import { updater } from "$lib/updater.svelte";
  import { onMount } from "svelte";
  import CitySearch from "$lib/components/CitySearch.svelte";

  const s = app.settings;
  let saved = $state(false);
  let aiStatus = $state<{ found: boolean; path: string | null; version: string | null } | null>(null);
  let testing = $state(false);
  let testResult = $state("");
  onMount(() => { updater.init(); });
  const EXTRAS = ["chiron", "node", "lilith", "ceres", "pallas", "juno", "vesta", "fortune", "vertex"];

  async function save() {
    await app.saveSettings();
    saved = true;
    setTimeout(() => (saved = false), 1500);
  }
  function toggleExtra(k: string) {
    s.chart.extras = s.chart.extras.includes(k) ? s.chart.extras.filter((x) => x !== k) : [...s.chart.extras, k];
    save();
  }
  async function checkAi() {
    aiStatus = await api.aiStatus(s.ai.cliPath || null);
  }
  async function testAi() {
    testing = true;
    testResult = "";
    await runAi("請只回覆「連線成功」四個字。", (r) => {
      if (r.status === "done") { testResult = `成功：${r.text.trim()}`; testing = false; }
      if (r.status === "error") { testResult = `失敗：${r.error}`; testing = false; }
    });
  }
  async function enableAi(on: boolean) {
    s.ai.enabled = on;
    if (on) s.ai.acknowledged = true;
    await save();
    if (on) checkAi();
  }
  $effect(() => { if (s.ai.enabled && !aiStatus) checkAi(); });
</script>

<div class="page settings">
  <div class="page-head">
    <div>
      <h1>設定</h1>
      <span class="en">Settings</span>
    </div>
    <span class="spacer"></span>
    {#if saved}<span class="small gold">已儲存</span>{/if}
  </div>

  <section>
    <h3>所在地</h3>
    <p class="small muted">「今日天空」與擇時預設使用這個地點。目前：<span class="gold">{s.home.name}</span>（{s.home.lat.toFixed(2)}, {s.home.lon.toFixed(2)}，{s.home.tz}）</p>
    <CitySearch onpick={(c) => { s.home = { name: c.zh[0] ?? c.name, lat: c.lat, lon: c.lon, tz: c.tz }; save(); }} />
  </section>

  <section>
    <h3>星盤計算</h3>
    <div class="grid3">
      <label class="field">宮位制
        <select bind:value={s.chart.houseSystem} onchange={save}>{#each HOUSE_SYSTEMS as [k, l] (k)}<option value={k}>{l}</option>{/each}</select>
      </label>
      <label class="field">黃道
        <select bind:value={s.chart.zodiac} onchange={save}><option value="tropical">回歸黃道（西洋）</option><option value="sidereal">恆星黃道</option></select>
      </label>
      {#if s.chart.zodiac === "sidereal"}
        <label class="field">歲差
          <select bind:value={s.chart.ayanamsa} onchange={save}>{#each AYANAMSAS as [k, l] (k)}<option value={k}>{l}</option>{/each}</select>
        </label>
      {/if}
      <label class="field">月交點
        <select bind:value={s.chart.nodeType} onchange={save}><option value="true">真交點</option><option value="mean">平均交點</option></select>
      </label>
      <label class="field">莉莉絲
        <select bind:value={s.chart.lilithType} onchange={save}><option value="mean">平均黑月</option><option value="true">真黑月</option></select>
      </label>
      <label class="field">守護星
        <select bind:value={s.chart.modernRulers} onchange={save}><option value={true}>現代（含外行星）</option><option value={false}>傳統（七顆行星）</option></select>
      </label>
    </div>
    <div>
      <div class="small muted" style="margin-bottom:6px">顯示的小行星與虛點</div>
      <div class="row wrap">{#each EXTRAS as k (k)}<button class="chip" class:on={s.chart.extras.includes(k)} onclick={() => toggleExtra(k)}>{BODY_NAMES[k]}</button>{/each}</div>
    </div>
  </section>

  <section>
    <h3>相位與容許度</h3>
    {#each s.chart.aspects as a (a.key)}
      <div class="asp">
        <label class="row small"><input type="checkbox" bind:checked={a.enabled} onchange={save} /> {ASPECT_NAMES[a.key]}</label>
        <input type="range" min="0.5" max="12" step="0.5" bind:value={a.orb} onchange={save} disabled={!a.enabled} />
        <span class="small gold">{a.orb}°</span>
      </div>
    {/each}
    <div class="asp">
      <span class="small">行運容許度</span>
      <input type="range" min="0.5" max="3" step="0.5" bind:value={s.transitOrb} onchange={save} />
      <span class="small gold">{s.transitOrb}°</span>
    </div>
    <label class="row small"><input type="checkbox" bind:checked={s.showMinorAspects} onchange={save} /> 星盤預設顯示次要相位</label>
    <button class="ghost" style="align-self:flex-start" onclick={() => { s.chart = defaultChartSettings(); s.transitOrb = 1; save(); }}>恢復預設計算設定</button>
  </section>

  <section class="ai" class:on={s.ai.enabled}>
    <div class="row">
      <h3 style="margin:0">AI 解讀（選配）</h3>
      <span class="spacer"></span>
      <button class="toggle" class:on={s.ai.enabled} role="switch" aria-checked={s.ai.enabled} onclick={() => enableAi(!s.ai.enabled)}>
        <span class="knob"></span><span class="tl">{s.ai.enabled ? "已開啟" : "已關閉"}</span>
      </button>
    </div>
    <p class="small dim">預設關閉。開啟後，側邊欄會出現「AI 對話」，可以直接和 Claude 聊，它看得到你選擇讓它知道的人物資料與星盤。App 平常的解讀全部是本機規則生成，不需要 AI。</p>
    <ul class="small dim notice">
      <li>會呼叫這台電腦上的 <span class="gold">Claude Code</span>（<code>claude -p</code>），不需要 API key。</li>
      <li>每次使用會消耗你自己的 Claude 訂閱額度。</li>
      <li>你在 AI 對話中勾選的人物（名字、備註、標籤、星盤，以及你勾選時的出生日期與地點、未來一年行運）和你說的話，會送到 Anthropic 處理。沒勾選的人物不會送出。</li>
      <li>Claude Code 會把對話紀錄存在這台電腦的 <code>~/.claude/projects/</code>，其中包含你送出的人物資料與星盤；不需要時可自行刪除。</li>
      <li>AI 只負責整合與改寫：位置與相位由 App 計算後交給它。它只有唯讀的檔案工具（Read、Grep、Glob），而且只能碰 App 為它準備的對話記憶資料夾；不能寫入、不能執行指令、不能上網，也不載入你自己的 MCP 與設定。</li>
    </ul>
    {#if s.ai.enabled}
      <div class="grid2">
        <label class="field">模型（留空則用 Claude Code 預設）<input bind:value={s.ai.model} onchange={save} placeholder="例如 sonnet、opus" /></label>
        <label class="field">claude 執行檔路徑（留空則自動尋找）<input bind:value={s.ai.cliPath} onchange={() => { save(); checkAi(); }} placeholder="~/.local/bin/claude" /></label>
      </div>
      <div class="row">
        {#if aiStatus}
          {#if aiStatus.found}<span class="small" style="color:var(--ok)">找到 Claude Code：{aiStatus.version}（{aiStatus.path}）</span>
          {:else}<span class="small" style="color:var(--danger)">找不到 claude 指令，請確認已安裝 Claude Code 或填寫路徑。</span>{/if}
        {/if}
        <span class="spacer"></span>
        <button class="ghost" onclick={checkAi}>重新偵測</button>
        <button onclick={testAi} disabled={testing || !aiStatus?.found}>{testing ? "測試中…" : "測試連線"}</button>
      </div>
      {#if testResult}<p class="small">{testResult}</p>{/if}
    {/if}
  </section>

  <section>
    <h3>更新</h3>
    <p class="small dim">目前版本 <span class="gold">{updater.current || "—"}</span>。更新從 GitHub 的 Release 下載，並用內建的公鑰驗證簽章，通過才會安裝。檢查更新只會連到 github.com，不會送出任何出生資料。</p>
    <label class="row small"><input type="checkbox" bind:checked={s.autoUpdate} onchange={save} /> 啟動時自動檢查更新</label>
    <div class="row">
      {#if updater.status === "available"}
        <button class="btn primary" onclick={() => updater.install()}>下載並安裝 {updater.latest}</button>
      {:else if updater.status === "downloading"}
        <span class="small gold">下載中 {Math.round(updater.progress * 100)}%</span>
      {:else if updater.status === "ready"}
        <button class="btn primary" onclick={() => updater.restart()}>重新啟動以完成更新</button>
      {:else}
        <button class="ghost" disabled={updater.status === "checking"} onclick={() => updater.check()}>{updater.status === "checking" ? "檢查中…" : "檢查更新"}</button>
      {/if}
      {#if updater.status === "uptodate"}<span class="small" style="color:var(--ok)">已是最新版</span>{/if}
      {#if updater.status === "error"}<span class="small" style="color:var(--danger)">檢查失敗：{updater.error}</span>{/if}
    </div>
    {#if updater.status === "available" && updater.notes}<p class="small dim" style="white-space:pre-line">{updater.notes}</p>{/if}
  </section>

  <section>
    <h3>資料</h3>
    <p class="small dim">人物庫與設定以 JSON 存在本機的 App 資料夾，每次儲存前會保留上一版（.bak）。可以在人物庫頁匯出或匯入備份，也可以直接把 JSON、CSV 檔拖進視窗匯入。</p>
    <p class="small muted">CSV 欄位：name, date (YYYY-MM-DD), time (HH:MM，可空白), lat, lon, tz, place, tags</p>
  </section>

  <section>
    <h3>關於</h3>
    <p class="small dim">星曆計算：Swiss Ephemeris 2.10（© Astrodienst AG，AGPL）。城市資料：GeoNames（CC BY 4.0）。所有解讀文本為原創，由規則組合，僅供自我探索參考，不構成醫療、法律或財務建議。</p>
  </section>
</div>

<style>
  .settings { max-width: 960px; }
  section { display: flex; flex-direction: column; gap: 16px; padding: 32px 0; border-top: 1px solid var(--line); }
  section:first-of-type { border-top: 0; padding-top: 0; }
  section h3 { margin: 0; }
  .asp { display: grid; grid-template-columns: 180px 1fr 56px; gap: 16px; align-items: center; }
  .asp label { display: flex; align-items: center; gap: 10px; }
  .asp .gold { text-align: right; font-variant-numeric: tabular-nums; }
  .ai.on h3 { color: var(--gold-2); }
  .notice { margin: 0; padding-left: 20px; line-height: 1.95; color: var(--text-2); }
  .toggle { min-height: 0; height: 30px; padding: 0 12px 0 4px; border-radius: 15px; gap: 10px; border-color: var(--line-2); }
  .knob { width: 22px; height: 22px; border-radius: 50%; background: var(--slate); transition: transform .3s cubic-bezier(.32,.72,0,1), background .2s; }
  .toggle.on { border-color: var(--gold); background: rgba(212,178,106,.15); }
  .toggle.on .knob { background: var(--gold); }
  .tl { font-size: var(--fs-small); }
  code { font-size: var(--fs-small); color: var(--gold-2); }
</style>
