<script lang="ts">
  import { app, snap } from "$lib/state.svelte";
  import { api, dateToJd } from "$lib/api";
  import { SIGN_NAMES, fmtDeg, BODY_NAMES, ASPECT_NAMES } from "$lib/labels";
  import Segmented from "$lib/components/Segmented.svelte";
  import Icon from "$lib/components/Icon.svelte";
  import { fly } from "svelte/transition";
  import { cubicOut } from "svelte/easing";
  import CitySearch from "$lib/components/CitySearch.svelte";
  import type { ElectionWindow, RectifyCandidate } from "$lib/types";

  let tab = $state<"elect" | "rectify">("elect");

  // ── 擇時 ──
  const CONDS: [string, string, string][] = [
    ["moonNotVoid", "月亮不空亡", "傳統擇時最重要的條件：空亡期間開始的事容易無疾而終。"],
    ["moonWaxing", "月亮漸盈", "從新月到滿月，適合開始與成長的事。"],
    ["moonNotDebilitated", "月亮不在天蠍、摩羯", "月亮在落陷與失勢的星座時，情緒與結果較不安穩。"],
    ["moonNotCombust", "月亮不靠近太陽", "月亮在太陽前後 12° 內（新月前後），能量較弱。"],
    ["moonApplyingBenefic", "月亮入相金星或木星", "月亮正要與吉星形成合、六合或三分相。"],
    ["mercuryDirect", "水星順行", "簽約、溝通、買電子產品時特別重要。"],
    ["venusDirect", "金星順行", "感情、婚禮、藝術與美容相關的事。"],
    ["marsDirect", "火星順行", "手術、競賽、開始需要衝勁的事。"],
    ["beneficAngular", "吉星在角宮", "金星或木星在第 1、4、7、10 宮或靠近軸點。"],
    ["noMaleficOnAngles", "凶星不壓軸點", "火星與土星不在軸點 5° 內。"],
    ["ascSign", "指定上升星座", "例如開店希望上升在固定星座以求穩定。"],
  ];
  let conds = $state<Record<string, "off" | "want" | "must">>({ moonNotDebilitated: "off", moonNotCombust: "off", venusDirect: "off", marsDirect: "off", ascSign: "off", moonNotVoid: "must", moonWaxing: "want", moonApplyingBenefic: "want", mercuryDirect: "want", beneficAngular: "want", noMaleficOnAngles: "want" });
  let ascSigns = $state<number[]>([]);
  let from = $state(new Date().toISOString().slice(0, 10));
  let days = $state(30);
  let step = $state(20);
  let place = $state({ name: app.settings.home.name, lat: app.settings.home.lat, lon: app.settings.home.lon });
  let results = $state<ElectionWindow[]>([]);
  let busy = $state(false);
  let error = $state("");

  async function elect() {
    busy = true; error = "";
    try {
      // 起點若是今天，從現在開始找，不列出已經過去的時段
      const start = Math.max(dateToJd(new Date(from + "T00:00:00")), dateToJd(new Date()));
      const conditions = Object.entries(conds).filter(([, v]) => v !== "off").map(([k, v]) => [k, v === "must"] as [string, boolean]);
      results = await api.elect({ startJd: start, endJd: start + days, lat: place.lat, lon: place.lon, stepMinutes: step, conditions, ascSigns: snap(ascSigns) }, snap(app.settings.chart));
    } catch (e) { error = String(e); }
    busy = false;
  }
  const condName = (k: string) => CONDS.find((c) => c[0] === k)?.[1] ?? k;

  // ── 校正 ──
  let fromTime = $state("06:00");
  let toTime = $state("10:00");
  let rStep = $state(4);
  let lifeEvents = $state<{ date: string; label: string }[]>([{ date: "", label: "" }]);
  let candidates = $state<RectifyCandidate[]>([]);
  let open = $state<number | null>(null);
  const LIFE = ["結婚", "搬家", "換工作", "升職", "生小孩", "親人離世", "重大疾病或意外", "畢業", "出國", "分手或離婚"];

  async function rectify() {
    const p = app.current;
    if (!p) return;
    busy = true; error = "";
    const toMin = (s: string) => { const [h, m] = s.split(":").map(Number); return h * 60 + m; };
    try {
      candidates = await api.rectify({ birth: snap(p.birth), fromMinute: toMin(fromTime), toMinute: toMin(toTime), stepMinutes: rStep, events: lifeEvents.filter((e) => e.date && e.label) }, snap(app.settings.chart));
    } catch (e) { error = String(e); }
    busy = false;
  }
  // Rust 端的命中說明用英文鍵名，這裡換成中文
  const zh = (h: string) => h.replace(/\b(conjunction|square|opposition)\b/g, (m) => ASPECT_NAMES[m]).replace(/\b([a-z]+)\b/g, (m) => BODY_NAMES[m] ?? m).replace(/ /g, "");
  const MODES: [string, string][] = [["off", "不考慮"], ["want", "加分"], ["must", "必須"]];
  const local = (iso: string) => new Date(iso).toLocaleString("zh-TW", { month: "numeric", day: "numeric", weekday: "short", hour: "2-digit", minute: "2-digit", hour12: false });
</script>

<div class="page">
  <div class="page-head">
    <div>
      <h1>擇時與校正</h1>
      <span class="en">Electional & Rectification</span>
    </div>
    <span class="spacer"></span>
    <Segmented bind:value={tab} options={[["elect", "擇時：找好時間"], ["rectify", "出生時間校正"]]} />
  </div>
  {#if error}<p class="err">{error}</p>{/if}

  {#key tab}
  <div in:fly={{ y: 14, duration: 420, easing: cubicOut }}>
  {#if tab === "elect"}
    <section class="query">
      <label class="field">從哪天開始<input type="date" bind:value={from} /></label>
      <label class="field">往後幾天<input type="number" min="1" max="92" bind:value={days} /></label>
      <label class="field">取樣間隔（分鐘）<input type="number" min="5" max="120" bind:value={step} /></label>
      <label class="field place">地點：{place.name}<CitySearch placeholder="改用其他城市" onpick={(c) => (place = { name: c.zh[0] ?? c.name, lat: c.lat, lon: c.lon })} /></label>
      <button class="primary go" onclick={elect} disabled={busy}><Icon name="tools" size={16} />{busy ? "搜尋中…" : "搜尋時段"}</button>
    </section>

    <section>
      <h2>條件</h2>
      <p class="lead-note">每個條件可以設成不考慮、加分或必須。「必須」的條件不符合的時段會直接排除。</p>
      <div class="conds">
        {#each CONDS as [k, label, hint] (k)}
          <div class="cond" class:must={conds[k] === "must"} class:want={conds[k] === "want"}>
            <div class="c-text">
              <h3>{label}</h3>
              <p>{hint}</p>
            </div>
            <Segmented small bind:value={conds[k]} options={MODES} />
          </div>
        {/each}
      </div>
      {#if conds.ascSign && conds.ascSign !== "off"}
        <div class="signs">
          <span class="label">希望的上升星座</span>
          <div class="row wrap">{#each SIGN_NAMES as sn, i (sn)}<button class="chip" class:on={ascSigns.includes(i)} onclick={() => (ascSigns = ascSigns.includes(i) ? ascSigns.filter((x) => x !== i) : [...ascSigns, i])}>{sn}</button>{/each}</div>
        </div>
      {/if}
    </section>

    {#if results.length}
      <section>
        <h2>建議時段</h2>
        <div class="results">
          {#each results.slice(0, 30) as w (w.startJd)}
            <article class="win">
              <div class="w-head">
                <h3 class="num">{local(w.start)} 至 {new Date(w.end).toLocaleTimeString("zh-TW", { hour: "2-digit", minute: "2-digit", hour12: false })}</h3>
                <span class="score">{w.score}<small>/{w.total}</small></span>
              </div>
              <p class="w-meta">上升{SIGN_NAMES[w.ascSign]}，月亮在{SIGN_NAMES[w.moonSign]}</p>
              <div class="w-tags">{#each w.met as m (m)}<span class="tag harmonious">{condName(m)}</span>{/each}</div>
            </article>
          {/each}
        </div>
      </section>
    {/if}
  {:else}
    {#if !app.current}
      <p class="dim">請先在側欄選擇一個人物。</p>
    {:else}
      <p class="intro">不確定出生時間時，輸入可能的時間範圍和幾件人生大事。程式會逐一試算每個候選時間，看大事發生時，外行星行運、太陽弧與推運月亮是否觸及上升或天頂。命中越多的時間越值得參考，但最後仍需要你自己判斷。</p>
      <section class="query">
        <label class="field">最早可能<input type="time" bind:value={fromTime} /></label>
        <label class="field">最晚可能<input type="time" bind:value={toTime} /></label>
        <label class="field">間隔（分鐘）<input type="number" min="1" max="60" bind:value={rStep} /></label>
        <span class="place"></span>
        <button class="primary go" onclick={rectify} disabled={busy}>{busy ? "試算中…" : `試算${app.current.name}的候選時間`}</button>
      </section>
      <section>
        <h2>人生大事</h2>
        <div class="events">
          {#each lifeEvents as e, i (i)}
            <div class="event">
              <input type="date" bind:value={e.date} aria-label="日期" />
              <input list="life-kinds" bind:value={e.label} placeholder="例如：結婚、搬家、換工作" aria-label="事件" />
              <button class="ghost" onclick={() => (lifeEvents = lifeEvents.filter((_, j) => j !== i))} aria-label="移除"><Icon name="close" size={15} /></button>
            </div>
          {/each}
          <datalist id="life-kinds">{#each LIFE as l (l)}<option value={l}></option>{/each}</datalist>
          <button class="ghost add" onclick={() => (lifeEvents = [...lifeEvents, { date: "", label: "" }])}><Icon name="plus" size={15} />再加一件</button>
        </div>
      </section>
      {#if candidates.length}
        <section>
          <h2>候選時間</h2>
          <div class="results">
            {#each candidates.slice(0, 12) as c, i (c.minute)}
              <button class="win cand" class:opened={open === i} onclick={() => (open = open === i ? null : i)}>
                <div class="w-head">
                  <h3 class="num">{c.time}</h3>
                  <span class="score">{c.score.toFixed(1)}<small> 分</small></span>
                </div>
                <p class="w-meta">上升 {fmtDeg(c.asc)}，天頂 {fmtDeg(c.mc)}</p>
                {#if open === i}
                  <ul class="hits">{#each c.hits as h (h)}<li>{zh(h)}</li>{:else}<li>沒有命中</li>{/each}</ul>
                {/if}
              </button>
            {/each}
          </div>
          <p class="lead-note">點選候選時間，可以展開命中的明細。</p>
        </section>
      {/if}
    {/if}
  {/if}
  </div>
  {/key}
</div>

<style>
  .err { color: var(--danger); }
  section { padding: 32px 0; border-top: 1px solid var(--line); }
  section:first-of-type { border-top: 0; padding-top: 8px; }
  section > h2 { margin-bottom: 8px; }
  .lead-note { color: var(--muted); font-size: var(--fs-small); margin: 0 0 24px; }
  .intro { color: var(--text-2); max-width: 46em; line-height: 1.95; margin-bottom: 24px; }
  .query { display: grid; grid-template-columns: 180px 130px 160px minmax(0, 1fr) auto; gap: 16px; align-items: end; }
  .query .go { height: 38px; }
  .conds { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0 48px; }
  .cond { display: flex; align-items: center; justify-content: space-between; gap: 20px; padding: 12px 0; min-height: 92px; box-sizing: border-box; border-bottom: 1px solid var(--line); }
  .cond :global(.bar) { flex: none; width: 188px; }
  .c-text { min-width: 0; }
  .c-text h3 { font-size: 20px; margin: 0 0 4px; transition: color .2s; }
  .cond:not(.must):not(.want) .c-text h3 { color: var(--text-2); -webkit-text-stroke: 0; }
  .c-text p { margin: 0; color: var(--muted); font-size: var(--fs-small); line-height: 1.6; }
  .signs { margin-top: 20px; display: flex; flex-direction: column; gap: 8px; }
  .results { display: grid; grid-template-columns: repeat(auto-fill, minmax(320px, 1fr)); gap: 16px; }
  .win {
    display: flex; flex-direction: column; align-items: stretch; justify-content: flex-start; gap: 8px; text-align: left;
    padding: 18px 20px; border: 1px solid var(--line); border-radius: 12px; background: rgba(14, 17, 26, .5); min-height: 0; white-space: normal;
  }
  .cand:hover, .cand.opened { border-color: var(--gold-dim); }
  .w-head { display: flex; align-items: baseline; justify-content: space-between; gap: 12px; }
  .w-head h3 { margin: 0; font-family: var(--serif); font-size: var(--fs-lead); -webkit-text-stroke: 0; color: var(--gold-2); }
  .score { font-size: 22px; color: var(--gold); font-variant-numeric: tabular-nums; }
  .score small { font-size: var(--fs-small); color: var(--muted); }
  .w-meta { margin: 0; color: var(--text-2); font-size: var(--fs-small); }
  .w-tags { display: flex; flex-wrap: wrap; gap: 6px; }
  .hits { margin: 6px 0 0; padding-left: 18px; color: var(--text-2); font-size: var(--fs-small); line-height: 1.8; }
  .events { display: flex; flex-direction: column; gap: 10px; max-width: 640px; }
  .event { display: grid; grid-template-columns: 180px 1fr 38px; gap: 10px; }
  .event .ghost { padding: 0; }
  .add { align-self: flex-start; padding-left: 0; }
  @media (max-width: 1100px) { .conds { grid-template-columns: 1fr; } .query { grid-template-columns: repeat(3, 1fr); } }
</style>
