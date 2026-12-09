<script lang="ts">
  import type { Chart } from "$lib/types";
  import { describeBody } from "$lib/interp/engine";
  import { PLANETS } from "$lib/corpus/base";
  import { glyph, bodyName, fmtDeg, BODY_EN } from "$lib/labels";
  let { chart, bodyKey }: { chart: Chart; bodyKey: string } = $props();
  const d = $derived(describeBody(chart, bodyKey));
  const b = $derived(chart.bodies.find((x) => x.key === bodyKey));
  const info = $derived(PLANETS[bodyKey]);
  let deep = $state<Record<number, boolean>>({});
</script>

{#if b}
  <div class="detail fade-in">
    <header>
      <span class="glyph big gold">{glyph(bodyKey)}</span>
      <div>
        <div class="title-row"><h2>{bodyName(bodyKey)}</h2><span class="en">{BODY_EN[bodyKey]}</span></div>
        <p class="pos">{fmtDeg(b.lon)}{chart.timeKnown && b.kind !== "angle" ? `，第 ${b.house} 宮` : ""}{b.retrograde ? "，逆行" : ""}</p>
      </div>
    </header>
    {#if info}<p class="role">代表{info.role}。關鍵字：{info.keywords.join("、")}。</p>{/if}
    {#each d.parts as part, i (i)}
      <section class="part">
        <div class="part-head">
          <h4>{part.label}</h4>
          {#if part.text.deep}<button class="ghost tiny-btn" onclick={() => (deep[i] = !deep[i])}>{deep[i] ? "收合" : "深入"}</button>{/if}
        </div>
        <p class="one">{part.text.one}</p>
        {#if part.text.text !== part.text.one}<p class="small-prose">{part.text.text}</p>{/if}
        {#if deep[i] && part.text.deep}<p class="deep">{part.text.deep}</p>{/if}
      </section>
    {/each}
  </div>
{/if}

<style>
  .detail { margin-top: 12px; }
  header { display: flex; align-items: center; gap: 16px; margin-bottom: 10px; }
  .big { font-size: 64px; }
  header h2 { margin: 0; }
  .pos { margin: 4px 0 0; color: var(--text-2); font-variant-numeric: tabular-nums; }
  .role { color: var(--muted); font-size: var(--fs-small); margin-bottom: 8px; }
  .part { padding: 18px 0; border-top: 1px solid var(--line); }
  .part-head { display: flex; align-items: center; justify-content: space-between; }
  .part-head h4 { margin: 0; }
  .tiny-btn { min-height: 28px; font-size: var(--fs-small); padding: 0 10px; }
  .one { color: var(--gold-2); font-size: var(--fs-lead); line-height: 1.7; margin: 8px 0; font-family: var(--serif); }
  .deep { color: var(--text-2); font-size: var(--fs-small); line-height: 1.9; border-left: 1.5px solid var(--gold-dim); padding-left: 14px; margin: 10px 0 0; }
</style>
