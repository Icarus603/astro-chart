<script lang="ts">
  import { app } from "$lib/state.svelte";
  import { api } from "$lib/api";
  import { useCurrentChart } from "$lib/useChart.svelte";
  import { buildReport, reportToMarkdown } from "$lib/interp/report";
  import { saveText } from "$lib/exporter";
  import NoPerson from "$lib/components/NoPerson.svelte";
  import AiPanel from "$lib/components/AiPanel.svelte";
  import Icon from "$lib/components/Icon.svelte";

  const cur = useCurrentChart();
  const report = $derived(cur.chart ? buildReport(cur.chart, app.current?.name ?? "你") : null);
  let showEvidence = $state(false);
  let active = $state("");
  // 目錄跟著閱讀位置走：哪一節的標題進入畫面上方，就標示哪一節
  $effect(() => {
    void report;
    const scroller = document.querySelector("main");
    if (!scroller) return;
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) if (e.isIntersecting) active = e.target.id;
    }, { root: scroller, rootMargin: "0px 0px -70% 0px" });
    requestAnimationFrame(() => document.querySelectorAll("article section[id]").forEach((el) => io.observe(el)));
    return () => io.disconnect();
  });
</script>

{#if !app.current}
  <NoPerson />
{:else if report && cur.chart}
  <div class="layout">
    <aside class="toc no-print">
      <p class="label">目錄</p>
      <nav>
        {#if report.motifs.length}<a href="#motifs" class:on={active === "motifs"}>盤面主題</a>{/if}
        {#each report.sections as s (s.id)}
          <a href="#{s.id}" class:on={active === s.id}>{s.title}</a>
        {/each}
        {#if app.settings.ai.enabled}<a href="#ai" class:on={active === "ai"}>AI 深入整合</a>{/if}
      </nav>
      <div class="tools">
        <button class="chip" class:on={showEvidence} onclick={() => (showEvidence = !showEvidence)}>顯示依據</button>
        <button class="ghost" onclick={() => saveText(`${app.current?.name}的星盤解讀.md`, reportToMarkdown(report, app.current?.name ?? ""), "md")}><Icon name="export" size={16} />匯出 Markdown</button>
        <button class="ghost" onclick={() => api.printPage()}><Icon name="report" size={16} />列印或存成 PDF</button>
      </div>
    </aside>
    <article class="prose">
      <div class="title-row"><h1>{app.current.name}的星盤解讀</h1><span class="en">Natal Report</span></div>
      <p class="lead">{report.signature}</p>
      {#if !cur.chart.timeKnown}
        <p class="warn">出生時間未知，報告略過上升、宮位與宮主星相關的內容，月亮星座也可能有誤差。</p>
      {/if}

      {#if report.motifs.length}
        <section id="motifs">
          <h2>盤面主題</h2>
          <p class="dim">以下是你的盤中，被多個要素反覆指向的主題。它們比任何單一位置都更能描述你。</p>
          {#each report.motifs as m (m.id)}
            <div class="motif">
              <h3>{m.title}</h3>
              <p>{m.text}</p>
              <p class="advice">{m.advice}</p>
              {#if showEvidence}<p class="evidence">依據：{m.evidence.join("、")}</p>{/if}
            </div>
          {/each}
        </section>
      {/if}

      {#each report.sections as s (s.id)}
        <section id={s.id}>
          <h2>{s.title}</h2>
          <p class="dim">{s.lead}</p>
          {#each s.paragraphs as p, i (i)}
            <p>{p.text}{#if showEvidence && p.factor}<span class="evidence-inline">〔{p.factor.title}〕</span>{/if}</p>
          {/each}
          {#if s.advice}<p class="advice">{s.advice}</p>{/if}
        </section>
      {/each}

      {#if app.settings.ai.enabled}
        <section id="ai" class="no-print">
          <h2>AI 深入整合</h2>
          <AiPanel chart={cur.chart} mode="report" />
        </section>
      {/if}
      <p class="colophon">本報告由規則與預寫文本組合而成，完全在本機產生，僅供自我探索參考。</p>
    </article>
  </div>
{:else}
  <div class="empty"><span class="spinner"></span></div>
{/if}

<style>
  .layout { display: grid; grid-template-columns: 220px minmax(0, 720px); gap: 72px; padding: var(--top) 56px 96px; max-width: 1180px; margin: 0 auto; }
  .toc { position: sticky; top: var(--top); align-self: start; padding-top: 18px; }
  .toc nav { display: flex; flex-direction: column; border-left: 1px solid var(--line); margin: 8px 0 28px; }
  .toc a { color: var(--text-2); font-size: var(--fs-small); padding: 7px 0 7px 16px; margin-left: -1px; border-left: 1.5px solid transparent; transition: color .2s, border-color .2s; }
  .toc a:hover { color: var(--gold-2); }
  .toc a.on { color: var(--gold-2); border-left-color: var(--gold); }
  .tools { display: flex; flex-direction: column; align-items: flex-start; gap: 4px; }
  .tools .ghost { padding-left: 0; }
  .tools .chip { margin-bottom: 8px; }
  section { margin-top: 56px; scroll-margin-top: 32px; }
  section > .dim { margin-bottom: 1.4em; }
  .warn { color: var(--tense); font-size: var(--fs-small); }
  .motif { border-left: 1.5px solid var(--gold-dim); padding-left: 22px; margin: 28px 0; }
  .motif h3 { margin-bottom: 10px; }
  .advice { color: var(--gold-2); border-left: 1.5px solid var(--gold-dim); padding-left: 18px; margin-top: 1.4em; }
  .motif .advice { border-left: 0; padding-left: 0; border-top: 1px solid var(--line); padding-top: 12px; }
  .evidence { font-family: var(--sans); font-size: var(--fs-note); color: var(--muted); }
  .evidence-inline { font-family: var(--sans); font-size: var(--fs-note); color: var(--muted); margin-left: 6px; }
  .colophon { margin-top: 64px; padding-top: 20px; border-top: 1px solid var(--line); color: var(--muted); font-size: var(--fs-note); }
  @media print { .layout { display: block; padding: 0; } }
</style>
