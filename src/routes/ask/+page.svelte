<script lang="ts">
  import { tick } from "svelte";
  import { app, snap } from "$lib/state.svelte";
  import { api, dateToJd } from "$lib/api";
  import { useCurrentChart } from "$lib/useChart.svelte";
  import { answer, INTENTS, type Answer } from "$lib/interp/qa";
  import NoPerson from "$lib/components/NoPerson.svelte";
  import AiPanel from "$lib/components/AiPanel.svelte";
  import Wheel from "$lib/components/Wheel.svelte";
  import Segmented from "$lib/components/Segmented.svelte";
  import type { AspectEvent } from "$lib/types";

  const cur = useCurrentChart();
  let input = $state("");
  let thread = $state<{ q: string; a: Answer; aiOpen?: boolean }[]>([]);
  let upcoming = $state<AspectEvent[]>([]);
  let highlight = $state<string | null>(null);
  let scroller = $state<HTMLDivElement>();

  const groups = [...new Set(INTENTS.map((i) => i.group))];
  let group = $state(groups[0]);

  $effect(() => {
    const p = app.current;
    if (!p) return;
    const now = dateToJd(new Date());
    api.transits(snap(p.birth), { startJd: now, endJd: now + 365, movers: ["jupiter", "saturn", "uranus", "neptune", "pluto", "chiron", "node"], aspects: ["conjunction", "sextile", "square", "trine", "opposition"], orb: 1.5 }, snap(app.settings.chart))
      .then((e) => (upcoming = e));
  });

  async function ask(q: string) {
    if (!q.trim() || !cur.chart) return;
    thread = [...thread, { q, a: answer(cur.chart, q, upcoming) }];
    input = "";
    await tick();
    scroller?.scrollTo({ top: scroller.scrollHeight, behavior: "smooth" });
  }
</script>

{#if !app.current}
  <NoPerson />
{:else if cur.chart}
  <div class="ask">
    <section class="conv">
      <div class="head">
        <div class="title-row"><h1>問答</h1><span class="en">Ask the Chart</span></div>
        <p class="sub">從{app.current.name}的盤面挑重點，附上依據。規則生成，非 AI。</p>
      </div>
      <div class="msgs" bind:this={scroller}>
        {#if thread.length === 0}
          <div class="suggest">
            <Segmented small bind:value={group} options={groups.map((g) => [g, g] as [string, string])} />
            <div class="qs">
              {#each INTENTS.filter((i) => i.group === group).flatMap((i) => i.questions.slice(0, 2)) as q (q)}
                <button class="q-pick" onclick={() => ask(q)}>{q}</button>
              {/each}
            </div>
          </div>
        {/if}
        {#each thread as t, i (i)}
          <div class="q">{t.q}</div>
          <article class="a">
            <div class="a-tags"><span class="tag">規則生成</span>{#if t.a.intent}<span class="tag gold">{t.a.intent.group}</span>{/if}</div>
            {#each t.a.paragraphs as p, j (j)}<p class="para">{p}</p>{/each}
            {#if t.a.evidence.length}
              <div class="ev">
                <span class="ev-label">依據</span>
                {#each t.a.evidence as e (e.label)}
                  <button class="chip" onmouseenter={() => (highlight = e.keys[0] ?? null)} onmouseleave={() => (highlight = null)}>{e.label}</button>
                {/each}
              </div>
            {/if}
            {#if t.a.followups.length}
              <div class="ev">
                <span class="ev-label">接著問</span>
                {#each t.a.followups as f (f)}<button class="chip" onclick={() => ask(f)}>{f}</button>{/each}
              </div>
            {/if}
            {#if app.settings.ai.enabled && t.a.intent}
              {#if t.aiOpen}
                <AiPanel chart={cur.chart} mode="answer" question={t.q} context={`規則引擎的回答：\n${t.a.paragraphs.join("\n")}`} label="用 AI 再展開" />
              {:else}
                <button class="ghost more" onclick={() => (thread[i].aiOpen = true)}>用 AI 再展開</button>
              {/if}
            {/if}
          </article>
        {/each}
      </div>
      <form class="composer" onsubmit={(e) => { e.preventDefault(); ask(input); }}>
        <input bind:value={input} placeholder="問問你的星盤，例如：我適合什麼工作？" />
        <button class="primary" type="submit">提問</button>
      </form>
    </section>
    <aside class="side">
      <Wheel chart={cur.chart} bind:highlight showExtras={false} />
      <p class="hint">把滑鼠移到「依據」上，盤上會標出對應的星體。</p>
    </aside>
  </div>
{:else}
  <div class="empty"><span class="spinner"></span></div>
{/if}

<style>
  .ask { display: grid; grid-template-columns: minmax(0, 1fr) 440px; gap: 64px; height: 100vh; padding: var(--top) 56px 28px; }
  .conv { display: flex; flex-direction: column; min-height: 0; }
  .head { margin-bottom: 8px; }
  .head .title-row { margin-bottom: 8px; }
  .sub { color: var(--text-2); font-size: var(--fs-small); margin: 0; }
  .msgs { flex: 1; overflow-y: auto; overflow-x: hidden; display: flex; flex-direction: column; gap: 20px; padding: 24px 12px 24px 0; }
  .suggest { display: flex; flex-direction: column; gap: 20px; }
  .qs { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
  .q-pick {
    justify-content: flex-start; text-align: left; white-space: normal; min-height: 52px; padding: 12px 16px;
    border-radius: 12px; border-color: var(--line); background: rgba(17, 24, 49, .5); color: var(--text); font-size: var(--fs-body);
  }
  .q-pick:hover { border-color: var(--gold-dim); color: var(--gold-2); }
  .q { align-self: flex-end; max-width: 78%; padding: 10px 16px; border-radius: 16px 16px 4px 16px; background: rgba(212,178,106,.14); border: 1px solid rgba(212,178,106,.4); color: var(--gold-2); }
  .a { max-width: 92%; padding: 22px 24px; border: 1px solid var(--line); border-radius: 4px 16px 16px 16px; background: rgba(17, 24, 49, .55); display: flex; flex-direction: column; gap: 12px; }
  .a-tags { display: flex; gap: 6px; }
  .para { margin: 0; line-height: 2; }
  .ev { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; }
  .ev-label { font-size: var(--fs-note); color: var(--muted); width: 48px; flex: none; }
  .more { align-self: flex-start; padding-left: 0; }
  .composer { display: flex; gap: 10px; padding-top: 16px; border-top: 1px solid var(--line); }
  .composer input { flex: 1; height: 44px; font-size: var(--fs-body); border-radius: 22px; padding: 0 18px; }
  .composer button { height: 44px; border-radius: 22px; padding: 0 22px; }
  .side { align-self: start; padding-top: 12px; }
  .hint { color: var(--muted); font-size: var(--fs-note); text-align: center; }
  @media (max-width: 1200px) { .ask { grid-template-columns: 1fr; height: auto; } .side { display: none; } }
</style>
