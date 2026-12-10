<script lang="ts">
  import { onDestroy } from "svelte";
  import { app, snap } from "$lib/state.svelte";
  import { api, toIso } from "$lib/api";
  import { useCurrentChart } from "$lib/useChart.svelte";
  import { crossAspects } from "$lib/aspects";
  import { exportCurrentChart } from "$lib/exporter";
  import { highlights } from "$lib/interp/report";
  import { detectMotifs, aspectText } from "$lib/interp/engine";
  import { PATTERN_TEXT } from "$lib/corpus/chartFeatures";
  import { HOUSES } from "$lib/corpus/base";
  import { houseSummary } from "$lib/interp/qa";
  import {
    bodyName, glyph, SIGN_NAMES, HOUSE_NAMES, ASPECT_NAMES, PATTERN_NAMES, fmtDeg, aspectNature, MOON_PHASES, HOUSE_SYSTEMS,
  } from "$lib/labels";
  import Wheel from "$lib/components/Wheel.svelte";
  import PositionsTable from "$lib/components/PositionsTable.svelte";
  import AspectGrid from "$lib/components/AspectGrid.svelte";
  import StatsPanel from "$lib/components/StatsPanel.svelte";
  import BodyDetail from "$lib/components/BodyDetail.svelte";
  import NoPerson from "$lib/components/NoPerson.svelte";
  import Icon from "$lib/components/Icon.svelte";
  import Stage from "$lib/components/Stage.svelte";
  import Segmented from "$lib/components/Segmented.svelte";
  import { fly } from "svelte/transition";
  import { cubicOut } from "svelte/easing";
  import type { Aspect, Chart } from "$lib/types";

  const cur = useCurrentChart();
  $effect(() => {
    app.printTitle = app.current ? `${app.current.name}的星盤` : null;
    return () => { app.printTitle = null; };
  });
  let tab = $state<"overview" | "bodies" | "houses" | "aspects" | "patterns" | "stats">("overview");
  let selected = $state<string | null>(null);
  let highlight = $state<string | null>(null);
  let showExtras = $state(true);
  let showMinor = $state(app.settings.showMinorAspects);
  let selectedAspect = $state<Aspect | null>(null);

  // 行運疊圖
  let overlay = $state<"none" | "transit">("none");
  let dayOffset = $state(0);
  let outer = $state<Chart | null>(null);
  let playing = $state(false);
  let timer: ReturnType<typeof setInterval> | null = null;
  const overlayDate = $derived(new Date(Date.now() + dayOffset * 86400000));

  $effect(() => {
    if (overlay !== "transit" || !cur.chart) { outer = null; return; }
    const iso = toIso(overlayDate);
    const c = cur.chart;
    api.computeChartAt(iso, c.lat, c.lon, snap(app.settings.chart)).then((t) => (outer = t));
  });
  const cross = $derived(outer && cur.chart ? crossAspects(cur.chart, outer, 2) : null);

  function togglePlay() {
    playing = !playing;
    if (playing) timer = setInterval(() => { dayOffset = dayOffset >= 730 ? -365 : dayOffset + 2; }, 120);
    else if (timer) clearInterval(timer);
  }
  onDestroy(() => timer && clearInterval(timer));

  let panel = $state<HTMLElement>();
  function selectBody(k: string) {
    selected = k;
    tab = "bodies";
    // 點盤上的星時，平滑捲到下方的詳細說明
    requestAnimationFrame(() => panel?.scrollIntoView({ behavior: "smooth", block: "start" }));
  }
  const hl = $derived(cur.chart ? highlights(cur.chart, 6) : []);
  const motifs = $derived(cur.chart ? detectMotifs(cur.chart).slice(0, 3) : []);
  const triad = $derived.by(() => {
    const c = cur.chart;
    if (!c) return [];
    return ["sun", "moon", "asc"].map((k) => c.bodies.find((b) => b.key === k)).filter((b) => !!b);
  });
  let selHouse = $state(1);
</script>

{#if !app.current}
  <NoPerson />
{:else if cur.error}
  <div class="page"><div class="card" style="color:var(--danger)">計算失敗：{cur.error}</div></div>
{:else if cur.chart}
  {@const c = cur.chart}
  <div class="page wide staged">
    <Stage>
      {#snippet head()}
        <header class="head no-print">
          <div>
            <div class="title-row"><h1>{app.current.name}</h1><span class="en">Natal Chart</span></div>
            <p class="meta">
              <span>{app.current.birth.year} 年 {app.current.birth.month} 月 {app.current.birth.day} 日</span>
              <span>{c.timeKnown ? `${String(app.current.birth.hour).padStart(2, "0")}:${String(app.current.birth.minute).padStart(2, "0")}` : "時間未知"}</span>
              <span>{app.current.place.name}</span>
              <span>{HOUSE_SYSTEMS.find(([k]) => k === c.houseSystem)?.[1]}，{c.zodiac === "sidereal" ? "恆星黃道" : "回歸黃道"}</span>
            </p>
          </div>
          <div class="controls">
            <button class="chip" class:on={showExtras} onclick={() => (showExtras = !showExtras)}>小行星與點</button>
            <button class="chip" class:on={showMinor} onclick={() => (showMinor = !showMinor)}>次要相位</button>
            <button class="chip" class:on={overlay === "transit"} onclick={() => (overlay = overlay === "transit" ? "none" : "transit")}>行運疊圖</button>
            <button class="ghost" onclick={() => exportCurrentChart(app.current?.name)} title="匯出 PNG 或 SVG"><Icon name="export" size={17} />匯出</button>
          </div>
        </header>
        {#each c.warnings as w (w)}<p class="warn">{w}</p>{/each}
      {/snippet}
      <Wheel chart={c} {outer} crossAspects={cross} bind:highlight {showMinor} {showExtras}
        onselect={(k, ring) => ring === "inner" && selectBody(k)}
        outerLabel={outer ? `行運 ${overlayDate.toLocaleDateString("zh-TW")}` : ""} />
      {#snippet below()}
      {#if overlay === "transit"}
      <div class="slider no-print" in:fly={{ y: 10, duration: 400, easing: cubicOut }}>
        <div class="slider-row">
          <button class="ghost" onclick={togglePlay}><Icon name={playing ? "pause" : "play"} size={16} />{playing ? "暫停" : "播放"}</button>
          <input type="range" min="-365" max="730" step="1" bind:value={dayOffset} class="grow" aria-label="行運日期" />
          <input type="date" value={overlayDate.toISOString().slice(0, 10)}
            onchange={(e) => (dayOffset = Math.round((new Date((e.target as HTMLInputElement).value).getTime() - Date.now()) / 86400000))} />
          <button class="ghost" onclick={() => (dayOffset = 0)}>今天</button>
        </div>
        {#if cross?.length}
          <div class="cross">
            {#each cross.slice(0, 8) as a (a.a + a.b)}
              <span class="tag {aspectNature(a.kind)}">行運{bodyName(a.b)}{ASPECT_NAMES[a.kind]}{bodyName(a.a)}，{a.orb.toFixed(1)}°</span>
            {/each}
          </div>
        {/if}
      </div>
      {/if}
      {/snippet}
    </Stage>

    <div class="cover">


      <Segmented sticky bind:value={tab} options={[["overview", "概覽"], ["bodies", "行星"], ["houses", "宮位"], ["aspects", "相位"], ["patterns", "格局"], ["stats", "統計"]]} />

    <div class="panel" bind:this={panel}>
      {#key tab}
        <div class="panel-in" in:fly={{ y: 16, duration: 460, easing: cubicOut }}>
          {#if tab === "overview"}
            <div class="triad">
              {#each triad as b (b.key)}
                <button class="tri" onclick={() => selectBody(b.key)} onmouseenter={() => (highlight = b.key)} onmouseleave={() => (highlight = null)}>
                  <span class="tri-label"><span class="glyph gold">{glyph(b.key)}</span>{bodyName(b.key)}</span>
                  <span class="tri-value">{SIGN_NAMES[b.sign]}</span>
                </button>
              {/each}
              <div class="tri">
                <span class="tri-label"><span class="glyph gold">☾</span>出生月相</span>
                <span class="tri-value">{MOON_PHASES[c.moonPhase.phase]}</span>
              </div>
            </div>
            <div class="two">
              <div>
                <h2>盤面主題</h2>
                {#each motifs as m (m.id)}
                  <div class="motif">
                    <h3>{m.title}</h3>
                    <p class="motif-text">{m.text}</p>
                    <p class="evi">依據：{m.evidence.join("、")}</p>
                  </div>
                {:else}
                  <p class="dim">這張盤沒有特別反覆出現的單一主題，各種特質較為平均。</p>
                {/each}
              </div>
              <div>
                <h2>最突出的特徵</h2>
                {#each hl as f (f.id)}
                  <button class="hl-row" onmouseenter={() => (highlight = f.keys[0] ?? null)} onmouseleave={() => (highlight = null)}
                    onclick={() => f.keys[0] && selectBody(f.keys[0])}>
                    <span class="hl-title">{f.title}</span>
                    <span class="hl-one">{f.one}</span>
                  </button>
                {/each}
                <a class="btn primary report-link" href="/report">閱讀完整解讀報告</a>
              </div>
            </div>
          {:else if tab === "bodies"}
            <div class="two">
              <PositionsTable chart={c} bind:selected bind:highlight />
              <div>
                {#if selected}<BodyDetail chart={c} bodyKey={selected} />{:else}<p class="hint">點選左邊任一顆星，或直接點盤上的符號，這裡會出現完整解讀。</p>{/if}
              </div>
            </div>
          {:else if tab === "houses"}
            <div class="two">
              <div>
                <table>
                  <thead><tr><th>宮</th><th>宮頭</th><th>守護星落點</th><th>宮內行星</th></tr></thead>
                  <tbody>
                    {#each c.houses as h (h.house)}
                      <tr class="clickable" class:sel={selHouse === h.house} onclick={() => (selHouse = h.house)}>
                        <td class="num">{h.house}</td>
                        <td class="num dim">{fmtDeg(h.cusp)}</td>
                        <td><span class="glyph gold">{glyph(h.ruler)}</span> {h.rulerHouse ? `第 ${h.rulerHouse} 宮` : ""}</td>
                        <td class="gold">{#each h.occupants as o (o)}<span class="glyph">{glyph(o)}</span>{/each}</td>
                      </tr>
                    {/each}
                  </tbody>
                </table>
                {#if !c.timeKnown}<p class="warn">出生時間未知，宮位以太陽所在星座為第一宮的整宮制呈現，僅供參考。</p>{/if}
              </div>
              <div>
                <div class="title-row"><h2>{HOUSE_NAMES[selHouse - 1]}</h2></div>
                <p class="lede">{HOUSES[selHouse - 1].domain}</p>
                <p class="small-prose">{houseSummary(c, selHouse)}</p>
                <p class="dim">關鍵字：{HOUSES[selHouse - 1].keywords.join("、")}</p>
                <p class="ask">{HOUSES[selHouse - 1].question}</p>
              </div>
            </div>
          {:else if tab === "aspects"}
            <div class="two">
              <div>
                <AspectGrid chart={c} bind:highlight onpick={(a, b) => (selectedAspect = c.aspects.find((x) => (x.a === a && x.b === b) || (x.a === b && x.b === a)) ?? null)} />
                {#if selectedAspect}
                  {@const t = aspectText(selectedAspect, String(c.jdUt))}
                  <div class="asp-detail">
                    <h3>{t.title}</h3>
                    <p class="lede">{t.one}</p>
                    <p class="small-prose">{t.text}</p>
                    {#if t.deep}<p class="dim">{t.deep}</p>{/if}
                  </div>
                {/if}
              </div>
              <div class="aspect-list">
                {#each c.aspects.filter((a) => showMinor || ["conjunction", "sextile", "square", "trine", "opposition", "quincunx"].includes(a.kind)) as a (a.a + a.b)}
                  <button class="hl-row" class:on={selectedAspect === a} onclick={() => (selectedAspect = a)}
                    onmouseenter={() => (highlight = a.a)} onmouseleave={() => (highlight = null)}>
                    <span class="hl-title"><span class="glyph gold">{glyph(a.a)}</span>{bodyName(a.a)}　{ASPECT_NAMES[a.kind]}　<span class="glyph gold">{glyph(a.b)}</span>{bodyName(a.b)}</span>
                    <span class="hl-one num">容許度 {a.orb.toFixed(1)}°，{a.applying ? "入相" : "出相"}</span>
                  </button>
                {/each}
              </div>
            </div>
          {:else if tab === "patterns"}
            {#if c.patterns.length === 0}<p class="hint">這張盤沒有明顯的相位格局，能量分布較為平均。</p>{/if}
            <div class="patterns">
              {#each c.patterns as p, i (i)}
                <div class="pattern" role="presentation" onmouseenter={() => (highlight = p.apex ?? p.members[0])} onmouseleave={() => (highlight = null)}>
                  <div class="title-row">
                    <h3>{PATTERN_NAMES[p.kind]}</h3>
                    <span class="gold">{#each p.members as m (m)}<span class="glyph">{glyph(m)}</span>{/each}</span>
                    {#if p.sign != null}<span class="tag">{SIGN_NAMES[p.sign]}</span>{/if}
                    {#if p.house}<span class="tag">第 {p.house} 宮</span>{/if}
                  </div>
                  <p class="lede">{PATTERN_TEXT[p.kind].one}</p>
                  <p class="small-prose">{PATTERN_TEXT[p.kind].text}</p>
                  <p class="dim">{p.apex ? `頂點是${bodyName(p.apex)}。` : ""}{PATTERN_TEXT[p.kind].advice}</p>
                </div>
              {/each}
            </div>
          {:else if tab === "stats"}
            <StatsPanel chart={c} />
          {/if}
        </div>
      {/key}
    </div>
    </div>
  </div>
{:else}
  <div class="empty"><span class="spinner"></span></div>
{/if}

<style>
  .wide { max-width: 1240px; margin: 0 auto; }
  .head { display: flex; justify-content: space-between; align-items: flex-end; gap: 24px; flex-wrap: wrap; margin-bottom: 8px; }
  .meta { display: flex; flex-wrap: wrap; gap: 4px 20px; margin: 6px 0 0; font-size: var(--fs-small); color: var(--text-2); font-variant-numeric: tabular-nums; }
  .controls { display: flex; gap: 8px; align-items: center; flex-wrap: wrap; }
  .warn { color: var(--tense); font-size: var(--fs-small); margin: 8px 0 0; }
  .slider { max-width: 860px; margin: 0 auto; padding: 14px 18px; border: 1px solid var(--line); border-radius: 12px; background: rgba(14, 17, 26, .55); }
  .slider-row { display: flex; align-items: center; gap: 12px; }
  .cross { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 12px; }
  .panel { scroll-margin-top: 80px; padding-top: 36px; min-height: 60vh; }
  .two { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 56px; align-items: start; }
  .triad { display: grid; grid-template-columns: repeat(4, 1fr); border-top: 1px solid var(--line); border-bottom: 1px solid var(--line); margin-bottom: 48px; }
  .tri {
    display: flex; flex-direction: column; align-items: flex-start; justify-content: flex-start; gap: 8px; padding: 20px 24px; min-height: 0;
    border: 0; border-left: 1px solid var(--line); border-radius: 0; background: transparent; text-align: left;
  }
  .tri:first-child { border-left: 0; }
  .tri:hover { background: rgba(212,178,106,.05); }
  .tri-label { display: flex; align-items: center; gap: 4px; font-size: var(--fs-small); color: var(--muted); }
  .tri-value { font-family: var(--display); font-size: 34px; -webkit-text-stroke: .3px currentColor; color: var(--gold-2); line-height: 1.1; }
  .motif { border-left: 1.5px solid var(--gold-dim); padding: 2px 0 2px 20px; margin: 0 0 28px; }
  .motif h3 { margin-bottom: 8px; }
  .motif-text { font-size: var(--fs-body); line-height: 2; color: var(--text); margin: 0 0 8px; }
  .evi { font-size: var(--fs-note); color: var(--muted); margin: 0; line-height: 1.7; }
  .hl-row {
    display: flex; flex-direction: column; align-items: flex-start; justify-content: flex-start; gap: 4px; width: 100%; text-align: left; border: 0;
    border-bottom: 1px solid var(--line); border-radius: 0; padding: 14px 6px; white-space: normal; min-height: 0;
  }
  .hl-row:hover, .hl-row.on { background: rgba(212,178,106,.06); }
  .hl-title { color: var(--gold-2); font-size: var(--fs-body); display: flex; align-items: center; gap: 2px; }
  .hl-one { color: var(--text-2); font-size: var(--fs-small); line-height: 1.75; }
  .report-link { margin-top: 24px; }
  .hint { color: var(--muted); padding: 24px 0; }
  .lede { color: var(--gold-2); font-size: var(--fs-lead); line-height: 1.7; }
  .ask { color: var(--gold); font-size: var(--fs-small); border-left: 1.5px solid var(--gold-dim); padding-left: 14px; }
  .aspect-list { max-height: 640px; overflow-y: auto; }
  .asp-detail { margin-top: 28px; }
  .patterns { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 40px 56px; }
  .pattern .title-row { margin-bottom: 4px; }
  tr.sel td { background: rgba(212, 178, 106, .08); }
  @media (max-width: 1100px) { .two, .patterns { grid-template-columns: 1fr; } .triad { grid-template-columns: repeat(2, 1fr); } }
</style>
