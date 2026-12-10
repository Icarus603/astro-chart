<script lang="ts">
  import { api } from "$lib/api";
  import { app, newId, snap } from "$lib/state.svelte";
  import type { City, Person, TimeResolution } from "$lib/types";
  import CitySearch from "./CitySearch.svelte";

  let { person = null, onsaved, oncancel }: { person?: Person | null; onsaved?: (p: Person) => void; oncancel?: () => void } = $props();

  function blank(): Person {
    const now = new Date().toISOString();
    return {
      id: newId(), name: "", tags: [], note: "", self: app.people.length === 0,
      birth: { year: 1995, month: 1, day: 1, hour: 12, minute: 0, second: 0, timePrecision: "exact", lat: app.settings.home.lat, lon: app.settings.home.lon, tz: app.settings.home.tz, offsetMinutes: null, lmt: false },
      place: { name: app.settings.home.name, country: "", region: "" },
      createdAt: now, updatedAt: now,
    };
  }

  // 表單只在開啟時讀一次初始值；切換編輯對象時父層會重新建立元件
  // svelte-ignore state_referenced_locally
  let p = $state<Person>(person ? snap(person) : blank());
  let dateStr = $state(`${String(p.birth.year).padStart(4, "0")}-${String(p.birth.month).padStart(2, "0")}-${String(p.birth.day).padStart(2, "0")}`);
  let timeStr = $state(`${String(p.birth.hour).padStart(2, "0")}:${String(p.birth.minute).padStart(2, "0")}`);
  // 1582-10-15 以前，各資料來源用的曆法不一致，需要讓使用者選
  const beforeReform = $derived(!!dateStr && dateStr < "1582-10-15");
  let tzMode = $state<"auto" | "manual" | "lmt">(p.birth.offsetMinutes != null ? "manual" : p.birth.lmt ? "lmt" : "auto");
  let manualOffset = $state(p.birth.offsetMinutes != null ? p.birth.offsetMinutes / 60 : 8);
  let tagText = $state(p.tags.join("、"));
  let resolved = $state<TimeResolution | null>(null);
  let error = $state("");
  let timezones = $state<string[]>([]);
  api.listTimezones().then((t) => (timezones = t));

  const TAGS = ["自己", "家人", "伴侶", "朋友", "同事", "名人", "客戶"];

  function sync() {
    const [y, m, d] = dateStr.split("-").map(Number);
    const [hh, mm] = timeStr.split(":").map(Number);
    p.birth.year = y; p.birth.month = m; p.birth.day = d;
    p.birth.hour = hh || 0; p.birth.minute = mm || 0;
    p.birth.offsetMinutes = tzMode === "manual" ? Math.round(manualOffset * 60) : null;
    p.birth.lmt = tzMode === "lmt";
  }

  $effect(() => {
    // 任何輸入變動都重新換算，顯示給使用者確認
    void [dateStr, timeStr, tzMode, manualOffset, p.birth.tz, p.birth.lat, p.birth.lon, p.birth.timePrecision];
    sync();
    if (!dateStr) return;
    api.resolveTime(snap(p.birth)).then((r) => { resolved = r; error = ""; }).catch((e) => { resolved = null; error = String(e); });
  });

  function pickCity(c: City) {
    p.birth.lat = c.lat; p.birth.lon = c.lon; p.birth.tz = c.tz;
    p.place = { name: c.zh[0] ?? c.name, country: c.country, region: c.region };
  }
  async function coordsChanged() {
    const c = await api.nearestCity(p.birth.lat, p.birth.lon);
    if (c && tzMode === "auto") p.birth.tz = c.tz;
  }
  function toggleTag(t: string) {
    const list = tagText.split(/[、,，\s]+/).filter(Boolean);
    tagText = (list.includes(t) ? list.filter((x) => x !== t) : [...list, t]).join("、");
  }

  async function submit(e: Event) {
    e.preventDefault();
    sync();
    if (!p.name.trim()) { error = "請填寫名字"; return; }
    if (!resolved) { error = error || "時間換算失敗，請檢查日期與時區"; return; }
    p.tags = tagText.split(/[、,，\s]+/).filter(Boolean);
    await app.upsert(snap(p));
    app.notify(`已儲存 ${p.name}`);
    onsaved?.(p);
  }
  const fmtOff = (m: number) => `UTC${m >= 0 ? "+" : "−"}${Math.floor(Math.abs(m) / 60)}${Math.abs(m) % 60 ? ":" + String(Math.round(Math.abs(m) % 60)).padStart(2, "0") : ""}`;
</script>

<form class="col" onsubmit={submit}>
  <div class="grid2">
    <label class="field">名字<input bind:value={p.name} placeholder="怎麼稱呼" /></label>
    <label class="field">標籤（以頓號分隔）<input bind:value={tagText} placeholder="家人、朋友" /></label>
  </div>
  <div class="row wrap">
    {#each TAGS as t (t)}
      <button type="button" class="chip" class:on={tagText.includes(t)} onclick={() => toggleTag(t)}>{t}</button>
    {/each}
    <label class="row small dim" style="margin-left:auto"><input type="checkbox" bind:checked={p.self} /> 這是我自己的盤</label>
  </div>

  <div class="grid3">
    <div style="display:flex;flex-direction:column;gap:8px">
      <label class="field">出生日期<input type="date" bind:value={dateStr} min="0100-01-01" max="2399-12-31" /></label>
      {#if beforeReform}
        <div class="row small" style="gap:6px;flex-wrap:wrap">
          <span class="dim">曆法</span>
          <button type="button" class="chip" class:on={!p.birth.gregorian} onclick={() => (p.birth.gregorian = false)}>儒略曆（歷史文獻）</button>
          <button type="button" class="chip" class:on={!!p.birth.gregorian} onclick={() => (p.birth.gregorian = true)}>格里曆（推算）</button>
        </div>
      {/if}
    </div>
    <label class="field">出生時間<input type="time" bind:value={timeStr} disabled={p.birth.timePrecision === "unknown"} /></label>
    <label class="field">時間精確度
      <select bind:value={p.birth.timePrecision}>
        <option value="exact">精確（出生證明）</option>
        <option value="approx">大約（前後一小時內）</option>
        <option value="unknown">不知道</option>
      </select>
    </label>
  </div>

  <label class="field">出生地點
    <CitySearch onpick={pickCity} />
  </label>
  <div class="row small">
    <span class="gold">{p.place.name || "（未選擇）"}</span>
    <span class="muted">{p.place.region}</span>
    <span class="spacer"></span>
    <label class="row tiny muted">緯度 <input type="number" step="0.0001" bind:value={p.birth.lat} onchange={coordsChanged} style="width:110px" /></label>
    <label class="row tiny muted">經度 <input type="number" step="0.0001" bind:value={p.birth.lon} onchange={coordsChanged} style="width:110px" /></label>
  </div>

  <div class="card flat col" style="gap:10px">
    <div class="row wrap small">
      <span class="muted">時區：</span>
      <button type="button" class="chip" class:on={tzMode === "auto"} onclick={() => (tzMode = "auto")}>依地點自動（含夏令時）</button>
      <button type="button" class="chip" class:on={tzMode === "manual"} onclick={() => (tzMode = "manual")}>手動時差</button>
      <button type="button" class="chip" class:on={tzMode === "lmt"} onclick={() => (tzMode = "lmt")}>地方平時</button>
    </div>
    {#if tzMode === "auto"}
      <select bind:value={p.birth.tz}>
        {#each timezones as t (t)}<option value={t}>{t}</option>{/each}
      </select>
    {:else if tzMode === "manual"}
      <label class="row small">UTC 時差（小時，可填 8 或 5.5）<input type="number" step="0.25" bind:value={manualOffset} style="width:90px" /></label>
    {:else}
      <p class="small muted">依出生地經度計算當地平太陽時，常用於 1900 年前後尚未統一時區的出生紀錄。</p>
    {/if}
    {#if resolved}
      <div class="small">
        換算結果：<span class="gold">{fmtOff(resolved.offsetMinutes)}</span>{resolved.dst ? "（夏令時）" : ""}，
        世界時 <span class="gold">{resolved.utc}</span>
      </div>
      {#each resolved.warnings as w (w)}<div class="small" style="color:var(--tense)">※ {w}</div>{/each}
    {/if}
  </div>

  <label class="field">備註<textarea bind:value={p.note} placeholder="資料來源、可信度或其他筆記"></textarea></label>
  {#if error}<div class="small" style="color:var(--danger)">{error}</div>{/if}
  <div class="row">
    <span class="spacer"></span>
    {#if oncancel}<button type="button" class="ghost" onclick={oncancel}>取消</button>{/if}
    <button type="submit" class="primary">儲存</button>
  </div>
</form>
