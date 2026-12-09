<script lang="ts">
  import { page } from "$app/state";
  import { allEntries, CATEGORIES } from "$lib/encyclopedia";

  const entries = allEntries();
  let q = $state("");
  let cat = $state("");
  let current = $state(page.url.searchParams.get("entry") ?? entries[0].id);
  const list = $derived(entries.filter((e) => (!cat || e.category === cat) && (!q || (e.title + (e.en ?? "") + e.summary + e.body.join("")).toLowerCase().includes(q.toLowerCase()))));
  const entry = $derived(entries.find((e) => e.id === current) ?? entries[0]);
</script>

<div class="enc">
  <aside class="idx">
    <div class="title-row"><h1>百科</h1><span class="en">Encyclopedia</span></div>
    <input bind:value={q} placeholder="搜尋詞條" />
    <div class="cats">
      <button class="chip" class:on={!cat} onclick={() => (cat = "")}>全部</button>
      {#each CATEGORIES as c (c)}<button class="chip" class:on={cat === c} onclick={() => (cat = c)}>{c}</button>{/each}
    </div>
    <div class="items">
      {#each list as e (e.id)}
        <button class="item" class:on={current === e.id} onclick={() => (current = e.id)}>
          <span class="it">{#if e.glyph}<span class="glyph">{e.glyph}</span>{/if}{e.title}</span><span class="ic">{e.category}</span>
        </button>
      {/each}
      {#if list.length === 0}<p class="none">沒有符合的詞條，換個關鍵字試試。</p>{/if}
    </div>
  </aside>
  <article class="prose">
    <div class="title-row">{#if entry.glyph}<span class="glyph big gold">{entry.glyph}</span>{/if}<h1>{entry.title}</h1>{#if entry.en}<span class="en">{entry.en}</span>{/if}</div>
    <p class="cat">{entry.category}</p>
    <p class="lead">{entry.summary}</p>
    {#each entry.body as p, i (i)}<p>{p}</p>{/each}
    {#if entry.related?.length}
      <div class="related">
        <span class="label">相關詞條</span>
        {#each entry.related as r (r)}
          {@const e = entries.find((x) => x.id === r)}
          {#if e}<button class="chip" onclick={() => (current = r)}>{e.title}</button>{/if}
        {/each}
      </div>
    {/if}
  </article>
</div>

<style>
  .enc { display: grid; grid-template-columns: 300px minmax(0, 720px); gap: 72px; padding: var(--top) 56px 24px; max-width: 1180px; height: 100vh; box-sizing: border-box; }
  .idx { display: flex; flex-direction: column; gap: 16px; position: sticky; top: var(--top); align-self: start; max-height: calc(100vh - var(--top) - 24px); }
  .idx .title-row { margin-bottom: 4px; }
  .cats { display: flex; flex-wrap: wrap; gap: 5px; }
  .cats .chip { min-height: 28px; padding: 0 10px; font-size: var(--fs-note); }
  .items { overflow-y: auto; display: flex; flex-direction: column; margin: 0 -8px; padding: 0 8px; }
  .item { display: flex; justify-content: space-between; align-items: center; min-height: 40px; border: 0; border-radius: 8px; text-align: left; padding: 0 12px; }
  .item.on { background: rgba(212,178,106,.12); color: var(--gold-2); }
  .it { display: flex; align-items: baseline; gap: 4px; }
  .ic { font-size: var(--fs-note); color: var(--muted); }
  .none { color: var(--muted); font-size: var(--fs-small); padding: 12px; }
  .enc > .prose { overflow-y: auto; min-height: 0; padding-bottom: 24px; }
  .big { font-size: 56px; }
  .cat { color: var(--muted); font-size: var(--fs-small); margin: -8px 0 24px; }
  .related { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin-top: 40px; padding-top: 20px; border-top: 1px solid var(--line); }
  .related .label { margin: 0 8px 0 0; }
</style>
