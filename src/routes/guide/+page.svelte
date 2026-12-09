<script lang="ts">
  import { app } from "$lib/state.svelte";
  import { useCurrentChart } from "$lib/useChart.svelte";
  import { planetSignText, planetHouseText, aspectText, detectMotifs, signature } from "$lib/interp/engine";
  import { PLANETS, SIGNS, HOUSES } from "$lib/corpus/base";
  import { bodyName, SIGN_NAMES, HOUSE_NAMES, glyph, ELEMENT_NAMES, MODALITY_NAMES, elementOf, modalityOf } from "$lib/labels";
  import Wheel from "$lib/components/Wheel.svelte";
  import Icon from "$lib/components/Icon.svelte";
  import NoPerson from "$lib/components/NoPerson.svelte";
  import type { Chart } from "$lib/types";

  const cur = useCurrentChart();
  let step = $state(0);

  interface Step { title: string; teach: string; focus: string | null; content: (c: Chart) => { h: string; p: string[] }[] }
  const b = (c: Chart, k: string) => c.bodies.find((x) => x.key === k);

  const STEPS: Step[] = [
    { title: "認識星盤圖", focus: null, teach: "星盤是你出生那一刻的天空。最外圈是十二星座，裡面標著數字的是十二宮，中間的符號是行星，連線是行星之間的角度（相位）。藍色線是和諧相位，紅色線是緊張相位。左邊的 AC 是上升點，也就是出生時東方地平線的位置。",
      content: (c) => [{ h: "你的星盤一句話", p: [signature(c, "你")] }] },
    { title: "太陽：你是誰", focus: "sun", teach: "太陽代表核心的自我、意志與人生方向，也就是大家常說的「星座」。看太陽，先看它在哪個星座（用什麼方式發光），再看它在哪一宮（在哪個生活領域發光）。",
      content: (c) => { const s = b(c, "sun")!; return [{ h: `太陽在${SIGN_NAMES[s.sign]}`, p: [planetSignText("sun", s.sign).text] }, ...(c.timeKnown ? [{ h: `太陽在${HOUSE_NAMES[s.house - 1]}`, p: [planetHouseText("sun", s.house).text] }] : [])]; } },
    { title: "月亮：你需要什麼", focus: "moon", teach: "月亮代表情緒、安全感與本能反應。太陽是你想成為的樣子，月亮是你真正需要的東西。很多人覺得月亮星座比太陽星座更像自己，因為它描述的是私下的你。",
      content: (c) => { const s = b(c, "moon")!; return [{ h: `月亮在${SIGN_NAMES[s.sign]}`, p: [planetSignText("moon", s.sign).text] }, ...(c.timeKnown ? [{ h: `月亮在${HOUSE_NAMES[s.house - 1]}`, p: [planetHouseText("moon", s.house).text] }] : [])]; } },
    { title: "上升：你怎麼面對世界", focus: "asc", teach: "上升點是出生時東方地平線上的星座，描述你的第一印象、面對新環境的本能，以及人生的起點。它的守護星稱為命主星，命主星落在哪裡，你的人生能量就常往哪裡流。",
      content: (c) => { const a = b(c, "asc"); if (!a) return [{ h: "出生時間未知", p: ["沒有出生時間就無法計算上升點。若大致知道時間，可以到「擇時與校正」試試出生時間校正輔助。"] }]; const r = c.rulership.chartRuler; const rb = b(c, r); return [{ h: `上升${SIGN_NAMES[a.sign]}`, p: [planetSignText("asc", a.sign).text] }, ...(rb ? [{ h: `命主星${bodyName(r)}在${HOUSE_NAMES[rb.house - 1]}`, p: [`你的人生能量常流向「${HOUSES[rb.house - 1].domain}」。${planetHouseText(r, rb.house).one}`] }] : [])]; } },
    { title: "個人行星：想、愛、做", focus: "venus", teach: "這三顆個人行星描述你日常的運作方式：水星是怎麼想與說，金星是怎麼愛與欣賞，火星是怎麼爭取與行動。",
      content: (c) => ["mercury", "venus", "mars"].map((k) => { const x = b(c, k)!; return { h: `${glyph(k)} ${bodyName(k)}在${SIGN_NAMES[x.sign]}`, p: [planetSignText(k, x.sign).one, PLANETS[k].role + "：" + SIGNS[x.sign].style + "。"] }; }) },
    { title: "宮位：生活的十二個舞台", focus: null, teach: "宮位把人生分成十二個領域。行星落在哪一宮，那個領域就是它表演的舞台。行星聚集的宮位，是你人生著力最多的地方；空宮不代表沒有，而是由宮頭星座與守護星來描述。",
      content: (c) => { if (!c.timeKnown) return [{ h: "需要出生時間", p: ["宮位需要出生時間才能計算。"] }]; const counts = c.houses.map((h) => ({ h, n: h.occupants.filter((k) => PLANETS[k] && ["sun", "moon", "mercury", "venus", "mars", "jupiter", "saturn", "uranus", "neptune", "pluto"].includes(k)).length })).sort((a, z) => z.n - a.n); return counts.slice(0, 3).filter((x) => x.n > 0).map((x) => ({ h: `${HOUSE_NAMES[x.h.house - 1]}有 ${x.n} 顆行星`, p: [`${HOUSES[x.h.house - 1].emphasis}。`] })); } },
    { title: "相位：行星之間的對話", focus: null, teach: "相位是行星之間的角度，描述兩股能量怎麼互動。合相是融合，三分與六分是流暢，四分與對分是拉扯。容許度越小，影響越明顯。",
      content: (c) => c.aspects.filter((a) => ["sun", "moon", "mercury", "venus", "mars", "jupiter", "saturn"].includes(a.a)).slice(0, 3).map((a) => { const t = aspectText(a); return { h: t.title, p: [t.text] }; }) },
    { title: "元素與模式：整體的氣質", focus: null, teach: "把所有行星的星座歸類成火、土、風、水四元素，以及基本、固定、變動三模式，就能看出整體的氣質偏重。",
      content: (c) => { const els = Object.entries(c.stats.elements).sort((a, z) => z[1] - a[1]); const mods = Object.entries(c.stats.modalities).sort((a, z) => z[1] - a[1]); void elementOf; void modalityOf; return [{ h: `${ELEMENT_NAMES[els[0][0]]}元素最多、${ELEMENT_NAMES[els[3][0]]}元素最少`, p: [`你的盤以${ELEMENT_NAMES[els[0][0]]}象為主，${MODALITY_NAMES[mods[0][0]]}模式最強。`] }]; } },
    { title: "整合：你的盤面主題", focus: null, teach: "讀盤的最後一步是整合：當好幾個要素都指向同一件事，那就是你人生的主旋律。App 會自動找出這些反覆出現的主題。",
      content: (c) => { const m = detectMotifs(c).slice(0, 3); return m.length ? m.map((x) => ({ h: x.title, p: [x.text, `依據：${x.evidence.join("、")}`] })) : [{ h: "能量分布平均", p: ["你的盤沒有特別突出的單一主題，各種特質較為平衡。"] }]; } },
  ];
  const s = $derived(STEPS[step]);
</script>

{#if !app.current}
  <NoPerson />
{:else if cur.chart}
  {@const c = cur.chart}
  <div class="guide">
    <section>
      <div class="title-row"><h1>{s.title}</h1><span class="en">Guided Reading</span></div>
      <div class="steps">
        <div class="progress"><div style="width:{((step + 1) / STEPS.length) * 100}%"></div></div>
        <span class="count">第 {step + 1} 步，共 {STEPS.length} 步</span>
      </div>
      <p class="teach">{s.teach}</p>
      <p class="label in-chart">在{app.current.name}的盤中</p>
      {#each s.content(c) as block (block.h)}
        <div class="block">
          <h3>{block.h}</h3>
          {#each block.p as p, i (i)}<p class="prose small-prose">{p}</p>{/each}
        </div>
      {/each}
      <div class="nav">
        <button class="ghost" disabled={step === 0} onclick={() => step--}><Icon name="left" size={16} />上一步</button>
        {#if step < STEPS.length - 1}
          <button class="primary" onclick={() => step++}>下一步<Icon name="right" size={16} /></button>
        {:else}
          <a class="btn primary" href="/report">閱讀完整報告</a>
        {/if}
      </div>
    </section>
    <aside><Wheel chart={c} highlight={s.focus} showExtras={false} /></aside>
  </div>
{:else}
  <div class="empty"><span class="spinner"></span></div>
{/if}

<style>
  .guide { display: grid; grid-template-columns: minmax(0, 640px) minmax(0, 1fr); gap: 56px; padding: var(--top) 56px 72px; }
  .steps { display: flex; align-items: center; gap: 16px; margin-bottom: 32px; }
  .progress { flex: 1; height: 3px; background: var(--line); border-radius: 2px; }
  .count { color: var(--muted); font-size: var(--fs-note); font-variant-numeric: tabular-nums; white-space: nowrap; }
  .in-chart { margin: 40px 0 12px; padding-top: 24px; border-top: 1px solid var(--line); }
  .progress div { height: 100%; background: var(--gold); transition: width .4s; }
  .teach { font-size: var(--fs-body); line-height: 1.95; color: var(--text-2); max-width: 36em; }
  .block { margin-bottom: 24px; }
  .block h3 { margin-bottom: 8px; }
  .nav { display: flex; justify-content: space-between; margin-top: 40px; padding-top: 24px; border-top: 1px solid var(--line); }
  .nav .ghost { padding-left: 0; }
  aside { position: sticky; top: 30px; align-self: start; }
</style>
