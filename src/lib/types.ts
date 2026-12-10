// 與 Rust 端序列化結構對應的型別。

export interface BirthInput {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second?: number;
  timePrecision: "exact" | "approx" | "unknown";
  lat: number;
  lon: number;
  tz?: string | null;
  offsetMinutes?: number | null;
  lmt?: boolean;
  /** 1582-10-15 以前的日期：true 表示輸入的是推算格里曆；省略或 false 依儒略曆 */
  gregorian?: boolean;
}

export interface AspectSetting {
  key: string;
  orb: number;
  enabled: boolean;
}

export interface ChartSettings {
  houseSystem: string;
  zodiac: "tropical" | "sidereal";
  ayanamsa: number;
  nodeType: "true" | "mean";
  lilithType: "mean" | "true";
  modernRulers: boolean;
  aspects: AspectSetting[];
  extras: string[];
}

export interface TimeResolution {
  jdUt: number;
  utc: string;
  offsetMinutes: number;
  dst: boolean;
  source: string;
  warnings: string[];
}

export interface Dignity {
  essential: "" | "domicile" | "exaltation" | "detriment" | "fall";
  triplicity: boolean;
  term: boolean;
  face: boolean;
  peregrine: boolean;
  score: number;
}

export interface Body {
  key: string;
  lon: number;
  lat: number;
  speed: number;
  decl: number;
  sign: number;
  deg: number;
  house: number;
  retrograde: boolean;
  stationary: boolean;
  outOfBounds: boolean;
  solarPhase: "" | "combust" | "cazimi" | "underBeams";
  dignity: Dignity;
  kind: "planet" | "point" | "angle" | "asteroid";
}

export type AspectKind =
  | "conjunction"
  | "sextile"
  | "square"
  | "trine"
  | "opposition"
  | "semisextile"
  | "semisquare"
  | "sesquiquadrate"
  | "quincunx"
  | "quintile"
  | "biquintile";

export interface Aspect {
  a: string;
  b: string;
  kind: AspectKind;
  angle: number;
  orb: number;
  maxOrb: number;
  applying: boolean;
  exactness: number;
}

export interface Pattern {
  kind: "grandTrine" | "tSquare" | "grandCross" | "yod" | "kite" | "mysticRectangle" | "stellium";
  members: string[];
  apex: string | null;
  element: string | null;
  sign: number | null;
  house: number | null;
}

export interface HouseInfo {
  house: number;
  cusp: number;
  sign: number;
  ruler: string;
  rulerHouse: number;
  rulerSign: number;
  occupants: string[];
}

export interface Stats {
  elements: Record<string, number>;
  modalities: Record<string, number>;
  elementCounts: Record<string, string[]>;
  modalityCounts: Record<string, string[]>;
  polarity: [number, number];
  hemispheres: [number, number, number, number];
  quadrants: [number, number, number, number];
  emptyHouses: number[];
  angular: number;
  succedent: number;
  cadent: number;
}

export interface Chart {
  jdUt: number;
  time: TimeResolution | null;
  lat: number;
  lon: number;
  timeKnown: boolean;
  zodiac: string;
  ayanamsa: number | null;
  houseSystem: string;
  obliquity: number;
  bodies: Body[];
  houses: HouseInfo[];
  armc: number;
  aspects: Aspect[];
  patterns: Pattern[];
  shape: string;
  stats: Stats;
  rulership: {
    chartRuler: string;
    finalDispositors: string[];
    mutualReceptions: [string, string][];
    chains: string[][];
  };
  moonPhase: { angle: number; phase: number; waxing: boolean; illumination: number };
  dayChart: boolean;
  warnings: string[];
}

export interface City {
  id: number;
  name: string;
  ascii: string;
  zh: string[];
  country: string;
  region: string;
  lat: number;
  lon: number;
  population: number;
  tz: string;
}

export interface Person {
  id: string;
  name: string;
  tags: string[];
  note: string;
  birth: BirthInput;
  place: { name: string; country: string; region: string };
  self?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface AspectEvent {
  technique: "transit" | "progression" | "solarArc";
  mover: string;
  target: string;
  kind: AspectKind;
  start: string;
  end: string;
  exact: string[];
  startJd: number;
  endJd: number;
  exactJd: number[];
}

export interface LifeEvent {
  kind: "ingress" | "station" | "lunation" | "houseIngress";
  body: string;
  value: string;
  date: string;
  jd: number;
}

export interface SkyEvent {
  kind: "ingress" | "station" | "lunation" | "eclipse" | "voidStart" | "voidEnd";
  body: string;
  value: string;
  date: string;
  jd: number;
  lon: number | null;
}

export interface Profection {
  age: number;
  house: number;
  sign: number;
  lord: string;
  start: string;
  end: string;
  months: [string, number, string][];
}

export interface Firdar {
  lord: string;
  sub: string | null;
  start: string;
  end: string;
  startJd: number;
  endJd: number;
}

export interface Synastry {
  aspects: Aspect[];
  overlays: { owner: "a" | "b"; body: string; house: number }[];
}

export interface ElectionWindow {
  start: string;
  end: string;
  startJd: number;
  endJd: number;
  score: number;
  total: number;
  met: string[];
  ascSign: number;
  moonSign: number;
}

export interface RectifyCandidate {
  minute: number;
  time: string;
  asc: number;
  mc: number;
  score: number;
  hits: string[];
}

export interface AppSettings {
  chart: ChartSettings;
  home: { name: string; lat: number; lon: number; tz: string };
  transitOrb: number;
  ai: { enabled: boolean; model: string; cliPath: string; acknowledged: boolean };
  selfId: string | null;
  showMinorAspects: boolean;
  autoUpdate: boolean;
}
