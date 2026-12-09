<script lang="ts">
  import type { Chart } from "$lib/types";
  import { glyph, bodyName, ASPECT_GLYPHS, ASPECT_NAMES, aspectNature } from "$lib/labels";
  let { chart, onpick, highlight = $bindable(null) }: { chart: Chart; onpick?: (a: string, b: string) => void; highlight?: string | null } = $props();
  const keys = $derived(chart.bodies.filter((b) => !["dsc", "ic", "snode", "vertex"].includes(b.key)).map((b) => b.key));
  const find = (a: string, b: string) => chart.aspects.find((x) => (x.a === a && x.b === b) || (x.a === b && x.b === a));
</script>

<div class="grid-wrap">
  <table class="grid">
    <tbody>
      {#each keys as row, i (row)}
        <tr>
          {#each keys.slice(0, i) as col (col)}
            {@const a = find(row, col)}
            <td class:has={!!a} class:hl={highlight === row || highlight === col}
              title={a ? `${bodyName(row)} ${ASPECT_NAMES[a.kind]} ${bodyName(col)}（容許度 ${a.orb.toFixed(1)}°）` : ""}
              onclick={() => a && onpick?.(row, col)}>
              {#if a}<span class="glyph {aspectNature(a.kind)}">{ASPECT_GLYPHS[a.kind]}</span><span class="orb">{a.orb.toFixed(0)}</span>{/if}
            </td>
          {/each}
          <th class="glyph diag" onmouseenter={() => (highlight = row)} onmouseleave={() => (highlight = null)}>{glyph(row)}</th>
        </tr>
      {/each}
    </tbody>
  </table>
</div>

<style>
  .grid-wrap { overflow-x: auto; }
  .grid { width: auto; border-collapse: separate; border-spacing: 1px; }
  .grid td, .grid th { width: 32px; height: 32px; padding: 0; text-align: center; border: 0; font-size: 15px; position: relative; }
  .grid td { background: rgba(255, 255, 255, .025); }
  .grid td.has { cursor: pointer; background: rgba(212, 178, 106, .06); }
  .grid td.hl { background: rgba(212, 178, 106, .14); }
  .diag { color: var(--gold); font-size: 16px; background: rgba(212,178,106,.1); border-radius: 4px; }
  .orb { position: absolute; right: 2px; bottom: 1px; font-size: 10px; line-height: 1; color: var(--muted); font-variant-numeric: tabular-nums; }
  .harmonious { color: var(--harmonious); }
  .tense { color: var(--tense); }
  .neutral { color: var(--neutral); }
  .minor { color: var(--minor); }
</style>
