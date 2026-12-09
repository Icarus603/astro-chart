<script lang="ts">
  import type { Chart } from "$lib/types";
  import { glyph, bodyName, fmtDeg, SIGN_GLYPHS, DIGNITY_NAMES, SOLAR_PHASE_NAMES } from "$lib/labels";
  let { chart, selected = $bindable(null), highlight = $bindable(null) }: { chart: Chart; selected?: string | null; highlight?: string | null } = $props();
</script>

<table>
  <thead><tr><th></th><th>位置</th>{#if chart.timeKnown}<th>宮</th>{/if}<th>狀態</th></tr></thead>
  <tbody>
    {#each chart.bodies.filter((b) => !["dsc", "ic"].includes(b.key)) as b (b.key)}
      <tr class="clickable" class:sel={selected === b.key} class:hl={highlight === b.key}
        onclick={() => (selected = b.key)} onmouseenter={() => (highlight = b.key)} onmouseleave={() => (highlight = null)}>
        <td><span class="name"><span class="glyph gold">{glyph(b.key)}</span>{bodyName(b.key)}</span></td>
        <td><span class="pos"><span class="glyph sign">{SIGN_GLYPHS[b.sign]}</span>{fmtDeg(b.lon)}</span></td>
        {#if chart.timeKnown}<td class="muted">{b.kind === "angle" ? "" : b.house}</td>{/if}
        <td><span class="status">
          {#if b.retrograde}<span class="tag tense">逆行</span>{/if}
          {#if b.stationary}<span class="tag">停滯</span>{/if}
          {#if b.dignity.essential}<span class="tag" class:gold={b.dignity.essential === "domicile" || b.dignity.essential === "exaltation"}>{DIGNITY_NAMES[b.dignity.essential]}</span>{/if}
          {#if b.solarPhase}<span class="tag">{SOLAR_PHASE_NAMES[b.solarPhase]}</span>{/if}
          {#if b.outOfBounds}<span class="tag">出界</span>{/if}
        </span></td>
      </tr>
    {/each}
  </tbody>
</table>

<style>
  .name, .pos { display: inline-flex; align-items: center; gap: 6px; }
  .pos { color: var(--text-2); }
  .sign { color: var(--gold-dim); }
  .status { display: flex; gap: 4px; flex-wrap: wrap; }
  tr.sel td, tr.hl td { background: rgba(212, 178, 106, .08); }
</style>
