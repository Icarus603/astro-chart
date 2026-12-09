// 前端的雙盤相位計算（行運、推運疊在本命盤上時使用）。
import type { Aspect, AspectKind, Chart } from "./types";
import { ASPECT_ANGLES } from "./labels";

const sepOf = (a: number, b: number) => { const d = Math.abs((((b - a) % 360) + 360) % 360); return d > 180 ? 360 - d : d; };

export function crossAspects(inner: Chart, outer: Chart, orb = 2, kinds: string[] = ["conjunction", "sextile", "square", "trine", "opposition"], outerKeys?: string[]): Aspect[] {
  const out: Aspect[] = [];
  const ins = inner.bodies.filter((b) => !["dsc", "ic", "snode", "vertex", "fortune"].includes(b.key));
  const outs = outer.bodies.filter((b) => b.kind !== "angle" && !["snode", "vertex", "fortune"].includes(b.key) && (!outerKeys || outerKeys.includes(b.key)));
  for (const a of ins) {
    for (const b of outs) {
      const s = sepOf(a.lon, b.lon);
      let best: Aspect | null = null;
      for (const k of kinds) {
        const o = Math.abs(s - ASPECT_ANGLES[k]);
        if (o <= orb && (!best || o < best.orb)) {
          const s2 = sepOf(a.lon, b.lon + b.speed * 0.05);
          best = { a: a.key, b: b.key, kind: k as AspectKind, angle: s, orb: o, maxOrb: orb, applying: Math.abs(s2 - ASPECT_ANGLES[k]) < o, exactness: 1 - o / orb };
        }
      }
      if (best) out.push(best);
    }
  }
  return out.sort((x, y) => y.exactness - x.exactness);
}
