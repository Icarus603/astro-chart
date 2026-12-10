<script lang="ts">
  import { app, snap } from "$lib/state.svelte";
  import { api, toIso, jdToDate } from "$lib/api";
  import { skyEventTitle, skyEventText } from "$lib/interp/forecast";
  import { buildIcs } from "$lib/io";
  import { saveText } from "$lib/exporter";
  import { glyph } from "$lib/labels";
  import Icon from "$lib/components/Icon.svelte";
  import type { SkyEvent } from "$lib/types";

  let month = $state(new Date(new Date().getFullYear(), new Date().getMonth(), 1));
  let events = $state<SkyEvent[]>([]);
  let loading = $state(false);
  let selDay = $state<string>(new Date().toDateString());
  const KINDS: [string, string][] = [["lunation", "月相"], ["eclipse", "日月食"], ["ingress", "換座"], ["station", "逆行與順行"], ["void", "月亮空亡"], ["moonIngress", "月亮換座"]];
  let show = $state<Record<string, boolean>>({ lunation: true, eclipse: true, ingress: true, station: true, void: true, moonIngress: false });

  $effect(() => {
    const start = new Date(month.getFullYear(), month.getMonth(), 1);
    const end = new Date(month.getFullYear(), month.getMonth() + 1, 1);
    loading = true;
    api.skyCalendar(toIso(start), toIso(end), true, snap(app.settings.chart))
      .then((e) => (events = e)).finally(() => (loading = false));
  });

  const kindOf = (e: SkyEvent) => (e.kind === "voidStart" || e.kind === "voidEnd" ? "void" : e.kind === "ingress" && e.body === "moon" ? "moonIngress" : e.kind);
  const filtered = $derived(events.filter((e) => show[kindOf(e)]));
  const days = $derived.by(() => {
    const first = new Date(month.getFullYear(), month.getMonth(), 1);
    const offset = first.getDay();
    const n = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
    const cells: (Date | null)[] = Array(offset).fill(null);
    for (let d = 1; d <= n; d++) cells.push(new Date(month.getFullYear(), month.getMonth(), d));
    return cells;
  });
  const byDay = $derived.by(() => {
    const m = new Map<string, SkyEvent[]>();
    for (const e of filtered) {
      const k = new Date(e.date).toDateString();
      m.set(k, [...(m.get(k) ?? []), e]);
    }
    return m;
  });
  const mark = (e: SkyEvent) =>
    e.kind === "lunation" ? (["newMoon", "fullMoon"].includes(e.value) ? (e.value === "newMoon" ? "●" : "○") : "◐")
    : e.kind === "eclipse" ? "◉" : e.kind === "station" ? (e.value === "retrograde" ? "℞" : "D") : e.kind === "voidStart" ? "∅" : e.kind === "voidEnd" ? "" : glyph(e.body);
  // 格子裡只寫最重要的一件事，其餘以數量表示
  const RANK: Record<string, number> = { eclipse: 0, lunation: 1, station: 2, ingress: 3, voidStart: 4 };
  const mainEvent = (evs: SkyEvent[]) => evs.toSorted((a, b) => (RANK[a.kind] ?? 9) - (RANK[b.kind] ?? 9))[0];
  const time = (iso: string) => new Date(iso).toLocaleTimeString("zh-TW", { hour: "2-digit", minute: "2-digit", hour12: false });
  const selEvents = $derived(byDay.get(selDay) ?? []);

  async function exportIcs() {
    const voids = filtered.filter((e) => e.kind === "voidStart");
    const ends = filtered.filter((e) => e.kind === "voidEnd");
    const items = filtered.filter((e) => e.kind !== "voidStart" && e.kind !== "voidEnd").map((e) => ({ title: skyEventTitle(e), start: new Date(e.date), description: skyEventText(e) }));
    for (const v of voids) {
      const end = ends.find((x) => x.jd > v.jd);
      items.push({ title: "月亮空亡", start: new Date(v.date), end: end ? new Date(end.date) : undefined, description: skyEventText(v) } as (typeof items)[number]);
    }
    await saveText(`天象 ${month.getFullYear()}-${month.getMonth() + 1}.ics`, buildIcs(items), "ics");
  }
  void jdToDate;
</script>

<div class="page">
  <div class="page-head">
    <div>
      <h1>天象日曆</h1>
      <span class="en">Sky Calendar</span>
    </div>
    <span class="spacer"></span>
    {#if loading}<span class="spinner"></span>{/if}
    <div class="nav">
      <button class="ghost icon" onclick={() => (month = new Date(month.getFullYear(), month.getMonth() - 1, 1))} aria-label="上個月"><Icon name="left" size={18} /></button>
      <span class="month">{month.getFullYear()} 年 {month.getMonth() + 1} 月</span>
      <button class="ghost icon" onclick={() => (month = new Date(month.getFullYear(), month.getMonth() + 1, 1))} aria-label="下個月"><Icon name="right" size={18} /></button>
    </div>
    <button class="ghost" onclick={() => (month = new Date(new Date().getFullYear(), new Date().getMonth(), 1))}>回到本月</button>
    <button class="ghost" onclick={exportIcs}><Icon name="calendar" size={16} />匯出 .ics</button>
  </div>
  <div class="filters">
    {#each KINDS as [k, l] (k)}<button class="chip" class:on={show[k]} onclick={() => (show[k] = !show[k])}>{l}</button>{/each}
    <span class="tz">時間以本機時區 {Intl.DateTimeFormat().resolvedOptions().timeZone} 顯示</span>
  </div>
  <div class="cal-layout">
    <div class="cal">
      {#each ["日", "一", "二", "三", "四", "五", "六"] as w (w)}<div class="wd">{w}</div>{/each}
      {#each days as d, i (i)}
        {#if d}
          {@const evs = byDay.get(d.toDateString()) ?? []}
          {@const shown = evs.filter((e) => e.kind !== "voidEnd")}
          {@const main = mainEvent(shown)}
          <button class="day" class:today={d.toDateString() === new Date().toDateString()} class:sel={selDay === d.toDateString()} onclick={() => (selDay = d.toDateString())}>
            <span class="top">
              <span class="num">{d.getDate()}</span>
              <span class="marks">
                {#each shown.slice(0, 4) as e (e.kind + e.jd)}<span class="mk glyph" class:eclipse={e.kind === "eclipse"} class:retro={e.kind === "station"}>{mark(e)}</span>{/each}
              </span>
            </span>
            {#if main}<span class="first">{skyEventTitle(main)}{#if shown.length > 1}<span class="more">＋{shown.length - 1}</span>{/if}</span>{/if}
          </button>
        {:else}
          <div></div>
        {/if}
      {/each}
    </div>
    <aside class="side">
      <h3>{new Date(selDay).toLocaleDateString("zh-TW", { month: "long", day: "numeric", weekday: "long" })}</h3>
      {#if selEvents.length === 0}<p class="muted small">這天沒有顯著天象。</p>{/if}
      {#each selEvents as e (e.kind + e.jd)}
        <div class="ev">
          <div class="ev-head"><span class="t">{time(e.date)}</span><span class="n">{skyEventTitle(e)}</span></div>
          <p>{skyEventText(e)}</p>
        </div>
      {/each}
    </aside>
  </div>
</div>

<style>
  .nav { display: flex; align-items: center; gap: 4px; }
  .icon { width: 36px; padding: 0; }
  .month { font-family: var(--display); font-size: 28px; -webkit-text-stroke: .3px currentColor; color: var(--gold-2); min-width: 168px; text-align: center; }
  .filters { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; margin-bottom: 20px; }
  .tz { margin-left: auto; color: var(--muted); font-size: var(--fs-note); }
  .cal-layout { display: grid; grid-template-columns: minmax(0, 1fr) 340px; gap: 40px; align-items: start; }
  .cal { display: grid; grid-template-columns: repeat(7, 1fr); gap: 4px; }
  .wd { text-align: left; color: var(--muted); font-size: var(--fs-note); padding: 4px 12px 8px; }
  .day {
    display: flex; flex-direction: column; align-items: stretch; justify-content: flex-start; gap: 8px;
    height: 104px; padding: 10px 12px; border: 1px solid var(--line); border-radius: 8px;
    background: rgba(10, 13, 22,.5); overflow: hidden; white-space: normal; text-align: left;
  }
  .top { display: flex; align-items: center; justify-content: space-between; height: 24px; }
  .day.today { border-color: var(--gold); }
  .day.sel { background: rgba(212,178,106,.1); }
  .num { font-family: var(--serif); font-size: 18px; line-height: 24px; color: var(--text); font-variant-numeric: tabular-nums; }
  .marks { display: flex; gap: 2px; color: var(--gold); font-size: 13px; }
  .mk.eclipse { color: var(--tense); }
  .mk.retro { color: var(--tense); }
  .first { color: var(--text-2); font-size: var(--fs-note); line-height: 1.5; display: -webkit-box; -webkit-line-clamp: 2; line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
  .more { color: var(--muted); margin-left: 4px; }
  .side { position: sticky; top: var(--top); border-left: 1px solid var(--line); padding-left: 32px; }
  .side h3 { margin-bottom: 12px; }
  .ev { border-bottom: 1px solid var(--line); padding: 14px 0; }
  .ev-head { display: flex; align-items: baseline; gap: 12px; }
  .ev-head .t { color: var(--muted); font-size: var(--fs-small); font-variant-numeric: tabular-nums; width: 44px; flex: none; }
  .ev-head .n { color: var(--gold-2); }
  .ev p { margin: 6px 0 0 56px; color: var(--text-2); font-size: var(--fs-small); line-height: 1.8; }
</style>
