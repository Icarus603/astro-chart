<script lang="ts">
  import type { Chart } from "$lib/types";
  import { ELEMENT_NAMES, MODALITY_NAMES, bodyName, SHAPE_NAMES, glyph } from "$lib/labels";
  let { chart }: { chart: Chart } = $props();
  const els = $derived(Object.entries(chart.stats.elements));
  const maxE = $derived(Math.max(...els.map(([, v]) => v), 1));
  const mods = $derived(Object.entries(chart.stats.modalities));
  const maxM = $derived(Math.max(...mods.map(([, v]) => v), 1));
  const colors: Record<string, string> = { fire: "#d99a72", earth: "#a8b98a", air: "#9fb7d9", water: "#8f9fd0" };
</script>

<div class="col">
  <div>
    <h4>元素</h4>
    {#each els as [k, v] (k)}
      <div class="bar-row">
        <span class="lbl">{ELEMENT_NAMES[k]}</span>
        <div class="bar"><div class="fill" style="width:{(v / maxE) * 100}%; background:{colors[k]}"></div></div>
        <span class="members">{#each chart.stats.elementCounts[k] as b (b)}<span class="glyph">{glyph(b)}</span>{/each}</span>
      </div>
    {/each}
  </div>
  <div>
    <h4>模式</h4>
    {#each mods as [k, v] (k)}
      <div class="bar-row">
        <span class="lbl">{MODALITY_NAMES[k]}</span>
        <div class="bar"><div class="fill" style="width:{(v / maxM) * 100}%"></div></div>
        <span class="members">{#each chart.stats.modalityCounts[k] as b (b)}<span class="glyph">{glyph(b)}</span>{/each}</span>
      </div>
    {/each}
  </div>
  <div class="grid2 small">
    <div class="card flat">
      <div class="muted tiny">陰陽（陽性／陰性）</div>
      <div class="serif gold">{chart.stats.polarity[0].toFixed(1)} ／ {chart.stats.polarity[1].toFixed(1)}</div>
    </div>
    <div class="card flat">
      <div class="muted tiny">盤型</div>
      <div class="serif gold">{SHAPE_NAMES[chart.shape]}</div>
    </div>
    {#if chart.timeKnown}
      <div class="card flat">
        <div class="muted tiny">半球（東／西／下／上）</div>
        <div class="serif gold">{chart.stats.hemispheres.join(" ／ ")}</div>
      </div>
      <div class="card flat">
        <div class="muted tiny">角宮／續宮／果宮</div>
        <div class="serif gold">{chart.stats.angular} ／ {chart.stats.succedent} ／ {chart.stats.cadent}</div>
      </div>
      <div class="card flat">
        <div class="muted tiny">四象限</div>
        <div class="serif gold">{chart.stats.quadrants.join(" ／ ")}</div>
      </div>
      <div class="card flat">
        <div class="muted tiny">空宮</div>
        <div class="serif gold">{chart.stats.emptyHouses.join("、") || "無"}</div>
      </div>
    {/if}
    <div class="card flat">
      <div class="muted tiny">日夜盤</div>
      <div class="serif gold">{chart.dayChart ? "日間盤" : "夜間盤"}</div>
    </div>
    <div class="card flat">
      <div class="muted tiny">最終定位星</div>
      <div class="serif gold">{chart.rulership.finalDispositors.map(bodyName).join("、") || "無（循環）"}</div>
    </div>
  </div>
</div>

<style>
  .bar-row { display: grid; grid-template-columns: 48px 1fr 220px; gap: 10px; align-items: center; margin-bottom: 6px; }
  .lbl { color: var(--text-2); font-size: var(--fs-small); }
  .bar { height: 8px; background: rgba(255,255,255,.05); border-radius: 4px; overflow: hidden; }
  .fill { height: 100%; background: var(--gold); border-radius: 4px; transition: width .5s; }
  .members { color: var(--text-2); font-size: var(--fs-small); }
</style>
