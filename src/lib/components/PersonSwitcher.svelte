<script lang="ts">
  // 側欄的人物切換器：取代原生下拉選單
  import { goto } from "$app/navigation";
  import { fly } from "svelte/transition";
  import { cubicOut } from "svelte/easing";
  import { app } from "$lib/state.svelte";
  import type { Person } from "$lib/types";

  let open = $state(false);
  let root = $state<HTMLDivElement>();
  const cur = $derived(app.current);
  const sub = (p: Person) => `${p.birth.year} 年生${p.place.name ? `，${p.place.name}` : ""}`;

  function pick(id: string) {
    app.currentId = id;
    open = false;
  }
  $effect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => { if (!root?.contains(e.target as Node)) open = false; };
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") open = false; };
    window.addEventListener("mousedown", onDown);
    window.addEventListener("keydown", onKey);
    return () => { window.removeEventListener("mousedown", onDown); window.removeEventListener("keydown", onKey); };
  });
</script>

{#if cur}
  <div class="switcher" bind:this={root}>
    <button class="current" class:open onclick={() => (open = !open)} aria-haspopup="listbox" aria-expanded={open}>
      <span class="avatar">{cur.name.slice(0, 1)}</span>
      <span class="text">
        <span class="name">{cur.name}{#if cur.self}<span class="me">我</span>{/if}</span>
        <span class="sub">{sub(cur)}</span>
      </span>
      <svg class="chev" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="M7 10l5-5 5 5M7 14l5 5 5-5" />
      </svg>
    </button>
    {#if open}
      <div class="menu" role="listbox" transition:fly={{ y: -6, duration: 220, easing: cubicOut }}>
        {#each app.people as p (p.id)}
          <button class="item" role="option" aria-selected={p.id === cur.id} onclick={() => pick(p.id)}>
            <span class="avatar sm">{p.name.slice(0, 1)}</span>
            <span class="text">
              <span class="name">{p.name}{#if p.self}<span class="me">我</span>{/if}</span>
              <span class="sub">{sub(p)}</span>
            </span>
            {#if p.id === cur.id}
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
            {/if}
          </button>
        {/each}
        <div class="sep"></div>
        <button class="item manage" onclick={() => { open = false; goto("/people"); }}>管理人物庫</button>
      </div>
    {/if}
  </div>
{/if}

<style>
  .switcher { position: relative; }
  .current, .item {
    display: flex; align-items: center; gap: 12px; width: 100%; min-height: 0; padding: 8px 12px; text-align: left;
    border-radius: 10px; border: 1px solid transparent; background: transparent; justify-content: flex-start;
  }
  .current { border-color: var(--line); background: rgba(255, 255, 255, .025); }
  .current:hover, .current.open { border-color: var(--line-2); background: rgba(212, 178, 106, .06); }
  .avatar {
    flex: none; width: 34px; height: 34px; border-radius: 50%; display: grid; place-items: center;
    border: 1px solid var(--gold-dim); color: var(--gold-2); background: radial-gradient(circle at 35% 30%, rgba(241, 220, 164, .16), rgba(20, 27, 51, .9));
    font-family: var(--display); font-size: 19px; line-height: 1;
  }
  .avatar.sm { width: 30px; height: 30px; font-size: 17px; }
  .text { display: flex; flex-direction: column; gap: 3px; min-width: 0; flex: 1; }
  .name { color: var(--gold-2); font-size: var(--fs-ui); line-height: 20px; height: 20px; display: flex; align-items: center; gap: 6px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .me { flex: none; display: inline-flex; align-items: center; height: 18px; box-sizing: border-box; font-size: 11px; line-height: 1; padding: 0 6px; border-radius: 9px; border: 1px solid var(--gold-dim); color: var(--gold); }
  .sub { color: var(--muted); font-size: var(--fs-note); line-height: 1.2; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .chev { flex: none; color: var(--muted); }
  .menu {
    position: absolute; z-index: 40; top: calc(100% + 6px); left: 0; right: 0; padding: 6px; border-radius: 12px;
    background: rgba(20, 27, 51, .86); border: 1px solid var(--line-2);
    backdrop-filter: blur(20px) saturate(1.4); -webkit-backdrop-filter: blur(20px) saturate(1.4);
    box-shadow: 0 18px 40px rgba(0, 0, 0, .45);
    max-height: 60vh; overflow-y: auto;
  }
  .item { color: var(--gold); padding: 8px 10px; }
  .item:hover { background: rgba(212, 178, 106, .1); border-color: transparent; }
  .sep { height: 1px; background: var(--line); margin: 6px 4px; }
  .manage { color: var(--text-2); font-size: var(--fs-small); justify-content: center; }
</style>
