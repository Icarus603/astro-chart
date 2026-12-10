//! 本命盤（或任意時刻盤）的完整計算：位置、宮位、相位、格局、盤型、尊貴、統計、主宰關係。

use serde::{Deserialize, Serialize};

use crate::astro::*;
use crate::swe::{self, Zodiac};
use crate::time::{self, BirthInput, TimeResolution};

#[derive(Serialize, Deserialize, Clone, Debug)]
#[serde(rename_all = "camelCase")]
pub struct AspectSetting {
    pub key: String,
    pub orb: f64,
    pub enabled: bool,
}

#[derive(Serialize, Deserialize, Clone, Debug)]
#[serde(rename_all = "camelCase", default)]
pub struct ChartSettings {
    pub house_system: String,
    pub zodiac: String,
    pub ayanamsa: i32,
    pub node_type: String,
    pub lilith_type: String,
    pub modern_rulers: bool,
    pub aspects: Vec<AspectSetting>,
    /// 額外顯示的點：chiron, node, lilith, ceres, pallas, juno, vesta, vertex, fortune
    pub extras: Vec<String>,
}

impl Default for ChartSettings {
    fn default() -> Self {
        ChartSettings {
            house_system: "P".into(),
            zodiac: "tropical".into(),
            ayanamsa: 1,
            node_type: "true".into(),
            lilith_type: "mean".into(),
            modern_rulers: true,
            aspects: AspectKind::ALL
                .iter()
                .map(|a| AspectSetting {
                    key: a.key().into(),
                    orb: a.default_orb(),
                    enabled: AspectKind::MAJOR.contains(a) || *a == AspectKind::Quincunx,
                })
                .collect(),
            extras: ["chiron", "node", "lilith", "fortune", "vertex"].iter().map(|s| s.to_string()).collect(),
        }
    }
}

impl ChartSettings {
    pub fn zodiac(&self) -> Zodiac {
        if self.zodiac == "sidereal" { Zodiac::Sidereal(self.ayanamsa) } else { Zodiac::Tropical }
    }
    pub fn hsys(&self) -> char {
        self.house_system.chars().next().unwrap_or('P')
    }
    pub fn enabled_aspects(&self) -> Vec<(AspectKind, f64)> {
        self.aspects
            .iter()
            .filter(|a| a.enabled)
            .filter_map(|a| AspectKind::from_key(&a.key).map(|k| (k, a.orb)))
            .collect()
    }
}

#[derive(Serialize, Clone, Debug, Default)]
#[serde(rename_all = "camelCase")]
pub struct Dignity {
    /// domicile | exaltation | detriment | fall | 空字串
    pub essential: String,
    pub triplicity: bool,
    pub term: bool,
    pub face: bool,
    pub peregrine: bool,
    pub score: i32,
}

#[derive(Serialize, Clone, Debug)]
#[serde(rename_all = "camelCase")]
pub struct Body {
    pub key: String,
    pub lon: f64,
    pub lat: f64,
    pub speed: f64,
    pub decl: f64,
    pub sign: usize,
    pub deg: f64,
    pub house: usize,
    pub retrograde: bool,
    pub stationary: bool,
    pub out_of_bounds: bool,
    /// combust | cazimi | underBeams | 空字串
    pub solar_phase: String,
    pub dignity: Dignity,
    /// planet | point | angle | asteroid
    pub kind: String,
}

#[derive(Serialize, Clone, Debug)]
#[serde(rename_all = "camelCase")]
pub struct Aspect {
    pub a: String,
    pub b: String,
    pub kind: AspectKind,
    pub angle: f64,
    pub orb: f64,
    pub max_orb: f64,
    pub applying: bool,
    /// 1 = 精準，0 = 剛好在容許度邊緣
    pub exactness: f64,
}

#[derive(Serialize, Clone, Debug)]
#[serde(rename_all = "camelCase")]
pub struct Pattern {
    pub kind: String,
    pub members: Vec<String>,
    pub apex: Option<String>,
    pub element: Option<String>,
    pub sign: Option<usize>,
    pub house: Option<usize>,
}

#[derive(Serialize, Clone, Debug)]
#[serde(rename_all = "camelCase")]
pub struct HouseInfo {
    pub house: usize,
    pub cusp: f64,
    pub sign: usize,
    pub ruler: String,
    pub ruler_house: usize,
    pub ruler_sign: usize,
    pub occupants: Vec<String>,
}

#[derive(Serialize, Clone, Debug, Default)]
#[serde(rename_all = "camelCase")]
pub struct Stats {
    pub elements: std::collections::BTreeMap<String, f64>,
    pub modalities: std::collections::BTreeMap<String, f64>,
    pub element_counts: std::collections::BTreeMap<String, Vec<String>>,
    pub modality_counts: std::collections::BTreeMap<String, Vec<String>>,
    pub polarity: [f64; 2],
    /// 東、西、北（地平線下）、南（地平線上）
    pub hemispheres: [usize; 4],
    pub quadrants: [usize; 4],
    pub empty_houses: Vec<usize>,
    pub angular: usize,
    pub succedent: usize,
    pub cadent: usize,
}

#[derive(Serialize, Clone, Debug)]
#[serde(rename_all = "camelCase")]
pub struct Rulership {
    pub chart_ruler: String,
    pub final_dispositors: Vec<String>,
    pub mutual_receptions: Vec<[String; 2]>,
    pub chains: Vec<Vec<String>>,
}

#[derive(Serialize, Clone, Debug)]
#[serde(rename_all = "camelCase")]
pub struct MoonPhase {
    pub angle: f64,
    pub phase: usize,
    pub waxing: bool,
    pub illumination: f64,
}

#[derive(Serialize, Clone, Debug)]
#[serde(rename_all = "camelCase")]
pub struct Chart {
    pub jd_ut: f64,
    pub time: Option<TimeResolution>,
    pub lat: f64,
    pub lon: f64,
    pub time_known: bool,
    pub zodiac: String,
    pub ayanamsa: Option<f64>,
    pub house_system: String,
    pub obliquity: f64,
    pub bodies: Vec<Body>,
    pub houses: Vec<HouseInfo>,
    pub armc: f64,
    pub aspects: Vec<Aspect>,
    pub patterns: Vec<Pattern>,
    pub shape: String,
    pub stats: Stats,
    pub rulership: Rulership,
    pub moon_phase: MoonPhase,
    pub day_chart: bool,
    pub warnings: Vec<String>,
}

impl Chart {
    pub fn body(&self, key: &str) -> Option<&Body> {
        self.bodies.iter().find(|b| b.key == key)
    }
    pub fn lon(&self, key: &str) -> Option<f64> {
        self.body(key).map(|b| b.lon)
    }
    pub fn cusps(&self) -> [f64; 12] {
        let mut c = [0.0; 12];
        for h in &self.houses {
            c[h.house - 1] = h.cusp;
        }
        c
    }
}

pub fn house_of(lon: f64, cusps: &[f64; 12]) -> usize {
    for i in 0..12 {
        let a = cusps[i];
        let b = cusps[(i + 1) % 12];
        let span = norm(b - a);
        if norm(lon - a) < span {
            return i + 1;
        }
    }
    1
}

pub fn compute_dignity(key: &str, lon: f64, day: bool) -> Dignity {
    let mut d = Dignity::default();
    if !TRADITIONAL7.contains(&key) && !["uranus", "neptune", "pluto"].contains(&key) {
        return d;
    }
    let s = sign_of(lon);
    let opp = (s + 6) % 12;
    if ruler(s, false) == key || ruler(s, true) == key {
        d.essential = "domicile".into();
        d.score += 5;
    } else if exaltation(key) == Some(s) {
        d.essential = "exaltation".into();
        d.score += 4;
    } else if ruler(opp, false) == key || ruler(opp, true) == key {
        d.essential = "detriment".into();
        d.score -= 5;
    } else if exaltation(key) == Some(opp) {
        d.essential = "fall".into();
        d.score -= 4;
    }
    if TRADITIONAL7.contains(&key) {
        let tri = triplicity(s);
        if (day && tri[0] == key) || (!day && tri[1] == key) || tri[2] == key {
            d.triplicity = true;
            d.score += 3;
        }
        if term_ruler(lon) == key {
            d.term = true;
            d.score += 2;
        }
        if face_ruler(lon) == key {
            d.face = true;
            d.score += 1;
        }
        d.peregrine = !(d.essential == "domicile" || d.essential == "exaltation" || d.triplicity || d.term || d.face);
    }
    d
}

fn body_kind(key: &str) -> &'static str {
    match key {
        "asc" | "mc" | "dsc" | "ic" => "angle",
        "node" | "snode" | "lilith" | "vertex" | "fortune" => "point",
        "ceres" | "pallas" | "juno" | "vesta" => "asteroid",
        _ => "planet",
    }
}

/// 原始點位（未分析），給推運、合盤等重用。
#[derive(Clone, Debug)]
pub struct RawPoint {
    pub key: String,
    pub lon: f64,
    pub lat: f64,
    pub speed: f64,
    pub decl: f64,
}

pub fn raw_bodies(jd: f64, settings: &ChartSettings) -> Result<Vec<RawPoint>, String> {
    let z = settings.zodiac();
    let mut out = vec![];
    for (key, id) in BODY_IDS {
        let is_main = PLANETS10.contains(key);
        if !is_main && !settings.extras.iter().any(|e| e == key) {
            continue;
        }
        match swe::calc(jd, *id, z) {
            Ok(p) => {
                let decl = swe::declination(jd, *id).unwrap_or(0.0);
                out.push(RawPoint { key: key.to_string(), lon: p.lon, lat: p.lat, speed: p.speed, decl });
            }
            Err(e) if is_main => return Err(e),
            Err(_) => {}
        }
    }
    if settings.extras.iter().any(|e| e == "node") {
        let id = if settings.node_type == "mean" { MEAN_NODE } else { TRUE_NODE };
        let p = swe::calc(jd, id, z)?;
        out.push(RawPoint { key: "node".into(), lon: p.lon, lat: 0.0, speed: p.speed, decl: 0.0 });
        out.push(RawPoint { key: "snode".into(), lon: norm(p.lon + 180.0), lat: 0.0, speed: p.speed, decl: 0.0 });
    }
    if settings.extras.iter().any(|e| e == "lilith") {
        let id = if settings.lilith_type == "true" { OSCU_APOG } else { MEAN_APOG };
        if let Ok(p) = swe::calc(jd, id, z) {
            out.push(RawPoint { key: "lilith".into(), lon: p.lon, lat: 0.0, speed: p.speed, decl: 0.0 });
        }
    }
    Ok(out)
}

pub struct Frame {
    pub cusps: [f64; 12],
    pub asc: f64,
    pub mc: f64,
    pub armc: f64,
    pub vertex: f64,
}

/// 由原始點位與宮位框架組出完整星盤。
pub fn assemble(
    jd: f64,
    raw: Vec<RawPoint>,
    frame: Option<Frame>,
    lat: f64,
    lon: f64,
    settings: &ChartSettings,
    time: Option<TimeResolution>,
) -> Chart {
    let time_known = frame.is_some();
    let eps = swe::obliquity(jd);
    let mut warnings: Vec<String> = time.as_ref().map(|t| t.warnings.clone()).unwrap_or_default();

    // 沒有出生時間時以整宮制、太陽星座為第一宮（太陽盤）做宮位參考
    let frame = frame.unwrap_or_else(|| {
        let sun = raw.iter().find(|r| r.key == "sun").map(|r| r.lon).unwrap_or(0.0);
        let start = sign_of(sun) as f64 * 30.0;
        let mut c = [0.0; 12];
        for (i, v) in c.iter_mut().enumerate() {
            *v = norm(start + i as f64 * 30.0);
        }
        Frame { cusps: c, asc: start, mc: norm(start + 270.0), armc: 0.0, vertex: 0.0 }
    });

    let sun_lon = raw.iter().find(|r| r.key == "sun").map(|r| r.lon).unwrap_or(0.0);
    let moon_lon = raw.iter().find(|r| r.key == "moon").map(|r| r.lon).unwrap_or(0.0);
    let sun_house = house_of(sun_lon, &frame.cusps);
    let day = !time_known || (7..=12).contains(&sun_house);

    let mut points = raw.clone();
    if time_known {
        for (k, v) in [("asc", frame.asc), ("mc", frame.mc), ("dsc", norm(frame.asc + 180.0)), ("ic", norm(frame.mc + 180.0))] {
            points.push(RawPoint { key: k.into(), lon: v, lat: 0.0, speed: 0.0, decl: 0.0 });
        }
        if settings.extras.iter().any(|e| e == "vertex") {
            points.push(RawPoint { key: "vertex".into(), lon: frame.vertex, lat: 0.0, speed: 0.0, decl: 0.0 });
        }
        if settings.extras.iter().any(|e| e == "fortune") {
            let f = if day { frame.asc + moon_lon - sun_lon } else { frame.asc + sun_lon - moon_lon };
            points.push(RawPoint { key: "fortune".into(), lon: norm(f), lat: 0.0, speed: 0.0, decl: 0.0 });
        }
    }

    let bodies: Vec<Body> = points
        .iter()
        .map(|p| {
            let sign = sign_of(p.lon);
            let solar_phase = if p.key != "sun" && TRADITIONAL7.contains(&p.key.as_str()) {
                let s = separation(p.lon, sun_lon);
                if s <= 17.0 / 60.0 {
                    "cazimi"
                } else if s <= 8.5 {
                    "combust"
                } else if s <= 17.0 {
                    "underBeams"
                } else {
                    ""
                }
            } else {
                ""
            };
            let thr = station_threshold(&p.key);
            Body {
                key: p.key.clone(),
                lon: p.lon,
                lat: p.lat,
                speed: p.speed,
                decl: p.decl,
                sign,
                deg: norm(p.lon) - sign as f64 * 30.0,
                house: house_of(p.lon, &frame.cusps),
                retrograde: p.speed < 0.0 && !matches!(p.key.as_str(), "node" | "snode" | "lilith"),
                stationary: thr > 0.0 && p.speed.abs() < thr,
                out_of_bounds: p.decl.abs() > eps && body_kind(&p.key) == "planet",
                solar_phase: solar_phase.into(),
                dignity: compute_dignity(&p.key, p.lon, day),
                kind: body_kind(&p.key).into(),
            }
        })
        .collect();

    let aspects = find_aspects(&bodies, settings);
    let patterns = find_patterns(&bodies, &aspects, time_known);
    let shape = chart_shape(&bodies);
    let houses = house_infos(&bodies, &frame.cusps, settings.modern_rulers);
    let stats = stats(&bodies, time_known);
    let rulership = rulership(&bodies, &frame, settings.modern_rulers, time_known);
    let angle = norm(moon_lon - sun_lon);
    let moon_phase = MoonPhase {
        angle,
        phase: ((norm(angle + 22.5)) / 45.0).floor() as usize % 8,
        waxing: angle < 180.0,
        illumination: (1.0 - angle.to_radians().cos()) / 2.0,
    };
    let ayanamsa = match settings.zodiac() {
        Zodiac::Sidereal(m) => Some(swe::ayanamsa(jd, m)),
        Zodiac::Tropical => None,
    };
    if time_known && lat.abs() > 66.0 && matches!(settings.hsys(), 'P' | 'K') {
        warnings.push("高緯度地區的 Placidus／Koch 宮位可能失真，建議改用整宮制或等宮制".into());
    }
    Chart {
        jd_ut: jd,
        time,
        lat,
        lon,
        time_known,
        zodiac: settings.zodiac.clone(),
        ayanamsa,
        house_system: if time_known { settings.house_system.clone() } else { "W".into() },
        obliquity: eps,
        bodies,
        houses,
        armc: frame.armc,
        aspects,
        patterns,
        shape,
        stats,
        rulership,
        moon_phase,
        day_chart: day,
        warnings,
    }
}

pub fn compute(input: &BirthInput, settings: &ChartSettings) -> Result<Chart, String> {
    let t = time::resolve(input)?;
    compute_at(t.jd_ut, input.lat, input.lon, input.time_known(), settings, Some(t))
}

pub fn compute_at(
    jd: f64,
    lat: f64,
    lon: f64,
    time_known: bool,
    settings: &ChartSettings,
    time: Option<TimeResolution>,
) -> Result<Chart, String> {
    let raw = raw_bodies(jd, settings)?;
    let frame = if time_known {
        let h = swe::houses(jd, lat, lon, settings.hsys(), settings.zodiac())?;
        Some(Frame { cusps: h.cusps, asc: h.asc, mc: h.mc, armc: h.armc, vertex: h.vertex })
    } else {
        None
    };
    Ok(assemble(jd, raw, frame, lat, lon, settings, time))
}

/// 相位判定。applying 用兩點速度推估 0.01 日後的容許度變化。
pub fn aspect_between(
    a_key: &str,
    a_lon: f64,
    a_speed: f64,
    b_key: &str,
    b_lon: f64,
    b_speed: f64,
    aspects: &[(AspectKind, f64)],
) -> Option<Aspect> {
    let sep = separation(a_lon, b_lon);
    let factor = (orb_factor(a_key) + orb_factor(b_key)) / 2.0;
    let mut best: Option<Aspect> = None;
    for (kind, base) in aspects {
        let max_orb = base * factor;
        let orb = (sep - kind.angle()).abs();
        if orb <= max_orb && best.as_ref().is_none_or(|b| orb < b.orb) {
            let dt = 0.01;
            let sep2 = separation(a_lon + a_speed * dt, b_lon + b_speed * dt);
            let applying = (sep2 - kind.angle()).abs() < orb;
            best = Some(Aspect {
                a: a_key.into(),
                b: b_key.into(),
                kind: *kind,
                angle: sep,
                orb,
                max_orb,
                applying,
                exactness: 1.0 - orb / max_orb,
            });
        }
    }
    best
}

fn find_aspects(bodies: &[Body], settings: &ChartSettings) -> Vec<Aspect> {
    let enabled = settings.enabled_aspects();
    let mut out = vec![];
    for i in 0..bodies.len() {
        for j in (i + 1)..bodies.len() {
            let (a, b) = (&bodies[i], &bodies[j]);
            // 軸點對立、交點軸本身不算相位
            let pair = [a.key.as_str(), b.key.as_str()];
            let skip = matches!(pair, ["asc", "dsc"] | ["mc", "ic"] | ["node", "snode"])
                || (a.kind == "angle" && b.kind == "angle")
                || (pair.contains(&"snode") && pair.iter().any(|k| *k == "node"));
            if skip {
                continue;
            }
            // 南交點、下降、天底只取合相，避免與對點重複
            let only_conj = ["snode", "dsc", "ic"].iter().any(|k| pair.contains(k));
            let list: Vec<(AspectKind, f64)> = if only_conj {
                enabled.iter().copied().filter(|(k, _)| *k == AspectKind::Conjunction).collect()
            } else {
                enabled.clone()
            };
            if let Some(asp) = aspect_between(&a.key, a.lon, a.speed, &b.key, b.lon, b.speed, &list) {
                out.push(asp);
            }
        }
    }
    out.sort_by(|x, y| y.exactness.partial_cmp(&x.exactness).unwrap());
    out
}

fn has_aspect(aspects: &[Aspect], a: &str, b: &str, kind: AspectKind) -> bool {
    aspects.iter().any(|x| x.kind == kind && ((x.a == a && x.b == b) || (x.a == b && x.b == a)))
}

fn find_patterns(bodies: &[Body], aspects: &[Aspect], time_known: bool) -> Vec<Pattern> {
    use AspectKind::*;
    let mut keys: Vec<&str> = bodies.iter().filter(|b| PLANETS10.contains(&b.key.as_str())).map(|b| b.key.as_str()).collect();
    if time_known {
        keys.push("asc");
        keys.push("mc");
    }
    let lon = |k: &str| bodies.iter().find(|b| b.key == k).map(|b| b.lon).unwrap_or(0.0);
    let n = keys.len();
    let mut out: Vec<Pattern> = vec![];
    let mk = |kind: &str, members: Vec<&str>, apex: Option<&str>| Pattern {
        kind: kind.into(),
        members: members.iter().map(|s| s.to_string()).collect(),
        apex: apex.map(|s| s.to_string()),
        element: None,
        sign: None,
        house: None,
    };
    let planet_count = |m: &[&str]| m.iter().filter(|k| !matches!(**k, "asc" | "mc")).count();

    for i in 0..n {
        for j in (i + 1)..n {
            for k in (j + 1)..n {
                let (a, b, c) = (keys[i], keys[j], keys[k]);
                if planet_count(&[a, b, c]) < 2 {
                    continue;
                }
                if has_aspect(aspects, a, b, Trine) && has_aspect(aspects, b, c, Trine) && has_aspect(aspects, a, c, Trine) {
                    let mut p = mk("grandTrine", vec![a, b, c], None);
                    let els: Vec<&str> = [a, b, c].iter().map(|x| element_of(sign_of(lon(x)))).collect();
                    if els.iter().all(|e| *e == els[0]) {
                        p.element = Some(els[0].into());
                    }
                    out.push(p);
                }
                for (x, y, apex) in [(a, b, c), (a, c, b), (b, c, a)] {
                    if has_aspect(aspects, x, y, Opposition) && has_aspect(aspects, x, apex, Square) && has_aspect(aspects, y, apex, Square) {
                        out.push(mk("tSquare", vec![x, y, apex], Some(apex)));
                    }
                    if has_aspect(aspects, x, y, Sextile) && has_aspect(aspects, x, apex, Quincunx) && has_aspect(aspects, y, apex, Quincunx) {
                        out.push(mk("yod", vec![x, y, apex], Some(apex)));
                    }
                }
            }
        }
    }
    // 四星格局
    for i in 0..n {
        for j in (i + 1)..n {
            for k in (j + 1)..n {
                for l in (k + 1)..n {
                    let q = [keys[i], keys[j], keys[k], keys[l]];
                    if planet_count(&q) < 3 {
                        continue;
                    }
                    let pairs = [(0, 1, 2, 3), (0, 2, 1, 3), (0, 3, 1, 2)];
                    for (p1, p2, p3, p4) in pairs {
                        let (a, b, c, d) = (q[p1], q[p2], q[p3], q[p4]);
                        if has_aspect(aspects, a, b, Opposition) && has_aspect(aspects, c, d, Opposition) {
                            let squares = has_aspect(aspects, a, c, Square)
                                && has_aspect(aspects, a, d, Square)
                                && has_aspect(aspects, b, c, Square)
                                && has_aspect(aspects, b, d, Square);
                            if squares {
                                out.push(mk("grandCross", q.to_vec(), None));
                            }
                            let rect = (has_aspect(aspects, a, c, Trine) && has_aspect(aspects, b, d, Trine) && has_aspect(aspects, a, d, Sextile) && has_aspect(aspects, b, c, Sextile))
                                || (has_aspect(aspects, a, d, Trine) && has_aspect(aspects, b, c, Trine) && has_aspect(aspects, a, c, Sextile) && has_aspect(aspects, b, d, Sextile));
                            if rect {
                                out.push(mk("mysticRectangle", q.to_vec(), None));
                            }
                        }
                    }
                }
            }
        }
    }
    // 風箏：大三角 + 一顆對沖其中一角、六合另兩角
    let trines: Vec<Pattern> = out.iter().filter(|p| p.kind == "grandTrine").cloned().collect();
    for gt in trines {
        for x in &keys {
            if gt.members.iter().any(|m| m == x) {
                continue;
            }
            for (idx, m) in gt.members.iter().enumerate() {
                let others: Vec<&String> = gt.members.iter().enumerate().filter(|(i, _)| *i != idx).map(|(_, s)| s).collect();
                if has_aspect(aspects, x, m, Opposition) && others.iter().all(|o| has_aspect(aspects, x, o, Sextile)) {
                    let mut members: Vec<&str> = gt.members.iter().map(|s| s.as_str()).collect();
                    members.push(x);
                    out.push(mk("kite", members, Some(x)));
                }
            }
        }
    }
    // 星群：同星座或同宮 3 顆以上行星
    for s in 0..12 {
        let m: Vec<&str> = bodies.iter().filter(|b| PLANETS10.contains(&b.key.as_str()) && b.sign == s).map(|b| b.key.as_str()).collect();
        if m.len() >= 3 {
            let mut p = mk("stellium", m, None);
            p.sign = Some(s);
            out.push(p);
        }
    }
    if time_known {
        for h in 1..=12 {
            let m: Vec<&str> = bodies.iter().filter(|b| PLANETS10.contains(&b.key.as_str()) && b.house == h).map(|b| b.key.as_str()).collect();
            if m.len() >= 3 {
                let mut p = mk("stellium", m, None);
                p.house = Some(h);
                out.push(p);
            }
        }
    }
    out
}

/// Jones 七種盤型（只看十大行星）。
pub fn chart_shape(bodies: &[Body]) -> String {
    let mut lons: Vec<f64> = bodies.iter().filter(|b| PLANETS10.contains(&b.key.as_str())).map(|b| norm(b.lon)).collect();
    if lons.len() < 10 {
        return "splay".into();
    }
    lons.sort_by(|a, b| a.partial_cmp(b).unwrap());
    let gaps = |v: &[f64]| -> Vec<f64> { (0..v.len()).map(|i| norm(v[(i + 1) % v.len()] - v[i])).collect() };
    let g = gaps(&lons);
    let max_gap = g.iter().cloned().fold(0.0, f64::max);
    let span = 360.0 - max_gap;
    if span <= 120.0 {
        return "bundle".into();
    }
    // 提桶：去掉一顆後其餘集中在半圈內，且該顆兩側都空出至少 40°
    for i in 0..10 {
        let mut rest = lons.clone();
        let single = rest.remove(i);
        let rg = gaps(&rest);
        let rmax = rg.iter().cloned().fold(0.0, f64::max);
        if 360.0 - rmax <= 180.0 {
            let prev = lons[(i + 9) % 10];
            let next = lons[(i + 1) % 10];
            if norm(single - prev) >= 40.0 && norm(next - single) >= 40.0 && span > 180.0 {
                return "bucket".into();
            }
        }
    }
    if span <= 180.0 {
        return "bowl".into();
    }
    if span <= 240.0 {
        return "locomotive".into();
    }
    let mut sorted = g.clone();
    sorted.sort_by(|a, b| b.partial_cmp(a).unwrap());
    if sorted[0] >= 60.0 && sorted[1] >= 60.0 {
        return "seesaw".into();
    }
    let signs: std::collections::HashSet<usize> = lons.iter().map(|l| sign_of(*l)).collect();
    if max_gap < 60.0 && signs.len() >= 7 {
        return "splash".into();
    }
    "splay".into()
}

fn house_infos(bodies: &[Body], cusps: &[f64; 12], modern: bool) -> Vec<HouseInfo> {
    (0..12)
        .map(|i| {
            let sign = sign_of(cusps[i]);
            let r = ruler(sign, modern);
            let rb = bodies.iter().find(|b| b.key == r);
            HouseInfo {
                house: i + 1,
                cusp: cusps[i],
                sign,
                ruler: r.into(),
                ruler_house: rb.map(|b| b.house).unwrap_or(0),
                ruler_sign: rb.map(|b| b.sign).unwrap_or(0),
                occupants: bodies.iter().filter(|b| b.house == i + 1 && b.kind != "angle").map(|b| b.key.clone()).collect(),
            }
        })
        .collect()
}

fn weight(key: &str) -> f64 {
    match key {
        "sun" | "moon" => 3.0,
        "asc" => 2.5,
        "mercury" | "venus" | "mars" => 2.0,
        "jupiter" | "saturn" | "mc" => 1.5,
        "uranus" | "neptune" | "pluto" => 1.0,
        _ => 0.0,
    }
}

fn stats(bodies: &[Body], time_known: bool) -> Stats {
    let mut st = Stats::default();
    for e in ["fire", "earth", "air", "water"] {
        st.elements.insert(e.into(), 0.0);
        st.element_counts.insert(e.into(), vec![]);
    }
    for m in ["cardinal", "fixed", "mutable"] {
        st.modalities.insert(m.into(), 0.0);
        st.modality_counts.insert(m.into(), vec![]);
    }
    for b in bodies {
        let w = weight(&b.key);
        if w == 0.0 || (!time_known && b.kind == "angle") {
            continue;
        }
        let e = element_of(b.sign);
        let m = modality_of(b.sign);
        *st.elements.get_mut(e).unwrap() += w;
        *st.modalities.get_mut(m).unwrap() += w;
        st.element_counts.get_mut(e).unwrap().push(b.key.clone());
        st.modality_counts.get_mut(m).unwrap().push(b.key.clone());
        if b.sign % 2 == 0 { st.polarity[0] += w } else { st.polarity[1] += w }
    }
    if time_known {
        for b in bodies.iter().filter(|b| PLANETS10.contains(&b.key.as_str())) {
            let h = b.house;
            if [10, 11, 12, 1, 2, 3].contains(&h) { st.hemispheres[0] += 1 } else { st.hemispheres[1] += 1 }
            if h <= 6 { st.hemispheres[2] += 1 } else { st.hemispheres[3] += 1 }
            st.quadrants[(h - 1) / 3] += 1;
            match h % 3 {
                1 => st.angular += 1,
                2 => st.succedent += 1,
                _ => st.cadent += 1,
            }
        }
        st.empty_houses = (1..=12)
            .filter(|h| !bodies.iter().any(|b| PLANETS10.contains(&b.key.as_str()) && b.house == *h))
            .collect();
    }
    st
}

fn rulership(bodies: &[Body], frame: &Frame, modern: bool, time_known: bool) -> Rulership {
    let sign_of_key = |k: &str| bodies.iter().find(|b| b.key == k).map(|b| b.sign);
    let chart_ruler = if time_known { ruler(sign_of(frame.asc), modern).to_string() } else { String::new() };
    // 定位星鏈用傳統守護
    let mut chains = vec![];
    let mut finals = std::collections::BTreeSet::new();
    for start in TRADITIONAL7.iter().chain(["uranus", "neptune", "pluto"].iter()) {
        let mut chain = vec![start.to_string()];
        let mut cur = start.to_string();
        loop {
            let Some(s) = sign_of_key(&cur) else { break };
            let next = ruler(s, false).to_string();
            if next == cur {
                finals.insert(cur.clone());
                break;
            }
            if chain.contains(&next) {
                chain.push(next);
                break;
            }
            chain.push(next.clone());
            cur = next;
        }
        chains.push(chain);
    }
    let mut mutual = vec![];
    for (i, a) in TRADITIONAL7.iter().enumerate() {
        for b in TRADITIONAL7.iter().skip(i + 1) {
            if let (Some(sa), Some(sb)) = (sign_of_key(a), sign_of_key(b)) {
                if ruler(sa, false) == *b && ruler(sb, false) == *a {
                    mutual.push([a.to_string(), b.to_string()]);
                }
            }
        }
    }
    Rulership { chart_ruler, final_dispositors: finals.into_iter().collect(), mutual_receptions: mutual, chains }
}

#[cfg(test)]
mod tests {
    use super::*;

    pub fn init() {
        let p = concat!(env!("CARGO_MANIFEST_DIR"), "/resources/ephe");
        swe::init(p);
    }

    #[test]
    fn j2000_positions() {
        init();
        // J2000.0 太陽約在摩羯 10°（黃經 280.37）
        let input = BirthInput {
            year: 2000, month: 1, day: 1, hour: 12, minute: 0, second: 0, time_precision: "exact".into(),
            lat: 51.4779, lon: 0.0, tz: Some("UTC".into()), offset_minutes: None, lmt: false, gregorian: false,
        };
        let c = compute(&input, &ChartSettings::default()).unwrap();
        let sun = c.body("sun").unwrap();
        assert!((sun.lon - 280.37).abs() < 0.02, "sun {}", sun.lon);
        assert_eq!(sun.sign, 9);
        let moon = c.body("moon").unwrap();
        assert!((moon.lon - 223.32).abs() < 0.1, "moon {}", moon.lon);
        assert!(c.body("chiron").is_some());
        assert_eq!(c.houses.len(), 12);
        assert!(c.body("asc").is_some());
        // 土星在金牛（入相位尊貴檢查）
        let sat = c.body("saturn").unwrap();
        assert_eq!(sat.sign, 1);
        assert!(!c.aspects.is_empty());
    }

    #[test]
    fn unknown_time() {
        init();
        let input = BirthInput {
            year: 1990, month: 5, day: 5, hour: 0, minute: 0, second: 0, time_precision: "unknown".into(),
            lat: 25.0, lon: 121.5, tz: Some("Asia/Taipei".into()), offset_minutes: None, lmt: false, gregorian: false,
        };
        let c = compute(&input, &ChartSettings::default()).unwrap();
        assert!(!c.time_known);
        assert!(c.body("asc").is_none());
        assert!(!c.warnings.is_empty());
    }

    #[test]
    fn dignity_table() {
        let d = compute_dignity("mars", 5.0, true);
        assert_eq!(d.essential, "domicile");
        let d = compute_dignity("venus", 185.0, true);
        assert_eq!(d.essential, "domicile");
        let d = compute_dignity("sun", 190.0, true);
        assert_eq!(d.essential, "fall");
    }
}
