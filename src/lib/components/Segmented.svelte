<script lang="ts">
  // Apple 風格的分段控制器：選取塊以彈簧曲線滑到目前的分頁
  interface Props {
    options: [string, string][];
    value: string;
    sticky?: boolean;
    small?: boolean;
    onchange?: (v: string) => void;
  }
  let { options, value = $bindable(), sticky = false, small = false, onchange }: Props = $props();
  let btns = $state<HTMLButtonElement[]>([]);
  let thumb = $state({ x: 0, w: 0, ready: false });

  function measure() {
    const i = options.findIndex(([k]) => k === value);
    const b = btns[i];
    if (b) thumb = { x: b.offsetLeft, w: b.offsetWidth, ready: true };
  }
  $effect(() => {
    void value;
    void options.length;
    measure();
    // 版面可能在同一個畫格內還在變動（字型、父層尺寸），下一個畫格再量一次
    const id = requestAnimationFrame(measure);
    return () => cancelAnimationFrame(id);
  });
  $effect(() => {
    const ro = new ResizeObserver(measure);
    btns.forEach((b) => b && ro.observe(b));
    document.fonts?.ready.then(measure);
    return () => ro.disconnect();
  });
  function pick(k: string) {
    value = k;
    onchange?.(k);
  }
  function key(e: KeyboardEvent) {
    const i = options.findIndex(([k]) => k === value);
    if (e.key === "ArrowRight" && i < options.length - 1) { pick(options[i + 1][0]); btns[i + 1]?.focus(); }
    if (e.key === "ArrowLeft" && i > 0) { pick(options[i - 1][0]); btns[i - 1]?.focus(); }
  }
</script>

<div class="bar" class:sticky class:small>
  <div class="seg" role="tablist" tabindex="-1" onkeydown={key}>
    <span class="thumb" class:ready={thumb.ready} style="left: {thumb.x}px; width: {thumb.w}px"></span>
    {#each options as [k, label], i (k)}
      <button bind:this={btns[i]} role="tab" aria-selected={value === k} class:on={value === k} onclick={() => pick(k)}>{label}</button>
    {/each}
  </div>
</div>

<style>
  .bar { display: flex; justify-content: center; padding: 14px 0; }
  .bar.sticky {
    position: sticky; top: 0; z-index: 20; margin: 0 -56px; padding: 16px 56px;
    background: linear-gradient(180deg, rgba(10, 15, 31, .82), rgba(10, 15, 31, .62));
    backdrop-filter: blur(20px) saturate(1.5); -webkit-backdrop-filter: blur(20px) saturate(1.5);
    border-bottom: 1px solid var(--line);
  }
  .seg {
    position: relative; display: inline-flex; gap: 2px; padding: 4px; border-radius: 999px;
    background: rgba(255, 255, 255, .035); border: 1px solid var(--line);
  }
  .thumb {
    position: absolute; top: 4px; bottom: 4px; left: 0; border-radius: 999px; opacity: 0;
    background: linear-gradient(180deg, rgba(212, 178, 106, .24), rgba(212, 178, 106, .14));
    border: 1px solid rgba(212, 178, 106, .45);
    box-shadow: 0 6px 18px rgba(0, 0, 0, .35), inset 0 1px 0 rgba(255, 255, 255, .08);
  }
  /* 用 left / width 做過渡：WebKit 在合成圖層裡做 transform 過渡時偶爾不重繪，排版屬性一定會 */
  .thumb.ready { opacity: 1; transition: left .5s cubic-bezier(.32, .72, 0, 1), width .5s cubic-bezier(.32, .72, 0, 1); }
  button {
    position: relative; z-index: 1; border: 0; background: transparent; border-radius: 999px;
    min-height: 36px; padding: 0 20px; font-size: var(--fs-ui); color: var(--text-2); transition: color .25s;
  }
  button:hover { background: transparent; color: var(--gold-2); }
  button.on { color: var(--gold-2); }
  .small { padding: 0; justify-content: flex-start; }
  .small .seg { padding: 3px; }
  .small .thumb { top: 3px; bottom: 3px; }
  .small .seg { display: flex; width: 100%; gap: 0; }
  .small button { flex: 1 1 auto; min-width: 0; min-height: 28px; padding: 0 4px; white-space: nowrap; font-size: var(--fs-small); }
  @media (prefers-reduced-motion: reduce) { .thumb.ready { transition: none; } }
</style>
