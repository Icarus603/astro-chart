<script lang="ts">
  import { app, snap } from "$lib/state.svelte";
  import { api, toIso, jdToDate, dateToJd } from "$lib/api";
  import { useCurrentChart } from "$lib/useChart.svelte";
  import { crossAspects } from "$lib/aspects";
  import { planetSignText, planetHouseText } from "$lib/interp/engine";
  import { RETURN_HOUSE_SUN, PROG_MOON_SIGN, PROG_MOON_HOUSE, PROFECTION_LORD, FIRDARIA_LORD } from "$lib/corpus/forecast";
  import { HOUSES, SIGNS } from "$lib/corpus/base";
  import { bodyName, glyph, SIGN_NAMES, HOUSE_NAMES, ASPECT_NAMES, aspectNature, fmtDate, fmtDeg, MOON_PHASES } from "$lib/labels";
  import Wheel from "$lib/components/Wheel.svelte";
  import Stage from "$lib/components/Stage.svelte";
  import Segmented from "$lib/components/Segmented.svelte";
  import { fly } from "svelte/transition";
  import { cubicOut } from "svelte/easing";
  import CitySearch from "$lib/components/CitySearch.svelte";
  import NoPerson from "$lib/components/NoPerson.svelte";
  import type { Chart, Firdar, Profection } from "$lib/types";

  const cur = useCurrentChart();
  let tab = $state<"progression" | "solarArc" | "solarReturn" | "lunarReturn" | "lords">("progression");
  let dateStr = $state(new Date().toISOString().slice(0, 10));
  let year = $state(new Date().getFullYear());
  let loc = $state<{ name: string; lat: number; lon: number } | null>(null);
  let outer = $state<Chart | null>(null);
  let profections = $state<Profection[]>([]);
  let firdaria = $state<Firdar[]>([]);
  let loading = $state(false);
  let error = $state("");

  const place = $derived(loc ?? (cur.chart ? { name: app.current?.place.name ?? "", lat: cur.chart.lat, lon: cur.chart.lon } : null));

  $effect(() => {
    const p = app.current;
    const c = cur.chart;
    if (!p || !c) return;
    void [tab, dateStr, year, place?.lat, place?.lon];
    loading = true;
    error = "";
    const s = snap(app.settings.chart);
    const target = toIso(new Date(dateStr + "T12:00:00"));
    let job: Promise<unknown>;
    if (tab === "progression") job = api.progressions(snap(p.birth), target, target, target, s).then((r) => (outer = r.chart));
    else if (tab === "solarArc") job = api.solarArc(snap(p.birth), target, target, target, s).then((r) => (outer = r.chart));
    else if (tab === "solarReturn") {
      const after = toIso(new Date(year, p.birth.month - 1, p.birth.day - 3));
      job = api.returnChart(snap(p.birth), "solar", after, place!.lat, place!.lon, s).then((r) => (outer = r));
    } else if (tab === "lunarReturn") {
      const after = toIso(new Date(new Date(dateStr).getTime() - 28 * 86400000));
      job = api.returnChart(snap(p.birth), "lunar", after, place!.lat, place!.lon, s).then((r) => (outer = r));
    } else job = api.timeLords(snap(p.birth), s).then((r) => { profections = r.profections; firdaria = r.firdaria; outer = null; });
    job.catch((e) => (error = String(e))).finally(() => (loading = false));
  });

  const isReturn = $derived(tab === "solarReturn" || tab === "lunarReturn");
  const cross = $derived(outer && cur.chart && !isReturn ? crossAspects(cur.chart, outer, 1, ["conjunction", "square", "opposition", "trine", "sextile"]) : []);
  const ageNow = $derived(cur.chart ? Math.floor((dateToJd(new Date()) - cur.chart.jdUt) / 365.2422) : 0);
  const curProf = $derived(profections.find((p) => p.age === ageNow));
  const nowJd = $derived(dateToJd(new Date()));
  const curFird = $derived(firdaria.filter((f) => f.startJd <= nowJd && nowJd < f.endJd));
  const moonP = $derived(outer?.bodies.find((b) => b.key === "moon"));
  const sunR = $derived(outer?.bodies.find((b) => b.key === "sun"));
  const angular = $derived(outer?.bodies.filter((b) => b.kind === "planet" && [1, 4, 7, 10].includes(b.house)) ?? []);
</script>

{#snippet header()}
  <header class="head">
    <div>
      <div class="title-row"><h1>推運與回歸</h1><span class="en">Progressions & Returns</span></div>
      {#if tab !== "lords"}
        <div class="params">
          {#if tab === "solarReturn"}
            <label class="field">年份<input type="number" bind:value={year} min="1900" max="2300" /></label>
          {:else}
            <label class="field">{tab === "lunarReturn" ? "從這天往後找" : "推運到"}<input type="date" bind:value={dateStr} /></label>
          {/if}
          {#if isReturn}
            <label class="field city">起盤地點：{place?.name}{#if loc}<button class="link-btn" onclick={() => (loc = null)}>回到出生地</button>{/if}
              <CitySearch placeholder="例如生日當天所在的城市" onpick={(ct) => (loc = { name: ct.zh[0] ?? ct.name, lat: ct.lat, lon: ct.lon })} />
            </label>
          {/if}
          {#if loading}<span class="spinner"></span>{/if}
        </div>
      {/if}
    </div>
    <Segmented bind:value={tab} options={[["progression", "次限推運"], ["solarArc", "太陽弧"], ["solarReturn", "太陽回歸"], ["lunarReturn", "月亮回歸"], ["lords", "小限與法達"]]} />
  </header>
  {#if error}<p class="err">{error}</p>{/if}
{/snippet}

{#if !app.current}
  <NoPerson />
{:else if cur.chart}
  {@const c = cur.chart}
  {#if tab !== "lords"}
    <div class="page wide staged">
      <Stage>
        {#snippet head()}{@render header()}{/snippet}
        {#if outer}
          {#if isReturn}
            <Wheel chart={outer} innerLabel={tab === "solarReturn" ? `${year} 太陽回歸` : "月亮回歸"} showExtras={false} />
          {:else}
            <Wheel chart={c} {outer} crossAspects={cross} showExtras={false} innerLabel="內圈：本命" outerLabel={tab === "progression" ? "次限推運" : "太陽弧"} />
          {/if}
        {/if}
      </Stage>
      <div class="cover">
        {#key tab}
          <div class="sections" in:fly={{ y: 16, duration: 460, easing: cubicOut }}>
            {#if outer && tab === "progression" && moonP}
              <section class="feature">
                <h2>推運月亮在{SIGN_NAMES[moonP.sign]}{c.timeKnown ? `，本命第 ${moonP.house} 宮` : ""}</h2>
                <p class="lede">{PROG_MOON_SIGN[moonP.sign]}</p>
                {#if c.timeKnown}<p class="body">{PROG_MOON_HOUSE[moonP.house - 1]}</p>{/if}
                <dl class="facts">
                  <div><dt>推運月相</dt><dd>{MOON_PHASES[outer.moonPhase.phase]}</dd></div>
                  {#if sunR}<div><dt>推運太陽</dt><dd>{fmtDeg(sunR.lon)}</dd></div>{/if}
                </dl>
                {#if sunR}<p class="body">{planetSignText("sun", sunR.sign).one}</p>{/if}
              </section>
            {/if}
            {#if outer && tab === "solarReturn" && sunR}
              <section class="feature">
                <h2>{year} 年度盤</h2>
                <p class="when">回歸時刻 {fmtDate(toIso(jdToDate(outer.jdUt)), true)}</p>
                <p class="lede">{RETURN_HOUSE_SUN[sunR.house - 1]}</p>
                {#if outer.bodies.find((b) => b.key === "asc")}
                  {@const asc = outer.bodies.find((b) => b.key === "asc")!}
                  <p class="body">年度上升{SIGN_NAMES[asc.sign]}：今年你面對生活的方式會偏向{SIGNS[asc.sign].style}，關鍵字是{SIGNS[asc.sign].keywords.slice(0, 2).join("、")}。</p>
                {/if}
                {#if moonP}<p class="body">年度月亮在{HOUSE_NAMES[moonP.house - 1]}：情緒焦點落在{HOUSES[moonP.house - 1].domain}。</p>{/if}
                {#if angular.length}<p class="body dim">在角宮、今年特別有力的星：{angular.map((b) => bodyName(b.key)).join("、")}。</p>{/if}
              </section>
            {/if}
            {#if outer && tab === "lunarReturn" && moonP}
              <section class="feature">
                <h2>月亮回歸</h2>
                <p class="when">回歸時刻 {fmtDate(toIso(jdToDate(outer.jdUt)), true)}，影響接下來約 27 天</p>
                <p class="lede">本月的情緒重心在{HOUSE_NAMES[moonP.house - 1]}：{HOUSES[moonP.house - 1].domain}。</p>
                <p class="body">{planetHouseText("moon", moonP.house).one}</p>
              </section>
            {/if}
            {#if !isReturn && cross.length}
              <section>
                <h2>{tab === "progression" ? "推運" : "太陽弧"}對本命的緊密相位</h2>
                <p class="note">容許度 1° 以內。完整的事件與日期請看「行運時間軸」。</p>
                <ul class="asps">
                  {#each cross.slice(0, 12) as a (a.a + a.b)}
                    <li>
                      <span class="glyph gold">{glyph(a.b)}</span>
                      <span class="t">{tab === "progression" ? "推運" : "太陽弧"}{bodyName(a.b)}{ASPECT_NAMES[a.kind]}本命{bodyName(a.a)}</span>
                      <span class="tag {aspectNature(a.kind)}">{a.orb.toFixed(2)}°</span>
                    </li>
                  {/each}
                </ul>
              </section>
            {/if}
          </div>
        {/key}
      </div>
    </div>
  {:else}
    <div class="page wide">
      {@render header()}
      <div class="lords" in:fly={{ y: 16, duration: 460, easing: cubicOut }}>
        <section>
          <h2>年度小限</h2>
          {#if curProf}
            <div class="current">
              <p class="when">目前 {curProf.age} 歲，{fmtDate(curProf.start)} 至 {fmtDate(curProf.end)}</p>
              <h3>小限第 {curProf.house} 宮，{SIGN_NAMES[curProf.sign]}，年主星<span class="glyph">{glyph(curProf.lord)}</span>{bodyName(curProf.lord)}</h3>
              <p class="body">{PROFECTION_LORD[curProf.lord]}今年的焦點會落在「{HOUSES[curProf.house - 1].domain}」。</p>
            </div>
          {/if}
          <table>
            <thead><tr><th>年齡</th><th>宮</th><th>星座</th><th>年主星</th><th>起始</th></tr></thead>
            <tbody>
              {#each profections.filter((p) => Math.abs(p.age - ageNow) <= 6) as p (p.age)}
                <tr class:now={p.age === ageNow}><td class="num">{p.age}</td><td class="num">{p.house}</td><td>{SIGN_NAMES[p.sign]}</td><td><span class="glyph gold">{glyph(p.lord)}</span>{bodyName(p.lord)}</td><td class="num dim">{fmtDate(p.start)}</td></tr>
              {/each}
            </tbody>
          </table>
        </section>
        <section>
          <h2>法達星限</h2>
          {#each curFird as f (f.startJd)}
            <div class="current">
              <p class="when">{f.sub ? "目前的副限" : "目前的主限"}，{fmtDate(f.start)} 至 {fmtDate(f.end)}</p>
              <h3><span class="glyph">{glyph(f.sub ?? f.lord)}</span>{bodyName(f.sub ?? f.lord)}</h3>
              <p class="body">{FIRDARIA_LORD[f.sub ?? f.lord]}</p>
            </div>
          {/each}
          <table>
            <thead><tr><th>主限</th><th>起訖</th></tr></thead>
            <tbody>
              {#each firdaria.filter((f) => !f.sub) as f (f.startJd)}
                <tr class:now={f.startJd <= nowJd && nowJd < f.endJd}><td><span class="glyph gold">{glyph(f.lord)}</span>{bodyName(f.lord)}</td><td class="num dim">{fmtDate(f.start)} 至 {fmtDate(f.end)}</td></tr>
              {/each}
            </tbody>
          </table>
          <p class="note">法達依{c.dayChart ? "日間盤" : "夜間盤"}的順序排列，每個主限再分成七個副限。</p>
        </section>
      </div>
    </div>
  {/if}
{:else}
  <div class="empty"><span class="spinner"></span></div>
{/if}

<style>
  .wide { max-width: 1240px; margin: 0 auto; }
  .head { display: flex; justify-content: space-between; align-items: flex-end; gap: 24px; flex-wrap: wrap; margin-bottom: 8px; }
  .params { display: flex; align-items: flex-end; gap: 16px; margin-top: 16px; }
  .params input[type="number"] { width: 120px; }
  .city { min-width: 280px; }
  .link-btn { min-height: 0; height: auto; padding: 0 0 0 10px; border: 0; font-size: var(--fs-note); color: var(--gold); background: none; }
  .err { color: var(--danger); font-size: var(--fs-small); }
  .sections section, .lords section { padding: 40px 0 8px; }
  .sections section + section { border-top: 1px solid var(--line); }
  section > h2 { margin-bottom: 16px; }
  .feature { max-width: 760px; }
  .lede { color: var(--gold-2); font-size: var(--fs-lead); line-height: 1.9; }
  .body { line-height: 1.95; }
  .when { color: var(--muted); font-size: var(--fs-small); margin-bottom: 12px; font-variant-numeric: tabular-nums; }
  .facts { display: flex; gap: 40px; margin: 20px 0; }
  .facts div { display: flex; flex-direction: column; gap: 4px; }
  .facts dt { font-size: var(--fs-note); color: var(--muted); }
  .facts dd { margin: 0; color: var(--gold-2); font-variant-numeric: tabular-nums; }
  .note { color: var(--muted); font-size: var(--fs-small); }
  .asps { list-style: none; margin: 16px 0 0; padding: 0; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); column-gap: 56px; }
  .asps li { display: flex; align-items: center; gap: 10px; padding: 12px 0; border-bottom: 1px solid var(--line); }
  .asps .t { flex: 1; }
  .lords { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 56px; }
  .current { border-left: 1.5px solid var(--gold-dim); padding-left: 20px; margin-bottom: 28px; }
  .current h3 { margin: 0 0 10px; display: flex; align-items: baseline; gap: 4px; flex-wrap: wrap; }
  tr.now td { background: rgba(212,178,106,.1); color: var(--gold-2); }
  @media (max-width: 1100px) { .lords, .asps { grid-template-columns: 1fr; } }
</style>
