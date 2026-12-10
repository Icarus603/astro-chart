<script lang="ts">
  import type { Aspect, Body, Chart } from "$lib/types";
  import { SIGN_GLYPHS, glyph, bodyName, aspectNature, fmtDeg, ASPECT_NAMES, MAJOR_ASPECTS } from "$lib/labels";

  interface Props {
    chart: Chart;
    outer?: Chart | null;
    /** 外圈對內圈的相位（雙圈時使用）；未提供時內圈顯示自身相位 */
    crossAspects?: Aspect[] | null;
    highlight?: string | null;
    showMinor?: boolean;
    showExtras?: boolean;
    onselect?: (key: string, ring: "inner" | "outer") => void;
    innerLabel?: string;
    outerLabel?: string;
    /** 掛載時播放進場動畫 */
    intro?: boolean;
  }
  let {
    chart, outer = null, crossAspects = null, highlight = $bindable(null), showMinor = false, showExtras = true,
    onselect, innerLabel = "", outerLabel = "", intro = true,
  }: Props = $props();

  const C = 500;
  const bi = $derived(!!outer);
  const R = $derived({
    zo: 478, zi: 418, tick: 406,
    outerP: 380, sep: bi ? 352 : 0,
    innerP: bi ? 318 : 362,
    houseO: bi ? 286 : 330, houseI: bi ? 252 : 296,
    asp: bi ? 244 : 288,
  });

  const asc = $derived(chart.houses[0]?.cusp ?? 0);
  const ang = (lon: number) => Math.PI + ((lon - asc) * Math.PI) / 180;
  const pt = (lon: number, r: number) => [C + r * Math.cos(ang(lon)), C - r * Math.sin(ang(lon))] as const;
  const norm = (x: number) => ((x % 360) + 360) % 360;

  const visible = (b: Body) => b.kind !== "angle" && (showExtras || b.kind === "planet" || b.key === "node");

  /** 行星錯開：按黃經排序後反覆推開過近的符號 */
  function spread(bodies: Body[], minGap: number): Map<string, number> {
    const arr = bodies.map((b) => ({ k: b.key, lon: b.lon, d: b.lon })).sort((a, b) => a.lon - b.lon);
    for (let iter = 0; iter < 60; iter++) {
      let moved = false;
      for (let i = 0; i < arr.length; i++) {
        const a = arr[i];
        const b = arr[(i + 1) % arr.length];
        if (arr.length < 2) break;
        const gap = norm(b.d - a.d);
        if (gap < minGap) {
          const push = (minGap - gap) / 2;
          a.d -= push * 0.55;
          b.d += push * 0.55;
          moved = true;
        }
      }
      if (!moved) break;
    }
    return new Map(arr.map((x) => [x.k, x.d]));
  }

  const innerBodies = $derived(chart.bodies.filter(visible));
  const outerBodies = $derived(outer ? outer.bodies.filter(visible) : []);
  const innerPos = $derived(spread(innerBodies, bi ? 6.5 : 7));
  const outerPos = $derived(spread(outerBodies, 6.5));

  const aspects = $derived(
    (crossAspects ?? chart.aspects).filter(
      (a) => (showMinor || MAJOR_ASPECTS.includes(a.kind) || a.kind === "quincunx") &&
        !["dsc", "ic", "snode"].includes(a.a) && !["dsc", "ic", "snode"].includes(a.b) &&
        (showExtras || (bodyKind(a.a, false) && bodyKind(a.b, !!crossAspects))),
    ),
  );
  function bodyKind(k: string, isOuter: boolean) {
    const b = (isOuter ? outer : chart)?.bodies.find((x) => x.key === k);
    return b && (b.kind === "planet" || b.kind === "angle");
  }
  function lonOf(k: string, isOuter: boolean) {
    return ((isOuter ? outer : chart)?.bodies.find((x) => x.key === k)?.lon) ?? 0;
  }

  const angles = $derived(
    chart.timeKnown
      ? (["asc", "mc", "dsc", "ic"] as const).map((k) => ({ k, lon: chart.bodies.find((b) => b.key === k)?.lon ?? 0 }))
      : [],
  );

  const ELEMENT_TINT = ["rgba(226,150,110,.07)", "rgba(160,186,130,.06)", "rgba(150,180,220,.06)", "rgba(130,150,210,.07)"];

  function arcPath(r1: number, r2: number, a: number, b: number) {
    const [x1, y1] = pt(a, r1);
    const [x2, y2] = pt(b, r1);
    const [x3, y3] = pt(b, r2);
    const [x4, y4] = pt(a, r2);
    return `M${x1},${y1} A${r1},${r1} 0 0 0 ${x2},${y2} L${x3},${y3} A${r2},${r2} 0 0 1 ${x4},${y4} Z`;
  }

  const isHL = (k: string) => highlight === k;
  const aspectHL = (a: Aspect) => !highlight || a.a === highlight || a.b === highlight;
  const nature = (k: string) => aspectNature(k);
  const strokeOf = (k: string) =>
    ({ harmonious: "var(--harmonious)", tense: "var(--tense)", neutral: "var(--neutral)", minor: "var(--minor)" })[nature(k)];

  let tip = $state<{ x: number; y: number; text: string } | null>(null);
  function showTip(e: MouseEvent, text: string) {
    const host = (e.currentTarget as Element).closest("svg")!.getBoundingClientRect();
    tip = { x: e.clientX - host.left + 14, y: e.clientY - host.top + 10, text };
  }
  function bodyTip(b: Body) {
    const flags = [b.retrograde ? "逆行" : "", b.stationary ? "停滯" : ""].filter(Boolean).join("・");
    return `${bodyName(b.key)}　${fmtDeg(b.lon)}${chart.timeKnown || outer ? `　第 ${b.house} 宮` : ""}${flags ? "　" + flags : ""}`;
  }
</script>

<div class="wheel-wrap">
  <svg class="wheel" class:intro viewBox="-30 -30 1060 1060" role="img" aria-label="星盤圖">
    <defs>
      <radialGradient id="wheel-bg" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stop-color="#0f1420" />
        <stop offset="100%" stop-color="#07090f" />
      </radialGradient>
    </defs>
    <circle cx={C} cy={C} r={R.zo + 14} fill="url(#wheel-bg)" />
    {#each Array(40) as _, i (i)}
      {@const a = (i * 137.5) % 360}
      {@const r = 120 + ((i * 53) % 330)}
      <circle cx={C + r * Math.cos(a)} cy={C + r * Math.sin(a)} r={i % 7 === 0 ? 1.3 : 0.7} fill="#c9cfe8" opacity=".25" />
    {/each}

    <!-- 進場動畫分層：星座環轉入、宮位展開、行星沿軌道滑入、相位線最後淡入 -->
    <g class="layer layer-zodiac">
    <!-- 星座環 -->
    {#each SIGN_GLYPHS as g, s (s)}
      <path d={arcPath(R.zo, R.zi, s * 30, s * 30 + 30)} fill={ELEMENT_TINT[s % 4]} stroke="var(--gold-dim)" stroke-width="0.8" />
      {@const [gx, gy] = pt(s * 30 + 15, (R.zo + R.zi) / 2)}
      <text x={gx} y={gy} dy="0.08em" class="sign-glyph" text-anchor="middle" dominant-baseline="central">{g}</text>
    {/each}
    <circle cx={C} cy={C} r={R.zo} fill="none" stroke="var(--gold)" stroke-width="1.2" />
    <circle cx={C} cy={C} r={R.zi} fill="none" stroke="var(--gold)" stroke-width="1" />

    <!-- 刻度 -->
    {#each Array(360) as _, d (d)}
      {@const len = d % 10 === 0 ? 12 : d % 5 === 0 ? 8 : 4}
      {@const [x1, y1] = pt(d, R.zi)}
      {@const [x2, y2] = pt(d, R.zi - len)}
      <line {x1} {y1} {x2} {y2} stroke="var(--gold-dim)" stroke-width={d % 10 === 0 ? 0.9 : 0.5} opacity=".8" />
    {/each}

    </g>
    <g class="layer layer-houses">
    <circle cx={C} cy={C} r={R.zo + 50} fill="none" stroke="none" />
    <!-- 宮位 -->
    <circle cx={C} cy={C} r={R.houseO} fill="none" stroke="var(--slate)" stroke-width="0.8" />
    <circle cx={C} cy={C} r={R.houseI} fill="rgba(7, 9, 15,.55)" stroke="var(--gold-dim)" stroke-width="0.8" />
    {#if bi}<circle cx={C} cy={C} r={R.sep} fill="none" stroke="var(--slate)" stroke-width="0.7" stroke-dasharray="2 4" />{/if}
    {#each chart.houses as h, i (h.house)}
      {@const isAngle = chart.timeKnown && (i === 0 || i === 3 || i === 6 || i === 9)}
      {@const [x1, y1] = pt(h.cusp, R.houseI)}
      {@const [x2, y2] = pt(h.cusp, R.zi - 12)}
      <line {x1} {y1} {x2} {y2} stroke={isAngle ? "var(--gold)" : "var(--slate)"} stroke-width={isAngle ? 1.6 : 0.8}
        stroke-dasharray={chart.timeKnown ? "" : "3 5"} />
      {@const next = chart.houses[(i + 1) % 12].cusp}
      {@const mid = h.cusp + norm(next - h.cusp) / 2}
      {@const [nx, ny] = pt(mid, (R.houseO + R.houseI) / 2)}
      <text x={nx} y={ny} class="house-num" text-anchor="middle" dominant-baseline="central">{h.house}</text>
    {/each}

    <!-- 軸點標示 -->
    {#each angles as a (a.k)}
      {@const [x, y] = pt(a.lon, R.zo + 2)}
      {@const [lx, ly] = pt(a.lon, R.zo + 24)}
      <line x1={pt(a.lon, R.zi)[0]} y1={pt(a.lon, R.zi)[1]} x2={x} y2={y} stroke="var(--gold)" stroke-width="1.6" />
      <g class="angle-label" class:hl={isHL(a.k)} role="button" tabindex="-1"
        onmouseenter={(e) => { highlight = a.k; showTip(e, `${bodyName(a.k)}　${fmtDeg(a.lon)}`); }}
        onmouseleave={() => { highlight = null; tip = null; }}
        onclick={() => onselect?.(a.k, "inner")} onkeydown={() => {}}>
        <circle cx={lx} cy={ly} r="20" fill="#07090f" stroke="var(--gold)" stroke-width="1" />
        <text x={lx} y={ly} text-anchor="middle" dominant-baseline="central" class="angle-text">{a.k.toUpperCase().replace("ASC", "AC").replace("DSC", "DC")}</text>
      </g>
    {/each}

    </g>
    <g class="layer layer-aspects">
    <!-- 相位線 -->
    <g class="aspects">
      {#each aspects as a, i (i)}
        {@const [x1, y1] = pt(lonOf(a.a, false), R.asp)}
        {@const [x2, y2] = pt(lonOf(a.b, !!crossAspects), R.asp)}
        {#if a.kind !== "conjunction"}
          <line {x1} {y1} {x2} {y2} stroke={strokeOf(a.kind)}
            stroke-width={aspectHL(a) && highlight ? 1.8 : 0.6 + a.exactness * 1.1}
            stroke-dasharray={nature(a.kind) === "minor" ? "4 4" : ""}
            opacity={aspectHL(a) ? 0.35 + a.exactness * 0.6 : 0.06}
            role="presentation"
            onmouseenter={(e) => showTip(e, `${bodyName(a.a)} ${ASPECT_NAMES[a.kind]} ${bodyName(a.b)}　容許度 ${a.orb.toFixed(1)}°${a.applying ? "　入相" : "　出相"}`)}
            onmouseleave={() => (tip = null)} />
        {/if}
      {/each}
    </g>
    <circle cx={C} cy={C} r={R.asp} fill="none" stroke="var(--line-2)" stroke-width="0.6" />

    </g>
    <g class="layer layer-planets">
    <circle cx={C} cy={C} r={R.zo + 50} fill="none" stroke="none" />
    <!-- 行星（內圈） -->
    {#each innerBodies as b (b.key)}
      {@const d = innerPos.get(b.key) ?? b.lon}
      {@const [tx1, ty1] = pt(b.lon, R.zi - 12)}
      {@const [tx2, ty2] = pt(b.lon, R.zi - 22)}
      {@const [gx, gy] = pt(d, R.innerP)}
      {@const [dx, dy] = pt(d, R.innerP - 30)}
      {@const [ax, ay] = pt(b.lon, R.asp)}
      <line x1={tx1} y1={ty1} x2={tx2} y2={ty2} stroke="var(--gold-2)" stroke-width="1.2" />
      <circle cx={ax} cy={ay} r="2.6" fill="var(--gold)" opacity={!highlight || isHL(b.key) ? 1 : 0.3} />
      <g class="planet" class:hl={isHL(b.key)} class:dim={highlight && !isHL(b.key)} role="button" tabindex="-1"
        style="transform: translate({gx}px, {gy}px)"
        onmouseenter={(e) => { highlight = b.key; showTip(e, bodyTip(b)); }}
        onmouseleave={() => { highlight = null; tip = null; }}
        onclick={() => onselect?.(b.key, "inner")} onkeydown={() => {}}>
        <circle r="19" class="halo" />
        <text dy="0.08em" class="planet-glyph" class:small={b.kind !== "planet"} text-anchor="middle" dominant-baseline="central">{glyph(b.key)}</text>
        {#if b.retrograde}<text x="15" y="13" class="retro">℞</text>{/if}
      </g>
      <text x={dx} y={dy} class="deg" text-anchor="middle" dominant-baseline="central">{Math.floor(b.deg)}°</text>
    {/each}

    <!-- 外圈 -->
    {#if outer}
      {#each outerBodies as b (b.key)}
        {@const d = outerPos.get(b.key) ?? b.lon}
        {@const [tx1, ty1] = pt(b.lon, R.zi)}
        {@const [tx2, ty2] = pt(b.lon, R.zi + 10)}
        {@const [gx, gy] = pt(d, R.outerP)}
        {@const [ax, ay] = pt(b.lon, R.asp)}
        <line x1={tx1} y1={ty1} x2={tx2} y2={ty2} stroke="var(--harmonious)" stroke-width="1.2" />
        {#if crossAspects?.some((a) => a.b === b.key)}
          <circle cx={ax} cy={ay} r="2.2" fill="var(--harmonious)" opacity=".8" />
        {/if}
        <g class="planet outer" class:hl={isHL("o:" + b.key)} role="button" tabindex="-1"
          style="transform: translate({gx}px, {gy}px)"
          onmouseenter={(e) => { highlight = b.key; showTip(e, `${outerLabel}　${bodyTip(b)}`); }}
          onmouseleave={() => { highlight = null; tip = null; }}
          onclick={() => onselect?.(b.key, "outer")} onkeydown={() => {}}>
          <circle r="17" class="halo" />
          <text dy="0.08em" class="planet-glyph outer-glyph" text-anchor="middle" dominant-baseline="central">{glyph(b.key)}</text>
          {#if b.retrograde}<text x="13" y="12" class="retro">℞</text>{/if}
        </g>
      {/each}
    {/if}

    </g>
    {#if innerLabel || outerLabel}
      <text x="0" y="30" class="legend">{innerLabel}</text>
      {#if outerLabel}<text x="0" y="76" class="legend outer-legend">外圈：{outerLabel}</text>{/if}
    {/if}
  </svg>
  {#if tip}
    <div class="tip" style="left:{tip.x}px; top:{tip.y}px">{tip.text}</div>
  {/if}
</div>

<style>
  .wheel-wrap { position: relative; width: 100%; aspect-ratio: 1; }
  svg { width: 100%; height: 100%; display: block; overflow: visible; }
  .sign-glyph { fill: var(--gold); font-size: 34px; font-family: var(--glyph); }
  .house-num { fill: var(--muted); font-size: 18px; font-family: var(--serif); }
  .angle-text { fill: var(--gold-2); font-size: 17px; font-family: var(--display); }
  .angle-label { cursor: pointer; }
  .planet { cursor: pointer; transition: transform .35s ease, opacity .2s; }
  .planet .halo { fill: transparent; stroke: transparent; transition: fill .2s, stroke .2s; }
  .planet:hover .halo, .planet.hl .halo { fill: rgba(212,178,106,.12); stroke: var(--gold-dim); }
  .planet.dim { opacity: .45; }
  .planet-glyph { fill: var(--gold-2); font-size: 38px; font-family: var(--glyph); }
  .planet-glyph.small { font-size: 30px; fill: var(--gold); }
  .outer-glyph { fill: var(--harmonious); font-size: 33px; }
  .retro { fill: var(--tense); font-size: 15px; font-family: var(--glyph); }
  .deg { fill: var(--text-2); font-size: 15px; font-family: var(--serif); }
  .legend { fill: var(--gold-2); font-family: var(--display); font-size: 30px; letter-spacing: -0.02em; stroke: var(--gold-2); stroke-width: .35px; }
  .outer-legend { fill: var(--harmonious); }
  .aspects line { transition: opacity .2s; }
  .layer { transform-box: fill-box; transform-origin: center; }
  .intro .layer-zodiac { animation: zodiacIn 1.4s cubic-bezier(.16, 1, .3, 1) both; }
  .intro .layer-houses { animation: housesIn 1.1s .15s cubic-bezier(.16, 1, .3, 1) both; }
  .intro .layer-planets { animation: planetsIn 1.6s .25s cubic-bezier(.16, 1, .3, 1) both; }
  .intro .layer-aspects { animation: aspectsIn 1s .9s ease-out both; }
  @keyframes zodiacIn { from { transform: rotate(-35deg) scale(.92); opacity: 0; } to { transform: none; opacity: 1; } }
  @keyframes housesIn { from { transform: scale(.85); opacity: 0; } to { transform: none; opacity: 1; } }
  @keyframes planetsIn { from { transform: rotate(48deg); opacity: 0; } to { transform: none; opacity: 1; } }
  @keyframes aspectsIn { from { opacity: 0; } to { opacity: 1; } }
  @media (prefers-reduced-motion: reduce) { .intro .layer { animation: none; } }
  .tip {
    position: absolute; pointer-events: none; z-index: 5; background: rgba(10, 13, 22,.96); border: 1px solid var(--gold-dim);
    color: var(--gold-2); font-size: 13px; line-height: 1.4; padding: 7px 11px; border-radius: 6px; white-space: nowrap;
  }
</style>
