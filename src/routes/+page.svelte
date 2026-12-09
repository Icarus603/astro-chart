<script lang="ts">
  import { onMount } from "svelte";
  import { app, snap } from "$lib/state.svelte";
  import { api } from "$lib/api";
  import { useCurrentChart } from "$lib/useChart.svelte";
  import { crossAspects } from "$lib/aspects";
  import { skyEventTitle, skyEventText, eventText } from "$lib/interp/forecast";
  import { SIGNS } from "$lib/corpus/base";
  import {
    bodyName, glyph, SIGN_NAMES, MOON_PHASES, ASPECT_NAMES, aspectNature, fmtDate, fmtDeg,
  } from "$lib/labels";
  import Wheel from "$lib/components/Wheel.svelte";
  import MoonPhase from "$lib/components/MoonPhase.svelte";
  import Stage from "$lib/components/Stage.svelte";
  import Segmented from "$lib/components/Segmented.svelte";
  import { fly } from "svelte/transition";
  import { cubicOut } from "svelte/easing";
  import type { AspectEvent, Chart, SkyEvent } from "$lib/types";

  const cur = useCurrentChart();
  let sky = $state<Chart | null>(null);
  let voc = $state<[string, string] | null>(null);
  let next = $state<SkyEvent[]>([]);
  let now = $state(new Date());
  let tab = $state("planets");

  async function load() {
    const h = app.settings.home;
    const r = await api.skyNow(null, h.lat, h.lon, snap(app.settings.chart));
    sky = r.chart;
    voc = r.voidOfCourse;
    next = r.nextEvents;
    now = new Date();
  }
  onMount(() => {
    load();
    const t = setInterval(load, 10 * 60 * 1000);
    return () => clearInterval(t);
  });

  const moon = $derived(sky?.bodies.find((b) => b.key === "moon"));
  const retro = $derived(sky?.bodies.filter((b) => b.retrograde && b.kind === "planet") ?? []);
  const personal = $derived(
    sky && cur.chart
      ? crossAspects(cur.chart, sky, 1.5, ["conjunction", "sextile", "square", "trine", "opposition"], ["sun", "mercury", "venus", "mars", "jupiter", "saturn", "uranus", "neptune", "pluto", "moon"])
          .filter((a) => !["fortune", "vertex", "lilith"].includes(a.a))
          .slice(0, 8)
      : [],
  );
  function asEvent(a: (typeof personal)[number]): AspectEvent {
    return { technique: "transit", mover: a.b, target: a.a, kind: a.kind, start: "", end: "", exact: [], startJd: 0, endJd: 0, exactJd: [] };
  }
  const greet = $derived(now.getHours() < 5 ? "夜深了" : now.getHours() < 11 ? "早安" : now.getHours() < 18 ? "午安" : "晚安");
</script>

<div class="page wide staged">
  {#if sky && moon}
    <Stage>
      {#snippet head()}
      <div class="page-head">
        <div>
          <h1>{greet}{app.current ? `，${app.current.name}` : ""}</h1>
          <span class="en">Today's Sky</span>
          <div class="sub">{now.toLocaleDateString("zh-TW", { year: "numeric", month: "long", day: "numeric", weekday: "long" })}，{app.settings.home.name}</div>
        </div>
      </div>
        <section class="moon">
          <MoonPhase angle={sky!.moonPhase.angle} size={116} />
          <div class="moon-text">
            <h2>{MOON_PHASES[sky!.moonPhase.phase]}，月亮在{SIGN_NAMES[moon.sign]}</h2>
            <p class="dim">今天的情緒基調是{SIGNS[moon.sign].keywords.slice(0, 3).join("、")}。</p>
          </div>
          <dl class="facts">
            <div><dt>照明</dt><dd>{Math.round(sky!.moonPhase.illumination * 100)}%</dd></div>
            <div><dt>月亮位置</dt><dd>{fmtDeg(moon.lon)}</dd></div>
            <div><dt>逆行中</dt><dd>{retro.length ? retro.map((b) => bodyName(b.key)).join("、") : "無"}</dd></div>
            <div><dt>月相</dt><dd><a href="/moon">八個月相 ›</a></dd></div>
          </dl>
        </section>
        {#if voc}<p class="void">月亮空亡中，到 {fmtDate(voc[1], true)} 結束。傳統上不宜開始重要的新計畫。</p>{/if}
      {/snippet}
      <Wheel chart={sky} showExtras={false} innerLabel="此刻的天空" />
    </Stage>

    <div class="cover">
    <Segmented sticky bind:value={tab} options={[["planets", "天空中的行星"], ["personal", "今天與你的星盤"], ["upcoming", "接下來的天象"]]} />

    <div class="panel">
      {#key tab}
        <div in:fly={{ y: 16, duration: 460, easing: cubicOut }}>
          {#if tab === "planets"}
            <div class="planet-grid">
              {#each sky.bodies.filter((b) => b.kind === "planet") as b (b.key)}
                <div class="pl">
                  <span class="glyph gold pg">{glyph(b.key)}</span>
                  <div>
                    <div class="pl-name">{bodyName(b.key)}{#if b.retrograde}<span class="tag tense">逆行</span>{/if}</div>
                    <div class="pl-pos">{fmtDeg(b.lon)}</div>
                  </div>
                </div>
              {/each}
            </div>
            {#if retro.length}<p class="note">{retro.map((b) => bodyName(b.key)).join("、")}正在逆行，與它們有關的事適合回顧與修正。</p>{/if}
          {:else if tab === "personal"}
            {#if !app.current}
              <p class="dim">新增你的出生資料後，這裡會顯示今天的行星如何觸動你的本命盤。</p>
              <a class="btn primary" href="/people?new=1">新增出生資料</a>
            {:else if personal.length === 0}
              <p class="dim">今天沒有緊密的行運觸及你的本命行星，可以照自己的節奏過。</p>
            {:else}
              <ul class="items">
                {#each personal as a (a.a + a.b)}
                  {@const t = eventText(asEvent(a))}
                  <li class="with-glyph">
                    <span class="glyph gold">{glyph(a.b)}</span>
                    <div class="ttl">行運{bodyName(a.b)}{ASPECT_NAMES[a.kind]}本命{bodyName(a.a)}
                      <span class="tag {aspectNature(a.kind)}">{a.orb.toFixed(1)}°，{a.applying ? "漸近" : "漸遠"}</span>
                    </div>
                    <p class="dim">{t.one}{t.advice}</p>
                  </li>
                {/each}
              </ul>
              <a href="/timeline" class="more">查看完整行運時間軸</a>
            {/if}
          {:else}
            <ul class="items">
              {#each next.filter((e) => !(e.kind === "ingress" && e.body === "moon")).slice(0, 10) as e (e.kind + e.jd)}
                <li class="dated">
                  <span class="when muted">{fmtDate(e.date, true).slice(5)}</span>
                  <div class="ttl">{skyEventTitle(e)}</div>
                  <p class="dim">{skyEventText(e)}</p>
                </li>
              {/each}
            </ul>
            <a href="/calendar" class="more">打開天象日曆</a>
          {/if}
        </div>
      {/key}
    </div>
    </div>
  {:else}
    <div class="empty"><span class="spinner"></span></div>
  {/if}
</div>

<style>
  .wide { max-width: 1240px; margin: 0 auto; }
  .moon { display: grid; grid-template-columns: 116px minmax(0, 1fr) auto; gap: 20px; align-items: center; padding: 8px 0 4px; }
  .moon h2 { margin: 0 0 6px; }
  .moon-text p { margin: 0; }
  .facts { display: flex; gap: 36px; margin: 0; }
  .facts div { display: flex; flex-direction: column; gap: 4px; }
  .facts dt { font-size: var(--fs-note); color: var(--muted); }
  .facts dd { margin: 0; color: var(--gold-2); font-variant-numeric: tabular-nums; }
  .void { color: var(--tense); font-size: var(--fs-small); margin: 10px 0 0; }
  .panel { padding-top: 36px; min-height: 60vh; }
  .planet-grid { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 28px 24px; }
  .pl { display: flex; align-items: center; gap: 12px; }
  .pg { font-size: 34px; width: 1em; }
  .pl-name { color: var(--gold-2); display: flex; align-items: center; gap: 8px; }
  .pl-pos { color: var(--text-2); font-size: var(--fs-small); font-variant-numeric: tabular-nums; }
  .note { color: var(--muted); font-size: var(--fs-small); margin-top: 32px; }
  .items { list-style: none; margin: 0 0 20px; padding: 0; max-width: 860px; }
  /* 第一列：符號（或時間）與標題垂直置中；第二列：說明對齊標題左緣 */
  .items li { display: grid; grid-template-columns: auto 1fr; column-gap: 12px; align-items: center; padding: 18px 0; border-bottom: 1px solid var(--line); }
  .items li > p { grid-column: 2; }
  .items li.dated { grid-template-columns: 104px 1fr; column-gap: 16px; }
  .when { font-size: var(--fs-small); font-variant-numeric: tabular-nums; }
  .ttl { color: var(--gold-2); font-size: var(--fs-lead); display: flex; align-items: center; gap: 12px; flex-wrap: wrap; }
  .items p { margin: 6px 0 0; line-height: 1.85; }
  @media (max-width: 1100px) { .planet-grid { grid-template-columns: repeat(3, 1fr); } .moon { grid-template-columns: 116px 1fr; } .facts { grid-column: 1 / -1; } }
</style>
