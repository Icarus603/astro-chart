import { app } from "./state.svelte";
import type { Chart, Person } from "./types";

/** 目前人物的本命盤，人物或設定變動時自動重算 */
export function useCurrentChart() {
  const s = $state<{ chart: Chart | null; person: Person | null; error: string; loading: boolean }>({ chart: null, person: null, error: "", loading: false });
  $effect(() => {
    const p = app.current;
    const settings = app.settings.chart;
    if (!p) {
      s.chart = null;
      s.person = null;
      return;
    }
    s.loading = true;
    app.chart(p.birth, settings)
      .then((c) => { s.chart = c; s.person = p; s.error = ""; })
      .catch((e) => { s.error = String(e); })
      .finally(() => (s.loading = false));
  });
  return s;
}
