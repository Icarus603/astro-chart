<script lang="ts">
  // 星盤捲動場景（嚴格耦合，不留空檔）：
  // - 舞台＝一個視窗高的釘住畫面＋一個視窗高的退場距離
  // - 進度 p＝捲動距離 ÷ 視窗高，直接驅動，不加延遲或慣性
  // - 內容層（class="cover"）一開始剛好貼在視窗底緣，隨捲動上升；
  //   p＝1 時內容剛好蓋滿畫面、星盤完全淡出、釘住同時解除
  import { onMount, type Snippet } from "svelte";
  import { clamp, smooth, easeInOut, reducedMotion } from "$lib/motion";

  interface Props {
    children: Snippet;
    /** 釘在星盤上方的頁頭，隨轉場往上淡出 */
    head?: Snippet;
    /** 星盤下方的附屬控制（例如行運滑桿） */
    below?: Snippet;
  }
  let { children, head, below }: Props = $props();
  let el = $state<HTMLDivElement>();
  let still = $state(false);
  let p = $state(0);
  let headH = $state(0);
  let belowH = $state(0);

  onMount(() => {
    still = reducedMotion();
    const scroller = el?.closest("main");
    if (!scroller || still) return;
    let raf = 0;
    const update = () => {
      raf = 0;
      p = clamp((scroller.scrollTop - el!.offsetTop) / Math.max(1, scroller.clientHeight));
    };
    const onScroll = () => { if (!raf) raf = requestAnimationFrame(update); };
    scroller.addEventListener("scroll", onScroll, { passive: true });
    const ro = new ResizeObserver(onScroll);
    ro.observe(scroller);
    update();
    return () => { scroller.removeEventListener("scroll", onScroll); ro.disconnect(); cancelAnimationFrame(raf); };
  });

  const turn = $derived(easeInOut(p));
  // 星盤在內容升到畫面約七成高時才開始明顯變淡，內容蓋滿時剛好消失
  const fade = $derived(1 - smooth(0.15, 0.95, p));
</script>

<div class="stage" class:still bind:this={el}>
  <div class="pin">
    {#if head}
      <div class="head" bind:clientHeight={headH} style="opacity:{1 - smooth(0, 0.45, p)}; transform: translateY({-p * 48}px)">
        {@render head()}
      </div>
    {/if}
    <div class="glow" style="opacity:{fade}; transform: scale({1 + turn * 0.5})"></div>
    <div class="wheel" style="--used:{headH + belowH}px; transform: rotate({turn * 150}deg) scale({1 - turn * 0.55}); opacity:{fade}; pointer-events:{p > 0.25 ? 'none' : 'auto'}">
      {@render children()}
    </div>
    {#if below}
      <div class="below" bind:clientHeight={belowH} style="opacity:{1 - smooth(0, 0.2, p)}; pointer-events:{p > 0.15 ? 'none' : 'auto'}">{@render below()}</div>
    {/if}
  </div>
</div>

<style>
  .stage { position: relative; height: 200vh; }
  .pin { position: sticky; top: 0; height: 100vh; display: flex; flex-direction: column; align-items: center; padding: var(--top) 0 16px; overflow: hidden; }
  .head { align-self: stretch; position: relative; z-index: 3; }
  .glow {
    position: absolute; left: 50%; top: 52%; width: 90vh; height: 90vh; margin: -45vh 0 0 -45vh; pointer-events: none;
    background: radial-gradient(closest-side, rgba(70, 80, 130, .1), rgba(212, 178, 106, .05) 60%, transparent 78%);
  }
  .wheel {
    position: relative; flex: none; aspect-ratio: 1; max-width: 100%;
    height: calc(100vh - var(--top) - var(--used) - 36px);
    will-change: transform, opacity; transform-origin: 50% 50%;
  }
  .below { position: relative; width: 100%; max-width: 880px; }
  .still { height: auto; }
  .still .pin { position: static; height: auto; overflow: visible; }
  .still .wheel { height: auto; width: min(100%, 820px); }
  .still .wheel, .still .glow, .still .head { transform: none !important; opacity: 1 !important; }

  /* 內容覆蓋層：從視窗底緣升起。漸層在覆蓋層「內部」上緣，
     還沒升進畫面前完全看不到，不會在星盤下方留下霧氣 */
  :global(.cover) {
    position: relative; z-index: 2; margin-top: -100vh; padding-top: 56px;
    background: linear-gradient(180deg, rgba(7, 9, 15, 0) 0, var(--bg) 72px);
  }
  /* 列印：捲動場景整個攤平成一般版面，星盤不旋轉、不縮小，內容接在它下面 */
  @media print {
    .stage { height: auto; }
    .pin { position: static; height: auto; overflow: visible; }
    .wheel, .head { transform: none !important; opacity: 1 !important; height: auto; }
    .wheel { width: min(100%, 460px); }
    .glow { display: none; }
    .below { opacity: 1 !important; }
    :global(.cover) { margin-top: 0; padding-top: 0; background: none; }
  }
  .still ~ :global(.cover) { margin-top: 0; padding-top: 0; background: none; }
</style>
