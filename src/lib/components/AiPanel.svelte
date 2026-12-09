<script lang="ts">
  import { onDestroy } from "svelte";
  import { app } from "$lib/state.svelte";
  import { chartBrief, runAi, md, type AiRun } from "$lib/ai";
  import type { Chart } from "$lib/types";

  interface Props {
    chart: Chart;
    mode: "report" | "answer" | "relation" | "forecast";
    /** 額外脈絡：例如偽 AI 的回答、關係資料、行運清單 */
    context?: string;
    question?: string;
    label?: string;
  }
  let { chart, mode, context = "", question = "", label }: Props = $props();
  let run = $state<AiRun | null>(null);
  let cancel: (() => void) | null = null;
  let follow = $state("");
  let thread = $state<{ q: string; a: string }[]>([]);
  let pendingQ = $state("");

  const TASK: Record<string, string> = {
    report: "請根據以上資料，為這個人寫一篇完整、連貫、約 1500 字的星盤解讀。先用一段話描繪整體輪廓，再依性格、情感、關係、事業與人生課題展開，最後給三個具體可行的建議。",
    answer: "請針對使用者的問題，根據以上資料寫一段深入、具體的回答（約 500 字），先直接回答，再說明依據，最後給一個建議。",
    relation: "請根據以上兩人與關係盤的資料，寫一篇約 1200 字的關係解讀：吸引點、相處模式、可能的摩擦與成長課題，最後給這段關係三個具體建議。",
    forecast: "請根據以上本命盤與接下來的行運、推運資料，寫一篇約 1000 字的近期運勢整合，依時間順序說明重點時期與主題，最後給具體建議。",
  };

  function prompt(extra = "") {
    const name = app.current?.name ?? "使用者";
    return [chartBrief(chart, name), context && `【補充資料】\n${context}`, question && `【使用者的問題】\n${question}`, `【任務】\n${TASK[mode]}`, extra]
      .filter(Boolean)
      .join("\n\n");
  }

  async function start() {
    thread = [];
    pendingQ = "";
    cancel = await runAi(prompt(), (r) => (run = r));
  }
  async function ask() {
    if (!follow.trim() || !run?.sessionId) return;
    thread = [...thread, { q: pendingQ, a: run.text }];
    pendingQ = follow;
    follow = "";
    const sid = run.sessionId;
    cancel = await runAi(`使用者追問：${pendingQ}\n請延續前面的解讀回答，仍然只根據前面提供的盤面資料。`, (r) => (run = { ...r, sessionId: r.sessionId ?? sid }), sid);
  }
  onDestroy(() => { if (run?.status === "running") cancel?.(); });
</script>

<div class="ai card">
  <div class="row">
    <span class="tag gold">AI 生成</span>
    <span class="small muted">經由本機 Claude Code，會使用你的 Claude 訂閱額度</span>
    <span class="spacer"></span>
    {#if run?.status === "running"}
      <span class="spinner"></span>
      <button class="ghost" onclick={() => cancel?.()}>停止</button>
    {:else}
      <button class="primary" onclick={start}>{run ? "重新生成" : (label ?? "用 AI 深入整合")}</button>
    {/if}
  </div>
  {#each thread as h, i (i)}
    {#if h.q}<div class="q small gold">追問：{h.q}</div>{/if}
    <div class="prose out">{@html md(h.a)}</div>
  {/each}
  {#if pendingQ}<div class="q small gold">追問：{pendingQ}</div>{/if}
  {#if run?.text}
    <div class="prose out">{@html md(run.text)}</div>
  {/if}
  {#if run?.status === "error"}
    <p class="small" style="color:var(--danger)">{run.error}</p>
    <p class="tiny muted">可以到「設定」測試 Claude Code 連線。偽 AI 的內容不受影響。</p>
  {/if}
  {#if run?.status === "done" && run.sessionId}
    <div class="row">
      <input class="grow" bind:value={follow} placeholder="針對這段解讀繼續追問…" onkeydown={(e) => e.key === "Enter" && ask()} />
      <button onclick={ask}>追問</button>
    </div>
  {/if}
</div>

<style>
  .ai { display: flex; flex-direction: column; gap: 12px; font-family: var(--sans); }
  .out :global(h3), .out :global(h4) { margin-top: 1em; }
  .q { margin-top: 6px; }
</style>
