<script lang="ts">
  // 精簡的人物選擇器（頭像＋名字），用在關係頁等需要並排挑人的地方
  import { fly } from "svelte/transition";
  import { cubicOut } from "svelte/easing";
  import { app } from "$lib/state.svelte";

  let { value = $bindable(), exclude = null, label = "選擇人物" }: { value: string | null; exclude?: string | null; label?: string } = $props();
  let open = $state(false);
  let root = $state<HTMLDivElement>();
  const cur = $derived(app.person(value));

  $effect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => { if (!root?.contains(e.target as Node)) open = false; };
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") open = false; };
    window.addEventListener("mousedown", onDown);
    window.addEventListener("keydown", onKey);
    return () => { window.removeEventListener("mousedown", onDown); window.removeEventListener("keydown", onKey); };
  });
</script>

<div class="picker" bind:this={root}>
  <button class="cur" class:open onclick={() => (open = !open)} aria-haspopup="listbox" aria-expanded={open} aria-label={label}>
    <span class="avatar">{cur?.name.slice(0, 1) ?? "？"}</span>
    <span class="name">{cur?.name ?? label}</span>
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 10l5-5 5 5M7 14l5 5 5-5" /></svg>
  </button>
  {#if open}
    <div class="menu" role="listbox" transition:fly={{ y: -6, duration: 200, easing: cubicOut }}>
      {#each app.people.filter((p) => p.id !== exclude) as p (p.id)}
        <button class="item" role="option" aria-selected={p.id === value} onclick={() => { value = p.id; open = false; }}>
          <span class="avatar sm">{p.name.slice(0, 1)}</span>
          <span class="name">{p.name}</span>
          {#if p.id === value}<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>{/if}
        </button>
      {/each}
    </div>
  {/if}
</div>

<style>
  .picker { position: relative; display: inline-block; }
  .cur, .item { display: flex; align-items: center; gap: 10px; min-height: 0; border-radius: 999px; justify-content: flex-start; }
  .cur { padding: 5px 14px 5px 5px; border: 1px solid var(--line-2); background: rgba(255, 255, 255, .025); color: var(--muted); }
  .cur:hover, .cur.open { border-color: var(--gold-dim); background: rgba(212, 178, 106, .07); }
  .avatar {
    flex: none; width: 30px; height: 30px; border-radius: 50%; display: grid; place-items: center;
    border: 1px solid var(--gold-dim); color: var(--gold-2); font-family: var(--display); font-size: 17px; line-height: 1;
    background: radial-gradient(circle at 35% 30%, rgba(241, 220, 164, .16), rgba(20, 27, 51, .9));
  }
  .avatar.sm { width: 26px; height: 26px; font-size: 15px; }
  .name { color: var(--gold-2); font-size: var(--fs-ui); white-space: nowrap; }
  .menu {
    position: absolute; z-index: 40; top: calc(100% + 6px); left: 0; min-width: 200px; padding: 6px; border-radius: 12px;
    background: rgba(20, 27, 51, .9); border: 1px solid var(--line-2);
    backdrop-filter: blur(20px) saturate(1.4); -webkit-backdrop-filter: blur(20px) saturate(1.4);
    box-shadow: 0 18px 40px rgba(0, 0, 0, .45); max-height: 50vh; overflow-y: auto;
  }
  .item { width: 100%; padding: 6px 10px 6px 6px; border: 0; border-radius: 8px; color: var(--gold); }
  .item:hover { background: rgba(212, 178, 106, .1); }
  .item .name { flex: 1; text-align: left; }
</style>
