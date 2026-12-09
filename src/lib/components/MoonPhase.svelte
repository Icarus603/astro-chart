<script lang="ts">
  // 月相：用 NASA LRO 月面反照率圖（公有領域）貼在球面上，依日月角距逐像素計算光照。
  // 北半球視角：漸盈時右側亮；暗面保留一點地球反照光。
  let { angle, size = 96 }: { angle: number; size?: number } = $props();
  let canvas = $state<HTMLCanvasElement>();

  let texPromise: Promise<ImageData> | null = null;
  function texture(): Promise<ImageData> {
    texPromise ??= new Promise((res, rej) => {
      const img = new Image();
      img.onload = () => {
        const c = document.createElement("canvas");
        c.width = img.width; c.height = img.height;
        const g = c.getContext("2d")!;
        g.drawImage(img, 0, 0);
        res(g.getImageData(0, 0, c.width, c.height));
      };
      img.onerror = rej;
      img.src = "/moon-albedo.png";
    });
    return texPromise;
  }

  function render(tex: ImageData, a: number, px: number, ctx: CanvasRenderingContext2D) {
    const out = ctx.createImageData(px, px);
    const rad = (a * Math.PI) / 180;
    const sx = Math.sin(rad), sz = -Math.cos(rad); // 太陽方向（x 向右、z 朝向觀察者）
    const T = tex.width;
    for (let j = 0; j < px; j++) {
      for (let i = 0; i < px; i++) {
        const x = ((i + 0.5) / px) * 2 - 1;
        const y = 1 - ((j + 0.5) / px) * 2;
        const r2 = x * x + y * y;
        const o = (j * px + i) * 4;
        if (r2 > 1) continue;
        const z = Math.sqrt(1 - r2);
        const ti = Math.min(T - 1, Math.floor(((x + 1) / 2) * T));
        const tj = Math.min(T - 1, Math.floor(((1 - y) / 2) * T));
        const alb = tex.data[(tj * T + ti) * 4] / 255;
        const ndl = x * sx + z * sz;
        // 明暗界線用平滑過渡；真實月面粗糙，亮面幾乎均勻，所以對 ndl 取較平的曲線
        const lit = Math.min(1, Math.max(0, (ndl + 0.04) / 0.22));
        const shade = lit * lit * (3 - 2 * lit);
        const earth = 0.05 + 0.03 * (1 - Math.abs(sx));
        const v = 0.28 + 0.72 * alb;
        const L = (earth + (1 - earth) * shade * (0.9 + 0.1 * Math.min(1, ndl * 2))) * v;
        const edge = Math.min(1, (1 - Math.sqrt(r2)) * (px / 2));
        out.data[o] = Math.min(255, L * 250 + 6);
        out.data[o + 1] = Math.min(255, L * 236 + 8);
        out.data[o + 2] = Math.min(255, L * 205 + 16);
        out.data[o + 3] = edge * 255;
      }
    }
    ctx.putImageData(out, 0, 0);
  }

  $effect(() => {
    const cv = canvas, a = ((angle % 360) + 360) % 360;
    if (!cv) return;
    const px = Math.round(size * 0.82 * (window.devicePixelRatio || 1));
    let dead = false;
    texture().then((t) => {
      if (dead) return;
      cv.width = px; cv.height = px;
      render(t, a, px, cv.getContext("2d")!);
    });
    return () => { dead = true; };
  });
</script>

<!-- 光暈與外圈都畫在元件自己的方框內，不會被外層的裁切吃掉 -->
<div class="moon" role="img" aria-label="月相" style="width:{size}px;height:{size}px">
  <canvas bind:this={canvas} style="width:{size * 0.82}px;height:{size * 0.82}px"></canvas>
</div>

<style>
  .moon { position: relative; display: grid; place-items: center; flex: none; background: radial-gradient(closest-side, rgba(150, 168, 230, .2), rgba(150, 168, 230, .06) 62%, transparent 100%); }
  canvas { display: block; border-radius: 50%; box-shadow: 0 0 0 1px rgba(241, 220, 164, .28); }
</style>
