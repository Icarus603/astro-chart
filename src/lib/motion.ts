// 捲動動畫用的小工具
export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
/** a 到 b 之間平滑地由 0 變 1 */
export function smooth(a: number, b: number, x: number) {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
}
/** 起步慢、中段快、收尾慢 */
export const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
export const reducedMotion = () => typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches;
