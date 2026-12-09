<script lang="ts">
  import { tick } from "svelte";
  import { app } from "$lib/state.svelte";
  import { aiChat } from "$lib/aiChat.svelte";
  import { md } from "$lib/ai";
  import Icon from "$lib/components/Icon.svelte";

  let input = $state("");
  let scroller = $state<HTMLDivElement>();
  const chat = aiChat;

  $effect(() => { if (app.loaded) chat.load().then(() => chat.ensureDefault()); });
  const when = (iso: string) => {
    const d = new Date(iso), n = new Date();
    return d.toDateString() === n.toDateString() ? d.toLocaleTimeString("zh-TW", { hour: "2-digit", minute: "2-digit", hour12: false }) : d.toLocaleDateString("zh-TW", { month: "numeric", day: "numeric" });
  };

  const STARTERS = [
    "幫我看看我最近這段時間的整體狀態",
    "我最近在感情上有點迷惘，可以從盤裡找到線索嗎？",
    "我適合什麼樣的工作與生活節奏？",
    "今年有哪些時期要特別留意？",
  ];

  async function send(t = input) {
    if (!t.trim()) return;
    input = "";
    const p = chat.send(t);
    await tick();
    scroller?.scrollTo({ top: scroller.scrollHeight });
    await p;
  }
  // 串流時跟著捲到底
  $effect(() => {
    void chat.messages.at(-1)?.text;
    if (scroller && scroller.scrollHeight - scroller.scrollTop - scroller.clientHeight < 160) scroller.scrollTo({ top: scroller.scrollHeight });
  });
</script>

<div class="shell" class:solo={!(app.settings.ai.enabled && app.people.length)}>
{#if app.settings.ai.enabled && app.people.length}
<aside class="rail">
  <button class="new" onclick={() => chat.newChat()}><Icon name="plus" size={16} />新對話</button>
  <p class="label">歷史對話</p>
  <div class="convs">
    {#each chat.convs.filter((c) => c.messages.length || c.id === chat.currentId) as c (c.id)}
      <div class="conv" class:on={c.id === chat.currentId}>
        <button class="conv-main" onclick={() => chat.open(c.id)}><span class="ct">{c.title}</span><span class="cd">{c.messages.length ? when(c.updatedAt) : ""}</span></button>
        <button class="conv-x" aria-label="刪除這段對話" onclick={() => chat.remove(c.id)}><Icon name="close" size={14} /></button>
      </div>
    {/each}
  </div>
  <p class="tiny muted">對話會存在這台電腦上，重開 App 後還在，也能接著聊。</p>
</aside>
{/if}
<div class="chat">
  <header class="head">
    <div class="title-row"><h1>AI 對話</h1><span class="en">Talk with Claude</span></div>
    <p class="sub">直接和 Claude 聊。它看得到你在人物庫登記的資料與星盤，由本機的 Claude Code 回答。</p>
  </header>

  {#if !app.settings.ai.enabled}
    <div class="gate">
      <h2>AI 還沒開啟</h2>
      <p class="dim">這是選配功能，預設關閉。開啟前請先看過設定裡的說明：對話內容與你選的人物資料會送到 Anthropic 處理，並使用你自己的 Claude 訂閱額度。</p>
      <a class="btn primary" href="/settings">到設定開啟</a>
    </div>
  {:else if app.people.length === 0}
    <div class="gate"><h2>還沒有人物</h2><p class="dim">先到人物庫新增出生資料，AI 才有東西可以看。</p><a class="btn primary" href="/people?new=1">新增人物</a></div>
  {:else}
    <section class="ctx" class:locked={chat.locked}>
      <span class="label">讓 Claude 知道</span>
      <div class="who">
        {#each app.people as p (p.id)}
          <button class="chip" class:on={chat.included.includes(p.id)} disabled={chat.locked} onclick={() => chat.toggle(p.id)}>{p.name}{p.id === app.self?.id ? "（我）" : ""}</button>
        {/each}
      </div>
      <label class="opt small"><input type="checkbox" bind:checked={chat.includeBirth} disabled={chat.locked} /> 出生日期與地點</label>
      <label class="opt small"><input type="checkbox" bind:checked={chat.includeTransits} disabled={chat.locked} /> 未來一年行運</label>
      <label class="opt small"><input type="checkbox" bind:checked={chat.includeHistory} disabled={chat.locked} /> 先前的對話</label>
      {#if chat.locked}<button class="ghost" onclick={() => chat.newChat()}><Icon name="plus" size={16} />新對話</button>{/if}
    </section>
    <p class="note small muted">
      {#if chat.locked}這段對話的背景資料已經送出。要換人物或選項，請開新對話。{:else}送出第一句話時，才會把以上人物的名字、標籤、備註與星盤，一併交給 Claude；有勾選「先前的對話」時，也會告訴它歷史對話存放的位置，由它視需要自己讀取；星盤由 App 先算好，Claude 不會自己計算。{/if}
    </p>

    <div class="msgs" bind:this={scroller}>
      {#if chat.messages.length === 0}
        <div class="starters">
          {#each STARTERS as s (s)}<button class="starter" disabled={chat.included.length === 0} onclick={() => send(s)}>{s}</button>{/each}
        </div>
      {/if}
      {#each chat.messages as m, i (i)}
        {#if m.role === "user"}
          <div class="u">{m.text}</div>
        {:else}
          <article class="a">
            {#if m.text}<div class="prose out">{@html md(m.text)}</div>{:else if !m.error}<span class="spinner"></span>{/if}
            {#if m.error}<p class="small" style="color:var(--danger)">{m.error}</p><p class="tiny muted">可以到「設定」測試 Claude Code 連線。</p>{/if}
          </article>
        {/if}
      {/each}
      {#if chat.preparing}<p class="small muted"><span class="spinner"></span> 正在整理星盤與行運資料…</p>{/if}
    </div>

    <form class="composer" onsubmit={(e) => { e.preventDefault(); send(); }}>
      <input bind:value={input} placeholder={chat.included.length ? "想聊什麼都可以…" : "先在上面選至少一個人"} disabled={chat.included.length === 0} />
      {#if chat.busy}
        <button type="button" onclick={() => chat.stop()}>停止</button>
      {:else}
        <button class="primary" disabled={!input.trim() || chat.included.length === 0 || chat.preparing}>送出</button>
      {/if}
    </form>
  {/if}
</div>
</div>

<style>
  .shell { display: grid; grid-template-columns: auto minmax(0, 1fr); height: 100vh; max-width: 1180px; margin: 0 auto; padding: 0 56px; box-sizing: border-box; gap: 40px; }
  .shell.solo { grid-template-columns: minmax(0, 1fr); }
  .rail { width: 224px; padding: var(--top) 0 28px; display: flex; flex-direction: column; gap: 12px; min-height: 0; }
  .rail .new { height: 40px; justify-content: center; border-radius: 20px; border-color: var(--gold-dim); color: var(--gold-2); }
  .rail .label { margin: 8px 4px 0; }
  .convs { flex: 1; min-height: 0; overflow-y: auto; display: flex; flex-direction: column; gap: 2px; }
  .conv { position: relative; display: flex; align-items: center; border-radius: 8px; }
  .conv.on { background: rgba(212, 178, 106, .12); }
  .conv-main { flex: 1; min-width: 0; height: 40px; display: flex; align-items: center; justify-content: space-between; gap: 8px; border: 0; background: transparent; padding: 0 12px; text-align: left; }
  .conv-main:hover { background: rgba(212, 178, 106, .06); }
  .conv.on .conv-main { color: var(--gold-2); }
  .ct { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: var(--fs-small); }
  .cd { flex: none; font-size: var(--fs-note); color: var(--muted); }
  .conv-x { position: absolute; right: 4px; width: 28px; height: 28px; padding: 0; border: 0; border-radius: 14px; background: rgba(8, 12, 26, .9); color: var(--muted); display: none; align-items: center; justify-content: center; }
  .conv:hover .conv-x { display: flex; }
  .conv:hover .cd { visibility: hidden; }
  .conv-x:hover { color: var(--danger); }
  .chat { display: flex; flex-direction: column; height: 100vh; width: 100%; max-width: 820px; margin: 0 auto; padding: var(--top) 0 28px; box-sizing: border-box; min-width: 0; }
  .head .title-row { margin-bottom: 8px; }
  .sub { color: var(--text-2); font-size: var(--fs-small); margin: 0; }
  .gate { margin-top: 48px; display: flex; flex-direction: column; align-items: flex-start; gap: 14px; max-width: 560px; }
  .ctx { display: flex; flex-wrap: wrap; align-items: center; gap: 10px 14px; margin-top: 20px; padding: 14px 16px; border: 1px solid var(--line); border-radius: 12px; background: rgba(17, 24, 49, .45); }
  .ctx .label { margin: 0; }
  .who { display: flex; flex-wrap: wrap; gap: 6px; }
  .opt { display: flex; align-items: center; gap: 6px; color: var(--text-2); }
  .ctx.locked { opacity: .7; }
  .note { margin: 10px 4px 0; }
  .msgs { flex: 1; min-height: 0; overflow-y: auto; overflow-x: hidden; display: flex; flex-direction: column; gap: 18px; padding: 20px 8px 20px 0; }
  .starters { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; margin-top: 8px; }
  .starter { justify-content: flex-start; text-align: left; white-space: normal; min-height: 56px; padding: 12px 16px; border-radius: 12px; border-color: var(--line); background: rgba(17, 24, 49, .5); color: var(--text); font-size: var(--fs-body); }
  .starter:hover:not(:disabled) { border-color: var(--gold-dim); color: var(--gold-2); }
  .u { align-self: flex-end; max-width: 78%; padding: 10px 16px; border-radius: 16px 16px 4px 16px; background: rgba(212,178,106,.14); border: 1px solid rgba(212,178,106,.4); color: var(--gold-2); white-space: pre-wrap; }
  .a { max-width: 94%; padding: 18px 22px; border: 1px solid var(--line); border-radius: 4px 16px 16px 16px; background: rgba(17, 24, 49, .55); font-family: var(--sans); }
  .out :global(h3), .out :global(h4) { margin-top: 1em; }
  .out :global(p) { margin: 0 0 .8em; }
  .composer { display: flex; gap: 10px; padding-top: 16px; border-top: 1px solid var(--line); }
  .composer input { flex: 1; height: 44px; font-size: var(--fs-body); border-radius: 22px; padding: 0 18px; }
  .composer button { height: 44px; border-radius: 22px; padding: 0 22px; }
</style>
