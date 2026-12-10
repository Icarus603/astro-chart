<script lang="ts">
  import { app, snap } from "$lib/state.svelte";
  import { api } from "$lib/api";
  import { synAspectText, overlayText, scores, synWeight, compositeHighlights, relationBrief } from "$lib/interp/relations";
  import { COMPOSITE_INTRO, DAVISON_INTRO } from "$lib/corpus/relations";
  import { signature } from "$lib/interp/engine";
  import { aspectNature, glyph } from "$lib/labels";
  import Wheel from "$lib/components/Wheel.svelte";
  import Stage from "$lib/components/Stage.svelte";
  import Segmented from "$lib/components/Segmented.svelte";
  import PersonPicker from "$lib/components/PersonPicker.svelte";
  import Icon from "$lib/components/Icon.svelte";
  import { printDoc } from "$lib/print";
  import { fly } from "svelte/transition";
  import { cubicOut } from "svelte/easing";
  import { HOUSE_NAMES } from "$lib/labels";
  import type { Chart, Synastry } from "$lib/types";

  let aId = $state<string | null>(app.currentId);
  let bId = $state<string | null>(app.people.find((p) => p.id !== app.currentId)?.id ?? null);
  let tab = $state<"synastry" | "composite" | "davison">("synastry");
  let data = $state<{ a: Chart; b: Chart; synastry: Synastry; composite: Chart; davison: Chart } | null>(null);
  let error = $state("");
  let loading = $state(false);
  let highlight = $state<string | null>(null);

  const A = $derived(app.person(aId));
  const B = $derived(app.person(bId));
  $effect(() => {
    app.printTitle = A && B ? `${A.name}與${B.name}的關係` : null;
    return () => { app.printTitle = null; };
  });

  $effect(() => {
    const a = A, b = B;
    if (!a || !b || a.id === b.id) { data = null; return; }
    loading = true;
    error = "";
    api.relationship(snap(a.birth), snap(b.birth), snap(app.settings.chart))
      .then((r) => (data = r)).catch((e) => (error = String(e))).finally(() => (loading = false));
  });

  const top = $derived(data ? data.synastry.aspects.toSorted((x, y) => synWeight(y) - synWeight(x)).slice(0, 12) : []);
  const sc = $derived(data ? scores(data.synastry) : null);
  const LABELS: [keyof NonNullable<typeof sc>, string, string][] = [
    ["attraction", "吸引", "金星與火星的互動"], ["harmony", "和諧", "和諧相位的分量"], ["friction", "摩擦", "緊張相位的分量"],
    ["depth", "深度", "月亮、土星、冥王與交點的牽動"], ["communication", "溝通", "水星的互動"],
  ];
</script>

<div class="page wide staged">
  {#if app.people.length < 2}
    <div class="page-head" style="padding-top:var(--top)"><div><h1>關係</h1><span class="en">Synastry</span></div></div>
    <div class="empty">
      <h2>需要至少兩個人</h2>
      <p>到人物庫再新增一位，就能比較你們的星盤。</p>
      <a class="btn primary" href="/people?new=1">新增人物</a>
    </div>
  {:else}
    <Stage>
      {#snippet head()}
        <header class="head">
          <div>
            <div class="title-row"><h1>關係</h1><span class="en">Synastry</span></div>
            <div class="pair">
              <PersonPicker bind:value={aId} exclude={bId} label="第一個人" />
              <span class="and">與</span>
              <PersonPicker bind:value={bId} exclude={aId} label="第二個人" />
              {#if loading}<span class="spinner"></span>{/if}
            </div>
          </div>
          <div class="actions no-print">
            <Segmented bind:value={tab} options={[["synastry", "比較盤"], ["composite", "組合中點盤"], ["davison", "時空中點盤"]]} />
            <button class="ghost" disabled={!data} onclick={() => printDoc()}><Icon name="export" size={16} />存成 PDF</button>
          </div>
        </header>
        {#if error}<p class="err">{error}</p>{/if}
      {/snippet}
      {#if data && A && B}
        {#if tab === "synastry"}
          <Wheel chart={data.a} outer={data.b} crossAspects={data.synastry.aspects} bind:highlight showExtras={false} innerLabel={`內圈：${A.name}`} outerLabel={B.name} />
        {:else if tab === "composite"}
          <Wheel chart={data.composite} bind:highlight showExtras={false} innerLabel="組合中點盤" />
        {:else}
          <Wheel chart={data.davison} bind:highlight showExtras={false} innerLabel="時空中點盤" />
        {/if}
      {/if}
    </Stage>

    <div class="cover">
      {#if data && A && B}
        {#key tab}
          <div in:fly={{ y: 16, duration: 460, easing: cubicOut }}>
            {#if tab === "synastry"}
              {#if sc}
                <section>
                  <h2>關係指標</h2>
                  <div class="meters">
                    {#each LABELS as [k, l, hint] (k)}
                      <div class="meter">
                        <div class="m-top"><span class="m-label">{l}</span><span class="m-val">{sc[k]}</span></div>
                        <div class="bar"><div class="fill" class:tense={k === "friction"} style="width:{sc[k]}%"></div></div>
                        <p class="m-hint">{hint}</p>
                      </div>
                    {/each}
                  </div>
                  <p class="note">指標反映相位的分量，不是「配不配」的分數；摩擦高的關係，也常是推動彼此成長最多的關係。</p>
                </section>
              {/if}
              <section>
                <h2>最重要的連結</h2>
                <div class="links">
                  {#each top as a (a.a + a.b)}
                    {@const t = synAspectText(a, A.name, B.name)}
                    <article class="link" onmouseenter={() => (highlight = a.a)} onmouseleave={() => (highlight = null)}>
                      <div class="link-head">
                        <span class="glyph gold">{glyph(a.a)}</span>
                        <h3>{t.title}</h3>
                        <span class="tag {aspectNature(a.kind)}">{a.orb.toFixed(1)}°</span>
                      </div>
                      <p>{t.text}</p>
                    </article>
                  {/each}
                </div>
              </section>
              {#if data.synastry.overlays.length}
                <section>
                  <h2>宮位疊入</h2>
                  <div class="overlays">
                    {#each data.synastry.overlays.filter((o) => ["sun", "moon", "venus", "mars", "mercury", "jupiter", "saturn"].includes(o.body)) as o (o.owner + o.body)}
                      <div class="ov">
                        <div class="ov-head"><span class="glyph gold">{glyph(o.body)}</span><span>{o.owner === "a" ? A.name : B.name}的{HOUSE_NAMES[o.house - 1] && ""}</span><span class="tag">{HOUSE_NAMES[o.house - 1]}</span></div>
                        <p>{overlayText(o.owner === "a" ? A.name : B.name, o.body, o.house, o.owner === "a" ? B.name : A.name)}</p>
                      </div>
                    {/each}
                  </div>
                </section>
              {/if}
            {:else}
              {@const c = tab === "composite" ? data.composite : data.davison}
              <section class="intro">
                <p class="lede">{signature(c, "這段關係").replace("這段關係是", "這段關係的核心是")}</p>
                <p class="dim">{tab === "composite" ? COMPOSITE_INTRO : DAVISON_INTRO}</p>
              </section>
              <section>
                <h2>這段關係的特質</h2>
                <div class="links">
                  {#each compositeHighlights(c) as h (h.title)}
                    <article class="link"><div class="link-head"><h3>{h.title}</h3></div><p>{h.text}</p></article>
                  {/each}
                </div>
              </section>
            {/if}
          </div>
        {/key}
      {/if}
    </div>
  {/if}
</div>

<style>
  .wide { max-width: 1240px; margin: 0 auto; }
  .head { display: flex; justify-content: space-between; align-items: flex-end; gap: 24px; flex-wrap: wrap; margin-bottom: 8px; }
  .actions { display: flex; align-items: center; gap: 12px; }
  .pair { display: flex; align-items: center; gap: 12px; margin-top: 14px; }
  .and { font-family: var(--display); font-size: 22px; color: var(--gold-dim); }
  .err { color: var(--danger); font-size: var(--fs-small); }
  section { padding: 40px 0 8px; }
  section + section { border-top: 1px solid var(--line); }
  section > h2 { margin-bottom: 24px; }
  .meters { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 32px; }
  .m-top { display: flex; align-items: baseline; justify-content: space-between; margin-bottom: 10px; }
  .m-label { font-family: var(--display); font-size: var(--d-3); color: var(--gold-2); -webkit-text-stroke: .25px currentColor; }
  .m-val { font-variant-numeric: tabular-nums; color: var(--text-2); }
  .bar { height: 6px; background: rgba(255,255,255,.06); border-radius: 3px; overflow: hidden; }
  .fill { height: 100%; background: var(--gold); border-radius: 3px; transition: width .8s cubic-bezier(.16, 1, .3, 1); }
  .fill.tense { background: var(--tense); }
  .m-hint { margin: 10px 0 0; font-size: var(--fs-small); color: var(--muted); line-height: 1.6; }
  .note { margin-top: 28px; color: var(--muted); font-size: var(--fs-small); }
  .links { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0 56px; }
  .link { padding: 20px 0; border-bottom: 1px solid var(--line); }
  .link-head { display: flex; align-items: center; gap: 10px; }
  .link-head h3 { margin: 0; flex: 1; font-size: 21px; }
  .link p { margin: 10px 0 0; line-height: 1.95; color: var(--text); }
  .overlays { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0 56px; }
  .ov { padding: 16px 0; border-bottom: 1px solid var(--line); }
  .ov-head { display: none; }
  .ov p { margin: 0; color: var(--text-2); line-height: 1.9; }
  .intro .lede { color: var(--gold-2); font-size: var(--fs-lead); line-height: 1.9; max-width: 40em; }
  .intro .dim { max-width: 40em; }
  @media (max-width: 1100px) { .meters { grid-template-columns: repeat(2, 1fr); } .links, .overlays { grid-template-columns: 1fr; } }
</style>
