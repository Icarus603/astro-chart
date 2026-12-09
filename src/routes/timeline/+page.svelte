<script lang="ts">
  import { app, snap } from "$lib/state.svelte";
  import { api, dateToJd, jdToDate, toIso } from "$lib/api";
  import { eventTitle, eventText, eventWeight, landmark, lifeEventText, lifeEventTitle } from "$lib/interp/forecast";
  import { bodyName, glyph, aspectNature, fmtDate, TECHNIQUE_NAMES } from "$lib/labels";
  import { buildIcs } from "$lib/io";
  import { saveText } from "$lib/exporter";
  import NoPerson from "$lib/components/NoPerson.svelte";
  import Segmented from "$lib/components/Segmented.svelte";
  import Icon from "$lib/components/Icon.svelte";
  import type { AspectEvent, LifeEvent } from "$lib/types";

  const SLOW = ["jupiter", "saturn", "uranus", "neptune", "pluto", "chiron", "node"];
  const FAST = ["sun", "mercury", "venus", "mars"];
  let yearsStr = $state("2");
  const years = $derived(Number(yearsStr));
  let startStr = $state(new Date().toISOString().slice(0, 10));
  let movers = $state<string[]>([...SLOW]);
  let showProg = $state(true);
  let showArc = $state(true);
  let loading = $state(false);
  let events = $state<AspectEvent[]>([]);
  let life = $state<LifeEvent[]>([]);
  let selected = $state<AspectEvent | null>(null);
  let error = $state("");

  const start = $derived(dateToJd(new Date(startStr)));
  const end = $derived(start + years * 365.25);

  async function load() {
    const p = app.current;
    if (!p) return;
    loading = true;
    error = "";
    try {
      const s = snap(app.settings.chart);
      const tr = await api.transits(snap(p.birth), { startJd: start, endJd: end, movers: snap(movers), aspects: ["conjunction", "sextile", "square", "trine", "opposition"], orb: app.settings.transitOrb }, s);
      let all = tr;
      const si = toIso(jdToDate(start)), ei = toIso(jdToDate(end));
      if (showProg) {
        const pr = await api.progressions(snap(p.birth), si, si, ei, s);
        all = [...all, ...pr.aspects];
        life = pr.life;
      } else life = [];
      if (showArc) {
        const sa = await api.solarArc(snap(p.birth), si, si, ei, s);
        all = [...all, ...sa.events];
      }
      events = all.sort((a, b) => a.startJd - b.startJd);
    } catch (e) {
      error = String(e);
    }
    loading = false;
  }
  $effect(() => {
    void [app.currentId, start, end, movers.length, showProg, showArc];
    load();
  });

  // 甘特圖幾何
  const W = 1000;
  const x = (jd: number) => ((jd - start) / (end - start)) * W;
  const months = $derived.by(() => {
    const out: { x: number; label: string; year: boolean }[] = [];
    const d = jdToDate(start);
    d.setDate(1);
    d.setMonth(d.getMonth() + 1);
    while (dateToJd(d) < end) {
      out.push({ x: x(dateToJd(d)), label: d.getMonth() === 0 ? String(d.getFullYear()) : String(d.getMonth() + 1), year: d.getMonth() === 0 });
      d.setMonth(d.getMonth() + 1);
    }
    return out;
  });
  const color = (k: string) => ({ harmonious: "var(--harmonious)", tense: "var(--tense)", neutral: "var(--neutral)", minor: "var(--minor)" })[aspectNature(k)];
  const sorted = $derived(events.toSorted((a, b) => eventWeight(b) - eventWeight(a) || a.startJd - b.startJd));
  const visible = $derived(sorted.slice(0, 60).toSorted((a, b) => a.startJd - b.startJd));

  // 強度曲線：每 5 天加總作用中事件的權重
  const curve = $derived.by(() => {
    const pts: [number, number][] = [];
    for (let t = start; t <= end; t += 5) {
      let s = 0;
      for (const e of events) if (e.startJd <= t && t <= e.endJd) s += eventWeight(e) * (aspectNature(e.kind) === "tense" ? 1.2 : 1);
      pts.push([x(t), s]);
    }
    const max = Math.max(1, ...pts.map((p) => p[1]));
    return { d: "M" + pts.map(([px, v]) => `${px.toFixed(1)},${(60 - (v / max) * 56).toFixed(1)}`).join(" L"), max };
  });
  const today = $derived(x(dateToJd(new Date())));

  async function exportIcs() {
    const ics = buildIcs(events.filter((e) => e.exact.length).flatMap((e) => e.exact.map((d) => ({ title: eventTitle(e), start: new Date(d), description: eventText(e).text }))));
    await saveText(`${app.current?.name}的行運.ics`, ics, "ics");
  }
  function toggle(m: string) {
    movers = movers.includes(m) ? movers.filter((x) => x !== m) : [...movers, m];
  }
</script>

{#if !app.current}
  <NoPerson />
{:else}
  <div class="page">
    <div class="page-head">
      <div>
        <h1>{app.current.name}的時間軸</h1>
        <span class="en">Transits & Directions</span>
      </div>
      <span class="spacer"></span>
      {#if loading}<span class="spinner"></span>{/if}
      <button class="ghost" onclick={exportIcs} disabled={!events.length}><Icon name="calendar" size={16} />匯出到行事曆</button>
    </div>

    <section class="filters">
      <div class="f-row">
        <label class="field">起始日期<input type="date" bind:value={startStr} /></label>
        <div class="field"><span>範圍</span><Segmented small bind:value={yearsStr} options={[["1", "一年"], ["2", "兩年"], ["3", "三年"], ["5", "五年"]]} /></div>
        <div class="field"><span>其他技法</span>
          <div class="toggles">
            <button class="chip" class:on={showProg} onclick={() => (showProg = !showProg)}>次限推運</button>
            <button class="chip" class:on={showArc} onclick={() => (showArc = !showArc)}>太陽弧</button>
          </div>
        </div>
      </div>
      <div class="field"><span>行運星</span>
        <div class="movers">
          {#each [...SLOW, ...FAST] as m (m)}
            <button class="chip" class:on={movers.includes(m)} onclick={() => toggle(m)}><span class="glyph">{glyph(m)}</span>{bodyName(m)}</button>
          {/each}
        </div>
      </div>
    </section>
    {#if error}<p class="err">{error}</p>{/if}

    <section class="gantt">
      <div class="g-head"><h3>整體強度</h3><span class="note">越高代表同時作用的重要相位越多，緊張相位加權計算。</span></div>
      <svg viewBox="0 0 {W} 64" class="curve" preserveAspectRatio="none" aria-hidden="true">
        <path d={curve.d + ` L${W},64 L0,64 Z`} fill="rgba(212,178,106,.12)" />
        <path d={curve.d} fill="none" stroke="var(--gold)" stroke-width="1.4" vector-effect="non-scaling-stroke" />
        {#if today >= 0 && today <= W}<line x1={today} x2={today} y1="0" y2="64" stroke="var(--gold-2)" stroke-dasharray="3 3" vector-effect="non-scaling-stroke" />{/if}
      </svg>
      <div class="axis">
        {#each months as m (m.x)}<span class="tick" class:year={m.year} style="left:{(m.x / W) * 100}%">{m.label}</span>{/each}
      </div>
      <div class="rows">
        {#each visible as e (e.technique + e.mover + e.target + e.kind + e.startJd)}
          <button class="grow-row" class:sel={selected === e} onclick={() => (selected = e)}>
            <span class="lbl">
              <span class="tech">{TECHNIQUE_NAMES[e.technique].slice(0, 2)}</span>
              <span class="glyph gold">{glyph(e.mover)}</span>
              <span class="name">{landmark(e)?.title ?? `${bodyName(e.mover)}・${bodyName(e.target)}`}</span>
            </span>
            <span class="track">
              {#each months.filter((m) => m.year) as m (m.x)}<span class="yl" style="left:{(m.x / W) * 100}%"></span>{/each}
              <span class="bar" style="left:{Math.max(0, x(e.startJd)) / W * 100}%; width:{Math.max(0.4, (Math.min(W, x(e.endJd)) - Math.max(0, x(e.startJd))) / W * 100)}%; background:{color(e.kind)}"></span>
              {#each e.exactJd as j (j)}<span class="exact" style="left:{(x(j) / W) * 100}%; border-color:{color(e.kind)}"></span>{/each}
            </span>
            <span class="kind" style="color:{color(e.kind)}">{({ conjunction: "合", sextile: "六合", square: "刑", trine: "拱", opposition: "沖" } as Record<string, string>)[e.kind] ?? ""}</span>
          </button>
        {/each}
      </div>
      {#if events.length > 60}<p class="note">只顯示最重要的 60 個事件，共 {events.length} 個。</p>{/if}
      {#if !loading && events.length === 0}<p class="dim">這段時間沒有符合條件的事件。</p>{/if}
    </section>

    <div class="detail-grid">
      <section>
        {#if selected}
          {@const t = eventText(selected)}
          <p class="label">{TECHNIQUE_NAMES[selected.technique]}</p>
          <h2>{eventTitle(selected)}</h2>
          <p class="when">作用期間 {fmtDate(selected.start)} 至 {fmtDate(selected.end)}{selected.exact.length ? `；精準日 ${selected.exact.map((d) => fmtDate(d)).join("、")}` : ""}</p>
          <p class="body">{t.text}</p>
          <p class="advice">{t.advice}</p>
        {:else}
          <h2>點選任何一條事件</h2>
          <p class="dim">這裡會顯示它的意義、作用期間與精準日期。逆行常讓同一個相位精準三次，那是同一段經驗的三個階段：開始、深化、完成。</p>
        {/if}
      </section>
      <section>
        <h2>推運的人生節點</h2>
        {#if life.length === 0}<p class="dim">這段期間沒有推運換座、轉向或月相變化。</p>{/if}
        <ul class="life">
          {#each life as l (l.kind + l.body + l.jd)}
            <li>
              <span class="d">{fmtDate(l.date)}</span>
              <span class="t">{lifeEventTitle(l)}</span>
              <p>{lifeEventText(l)}</p>
            </li>
          {/each}
        </ul>
      </section>
    </div>
  </div>
{/if}

<style>
  .err { color: var(--danger); }
  .filters { display: flex; flex-direction: column; gap: 20px; padding-bottom: 32px; border-bottom: 1px solid var(--line); }
  .f-row { display: flex; gap: 32px; align-items: flex-end; flex-wrap: wrap; }
  .field > span { font-size: var(--fs-small); color: var(--muted); }
  .toggles { display: flex; flex-wrap: wrap; gap: 6px; }
  /* 十一顆行運星排成一列，符號在上、名稱在下，平分整行寬度 */
  .movers { display: grid; grid-template-columns: repeat(11, minmax(0, 1fr)); gap: 6px; }
  .movers .chip { flex-direction: column; gap: 2px; height: auto; min-height: 0; padding: 8px 2px 7px; border-radius: 14px; font-size: var(--fs-note); line-height: 1.3; white-space: nowrap; }
  .movers .chip .glyph { font-size: 1.5em; }
  .gantt { padding: 32px 0; }
  .g-head { display: flex; align-items: baseline; gap: 16px; margin-bottom: 8px; }
  .g-head h3 { margin: 0; }
  .note { color: var(--muted); font-size: var(--fs-small); }
  .curve { width: calc(100% - 300px); height: 64px; display: block; margin-left: 250px; }
  .axis { position: relative; height: 22px; margin-left: 250px; margin-right: 50px; }
  .tick { position: absolute; transform: translateX(-50%); font-size: var(--fs-note); color: var(--muted); font-variant-numeric: tabular-nums; }
  .tick.year { color: var(--gold); }
  .rows { display: flex; flex-direction: column; }
  .grow-row { display: grid; grid-template-columns: 250px 1fr 50px; align-items: center; border: 0; border-radius: 6px; padding: 0; min-height: 0; height: 32px; text-align: left; }
  .grow-row:hover, .grow-row.sel { background: rgba(212,178,106,.07); }
  .lbl { display: flex; gap: 6px; align-items: center; overflow: hidden; white-space: nowrap; padding-left: 4px; }
  .tech { font-size: var(--fs-note); color: var(--muted); width: 32px; flex-shrink: 0; }
  .name { font-size: var(--fs-small); color: var(--text); overflow: hidden; text-overflow: ellipsis; }
  .track { position: relative; height: 100%; }
  .yl { position: absolute; top: 0; bottom: 0; border-left: 1px dashed rgba(212,178,106,.15); }
  .bar { position: absolute; top: 12px; height: 8px; border-radius: 4px; opacity: .75; }
  .exact { position: absolute; top: 10px; width: 12px; height: 12px; transform: translateX(-50%) rotate(45deg); border: 1.5px solid; background: var(--bg); }
  .kind { text-align: center; font-size: var(--fs-note); }
  .detail-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 56px; border-top: 1px solid var(--line); padding-top: 32px; }
  .when { color: var(--muted); font-size: var(--fs-small); font-variant-numeric: tabular-nums; }
  .body { line-height: 1.95; }
  .advice { color: var(--gold-2); border-left: 1.5px solid var(--gold-dim); padding-left: 14px; }
  .life { list-style: none; margin: 0; padding: 0; }
  .life li { display: grid; grid-template-columns: 110px 1fr; column-gap: 16px; align-items: baseline; padding: 14px 0; border-bottom: 1px solid var(--line); }
  .life .d { color: var(--muted); font-size: var(--fs-small); font-variant-numeric: tabular-nums; }
  .life .t { color: var(--gold-2); font-size: var(--fs-lead); }
  .life p { grid-column: 2; margin: 6px 0 0; color: var(--text-2); line-height: 1.85; }
  @media (max-width: 1100px) { .detail-grid { grid-template-columns: 1fr; } }
</style>
