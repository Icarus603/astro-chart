<script lang="ts">
  import { api } from "$lib/api";
  import type { City } from "$lib/types";

  let { onpick, placeholder = "搜尋城市（中文、英文、拼音皆可）" }: { onpick: (c: City) => void; placeholder?: string } = $props();
  let q = $state("");
  let results = $state<City[]>([]);
  let open = $state(false);
  let active = $state(0);
  let timer: ReturnType<typeof setTimeout>;
  const regionName = new Intl.DisplayNames(["zh-Hant"], { type: "region" });

  function search() {
    clearTimeout(timer);
    timer = setTimeout(async () => {
      results = q.trim() ? await api.searchCities(q) : [];
      open = results.length > 0;
      active = 0;
    }, 120);
  }
  function pick(c: City) {
    onpick(c);
    q = "";
    open = false;
  }
  function key(e: KeyboardEvent) {
    if (!open) return;
    if (e.key === "ArrowDown") { active = Math.min(active + 1, results.length - 1); e.preventDefault(); }
    else if (e.key === "ArrowUp") { active = Math.max(active - 1, 0); e.preventDefault(); }
    else if (e.key === "Enter") { pick(results[active]); e.preventDefault(); }
    else if (e.key === "Escape") open = false;
  }
  function country(code: string) {
    try { return regionName.of(code) ?? code; } catch { return code; }
  }
</script>

<div class="cs">
  <input bind:value={q} oninput={search} onkeydown={key} onblur={() => setTimeout(() => (open = false), 150)} {placeholder} />
  {#if open}
    <ul class="list">
      {#each results as c, i (c.id)}
        <li class:on={i === active}>
          <button type="button" class="ghost" onmousedown={() => pick(c)}>
            <span>{c.zh[0] ?? c.name}</span>
            <span class="muted small">{c.zh[0] ? c.name + "，" : ""}{c.region ? c.region + "，" : ""}{country(c.country)}</span>
            <span class="tz tiny muted">{c.tz}</span>
          </button>
        </li>
      {/each}
    </ul>
  {/if}
</div>

<style>
  .cs { position: relative; }
  input { width: 100%; }
  .list {
    position: absolute; z-index: 20; top: calc(100% + 4px); left: 0; right: 0; list-style: none; margin: 0; padding: 4px;
    background: var(--bg-3); border: 1px solid var(--line-2); border-radius: 10px; max-height: 320px; overflow-y: auto;
  }
  .list button { width: 100%; display: flex; gap: 8px; align-items: baseline; text-align: left; border: 0; padding: 6px 8px; }
  .list li.on button { background: rgba(212, 178, 106, .1); }
  .tz { margin-left: auto; }
</style>
