<script lang="ts">
  import MoonPhase from "$lib/components/MoonPhase.svelte";
  const PHASES: [number, string][] = [[0, "新月"], [45, "眉月"], [90, "上弦月"], [135, "盈凸月"], [180, "滿月"], [225, "虧凸月"], [270, "下弦月"], [315, "殘月"]];
</script>

<div class="page wide">
  <div class="title-row"><h1>月相</h1><span class="en">Lunar Phases</span></div>
  <p class="dim">月面取自 NASA LRO 的實測資料，依日月角距逐像素計算光照。</p>
  <div class="grid">
    {#each PHASES as [a, n] (a)}
      <figure><MoonPhase angle={a} size={150} /><figcaption>{n}<small>{a}°</small></figcaption></figure>
    {/each}
  </div>
</div>

<style>
  .page { padding: var(--top) 56px 72px; }
  .grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 40px 24px; margin-top: 40px; justify-items: center; }
  figure { margin: 0; display: flex; flex-direction: column; align-items: center; gap: 14px; }
  figcaption { font-family: var(--display); font-size: var(--d-3); color: var(--gold-2); display: flex; align-items: baseline; gap: 10px; }
  small { font-family: var(--sans); font-size: var(--fs-note); color: var(--muted); }
</style>
