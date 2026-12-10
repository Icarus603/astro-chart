import { api } from "./api";
import type { AppSettings, BirthInput, Chart, ChartSettings, Person } from "./types";

export function defaultChartSettings(): ChartSettings {
  const orbs: [string, number, boolean][] = [
    ["conjunction", 8, true], ["sextile", 5, true], ["square", 7, true], ["trine", 7, true], ["opposition", 8, true],
    ["semisextile", 2, false], ["semisquare", 2, false], ["sesquiquadrate", 2, false], ["quincunx", 3, true],
    ["quintile", 1.5, false], ["biquintile", 1.5, false],
  ];
  return {
    houseSystem: "P",
    zodiac: "tropical",
    ayanamsa: 1,
    nodeType: "true",
    lilithType: "mean",
    modernRulers: true,
    aspects: orbs.map(([key, orb, enabled]) => ({ key, orb, enabled })),
    extras: ["chiron", "node", "lilith", "fortune", "vertex"],
  };
}

export function defaultSettings(): AppSettings {
  return {
    chart: defaultChartSettings(),
    home: { name: "台北", lat: 25.0531, lon: 121.5264, tz: "Asia/Taipei" },
    transitOrb: 1,
    ai: { enabled: false, model: "", cliPath: "", acknowledged: false },
    selfId: null,
    showMinorAspects: false,
    autoUpdate: true,
  };
}

class AppState {
  settings = $state<AppSettings>(defaultSettings());
  people = $state<Person[]>([]);
  loaded = $state(false);
  currentId = $state<string | null>(null);
  /** 目前頁面要列印時使用的檔名（不含副檔名），由各頁面自己設定 */
  printTitle = $state<string | null>(null);
  toast = $state<{ text: string; kind: "info" | "error" } | null>(null);
  private cache = new Map<string, Promise<Chart>>();

  async load() {
    try {
      const s = await api.loadData("settings.json");
      if (s) {
        const parsed = JSON.parse(s) as Partial<AppSettings>;
        const d = defaultSettings();
        this.settings = { ...d, ...parsed, chart: { ...d.chart, ...(parsed.chart ?? {}) }, ai: { ...d.ai, ...(parsed.ai ?? {}) } };
      }
      const p = await api.loadData("people.json");
      if (p) this.people = JSON.parse(p);
      const q = new URLSearchParams(location.search).get("id");
      this.currentId = q ?? this.settings.selfId ?? this.people[0]?.id ?? null;
    } catch (e) {
      this.notify(`讀取資料失敗：${e}`, "error");
    }
    this.loaded = true;
  }

  async saveSettings() {
    this.cache.clear();
    await api.saveData("settings.json", JSON.stringify(this.settings, null, 2));
  }

  async savePeople() {
    await api.saveData("people.json", JSON.stringify(this.people, null, 2));
  }

  person(id: string | null | undefined) {
    return this.people.find((p) => p.id === id);
  }

  get current() {
    return this.person(this.currentId) ?? this.self;
  }

  get self() {
    return this.person(this.settings.selfId) ?? this.people[0];
  }

  async upsert(p: Person) {
    const i = this.people.findIndex((x) => x.id === p.id);
    p.updatedAt = new Date().toISOString();
    if (i >= 0) this.people[i] = p;
    else this.people.push(p);
    if (p.self) {
      this.settings.selfId = p.id;
      for (const o of this.people) if (o.id !== p.id) o.self = false;
      await this.saveSettings();
    }
    await this.savePeople();
  }

  async remove(id: string) {
    this.people = this.people.filter((p) => p.id !== id);
    if (this.settings.selfId === id) {
      this.settings.selfId = null;
      await this.saveSettings();
    }
    await this.savePeople();
  }

  chart(birth: BirthInput, settings: ChartSettings = this.settings.chart): Promise<Chart> {
    const key = JSON.stringify([birth, settings]);
    let c = this.cache.get(key);
    if (!c) {
      c = api.computeChart($state.snapshot(birth) as BirthInput, $state.snapshot(settings) as ChartSettings);
      c.catch(() => this.cache.delete(key));
      this.cache.set(key, c);
    }
    return c;
  }

  notify(text: string, kind: "info" | "error" = "info") {
    this.toast = { text, kind };
    setTimeout(() => {
      if (this.toast?.text === text) this.toast = null;
    }, 4000);
  }
}

export const app = new AppState();

export function newId() {
  return crypto.randomUUID();
}

export function snap<T>(v: T): T {
  return $state.snapshot(v) as T;
}
