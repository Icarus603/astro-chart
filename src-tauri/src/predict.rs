//! 預測技法：行運事件、次限推運、太陽弧、回歸盤、小限、法達星限。

use serde::{Deserialize, Serialize};

use crate::astro::*;
use crate::chart::{self, Chart, ChartSettings, Frame};
use crate::swe::{self, Zodiac};
use crate::time::jd_to_iso;

pub const YEAR: f64 = 365.242_19;

#[derive(Serialize, Clone, Debug)]
#[serde(rename_all = "camelCase")]
pub struct AspectEvent {
    /// transit | progression | solarArc
    pub technique: String,
    pub mover: String,
    pub target: String,
    pub kind: AspectKind,
    pub start: String,
    pub end: String,
    pub exact: Vec<String>,
    pub start_jd: f64,
    pub end_jd: f64,
    pub exact_jd: Vec<f64>,
}

fn max_speed(key: &str) -> f64 {
    match key {
        "moon" => 15.0,
        "mercury" => 2.3,
        "venus" => 1.3,
        "sun" => 1.05,
        "mars" => 0.8,
        "jupiter" => 0.25,
        "saturn" | "chiron" => 0.15,
        _ => 0.07,
    }
}

/// 對一顆移動點與一組固定目標掃描相位事件。
/// pos(jd) 回傳移動點黃經；step 需小於 orb / 最大速度，才不會漏掉快速通過的相位。
pub fn scan<F: Fn(f64) -> f64>(
    technique: &str,
    mover: &str,
    pos: F,
    targets: &[(String, f64)],
    aspects: &[AspectKind],
    orb: f64,
    start: f64,
    end: f64,
    step: f64,
) -> Vec<AspectEvent> {
    let n = ((end - start) / step).ceil() as usize + 1;
    let times: Vec<f64> = (0..=n).map(|i| start + i as f64 * step).collect();
    let lons: Vec<f64> = times.iter().map(|t| pos(*t)).collect();
    let mut out = vec![];
    for (tkey, tlon) in targets {
        // 推運與太陽弧對自己本命位置的相位沒有意義；行運則保留（例如土星回歸）
        if tkey == mover && technique != "transit" {
            continue;
        }
        for kind in aspects {
            let a = kind.angle();
            let points: Vec<f64> = if a == 0.0 || a == 180.0 { vec![norm(tlon + a)] } else { vec![norm(tlon + a), norm(tlon - a)] };
            for p in points {
                let g: Vec<f64> = lons.iter().map(|l| signed_diff(p, *l)).collect();
                let gf = |t: f64| signed_diff(p, pos(t));
                let mut i = 0;
                while i < g.len() {
                    // 找出一段在容許度內（或在兩個取樣之間快速穿越）的區間
                    let crosses = |j: usize| j + 1 < g.len() && g[j].signum() != g[j + 1].signum() && g[j].abs() < 30.0 && g[j + 1].abs() < 30.0;
                    if g[i].abs() > orb && !crosses(i) {
                        i += 1;
                        continue;
                    }
                    let first = i;
                    let mut last = i;
                    while last + 1 < g.len() && (g[last + 1].abs() <= orb || crosses(last)) {
                        last += 1;
                    }
                    // 邊界細化
                    let refine_edge = |lo: f64, hi: f64, entering: bool| -> f64 {
                        let (mut lo, mut hi) = (lo, hi);
                        for _ in 0..30 {
                            let mid = (lo + hi) / 2.0;
                            let inside = gf(mid).abs() <= orb;
                            if inside == entering { hi = mid } else { lo = mid }
                        }
                        (lo + hi) / 2.0
                    };
                    let s = if g[first].abs() <= orb {
                        if first == 0 { times[0] } else { refine_edge(times[first - 1], times[first], true) }
                    } else {
                        refine_edge(times[first], times[(first + 1).min(g.len() - 1)], true)
                    };
                    let e = if g[last].abs() <= orb {
                        if last + 1 >= g.len() { times[last] } else { refine_edge(times[last], times[last + 1], false) }
                    } else {
                        refine_edge(times[last.saturating_sub(1)], times[last], false)
                    };
                    let mut exact = vec![];
                    for j in first.saturating_sub(1)..=last.min(g.len() - 2) {
                        if g[j] == 0.0 {
                            exact.push(times[j]);
                        } else if g[j].signum() != g[j + 1].signum() && g[j].abs() < 30.0 {
                            let (mut lo, mut hi) = (times[j], times[j + 1]);
                            let slo = g[j].signum();
                            for _ in 0..40 {
                                let mid = (lo + hi) / 2.0;
                                if gf(mid).signum() == slo { lo = mid } else { hi = mid }
                            }
                            exact.push((lo + hi) / 2.0);
                        }
                    }
                    exact.dedup_by(|a, b| (*a - *b).abs() < 0.01);
                    let (s, e) = (s.max(start), e.min(end));
                    if e > s && (!exact.is_empty() || e - s > step) {
                        out.push(AspectEvent {
                            technique: technique.into(),
                            mover: mover.into(),
                            target: tkey.clone(),
                            kind: *kind,
                            start: jd_to_iso(s),
                            end: jd_to_iso(e),
                            exact: exact.iter().map(|j| jd_to_iso(*j)).collect(),
                            start_jd: s,
                            end_jd: e,
                            exact_jd: exact,
                        });
                    }
                    i = last + 1;
                }
            }
        }
    }
    out
}

pub fn natal_targets(natal: &Chart, include_points: bool) -> Vec<(String, f64)> {
    natal
        .bodies
        .iter()
        .filter(|b| {
            PLANETS10.contains(&b.key.as_str())
                || (include_points && matches!(b.key.as_str(), "asc" | "mc" | "node" | "chiron"))
        })
        .map(|b| (b.key.clone(), b.lon))
        .collect()
}

#[derive(Deserialize, Clone, Debug)]
#[serde(rename_all = "camelCase")]
pub struct TransitQuery {
    pub start_jd: f64,
    pub end_jd: f64,
    pub movers: Vec<String>,
    pub aspects: Vec<String>,
    pub orb: f64,
}

pub fn transits(natal: &Chart, q: &TransitQuery, settings: &ChartSettings) -> Vec<AspectEvent> {
    let z = settings.zodiac();
    let targets = natal_targets(natal, true);
    let aspects: Vec<AspectKind> = q.aspects.iter().filter_map(|k| AspectKind::from_key(k)).collect();
    let mut out = vec![];
    for m in &q.movers {
        let id = if m == "node" { if settings.node_type == "mean" { MEAN_NODE } else { TRUE_NODE } } else if let Some(id) = body_id(m) { id } else { continue };
        let step = (q.orb / (max_speed(m) * 1.3)).min(1.0);
        let pos = |t: f64| swe::calc(t, id, z).map(|p| p.lon).unwrap_or(0.0);
        out.extend(scan("transit", m, pos, &targets, &aspects, q.orb, q.start_jd, q.end_jd, step));
    }
    out.sort_by(|a, b| a.start_jd.partial_cmp(&b.start_jd).unwrap());
    out
}

/// 黃經 → 赤經（緯度 0 的黃道點）。
fn ecl_to_ra(lon: f64, eps: f64) -> f64 {
    let (l, e) = (lon.to_radians(), eps.to_radians());
    norm((l.sin() * e.cos()).atan2(l.cos()).to_degrees())
}

pub fn progressed_jd(natal_jd: f64, target_jd: f64) -> f64 {
    natal_jd + (target_jd - natal_jd) / YEAR
}

/// 次限推運盤：行星用「一日一年」，軸點用太陽弧推進天頂。
pub fn progressed_chart(natal: &Chart, target_jd: f64, settings: &ChartSettings) -> Result<Chart, String> {
    let jd_p = progressed_jd(natal.jd_ut, target_jd);
    let raw = chart::raw_bodies(jd_p, settings)?;
    let frame = if natal.time_known {
        let sun_n = natal.lon("sun").unwrap_or(0.0);
        let sun_p = raw.iter().find(|r| r.key == "sun").map(|r| r.lon).unwrap_or(sun_n);
        let arc = norm(sun_p - sun_n);
        let mc_n = natal.lon("mc").unwrap_or(0.0);
        let mc_p = norm(mc_n + arc);
        let eps = swe::obliquity(jd_p);
        let h = swe::houses_armc(ecl_to_ra(mc_p, eps), natal.lat, eps, settings.hsys())?;
        Some(Frame { cusps: h.cusps, asc: h.asc, mc: h.mc, armc: h.armc, vertex: h.vertex })
    } else {
        None
    };
    Ok(chart::assemble(jd_p, raw, frame, natal.lat, natal.lon, settings, None))
}

#[derive(Serialize, Clone, Debug)]
#[serde(rename_all = "camelCase")]
pub struct LifeEvent {
    /// ingress | station | lunation | houseIngress | profection
    pub kind: String,
    pub body: String,
    pub value: String,
    pub date: String,
    pub jd: f64,
}

/// 推運事件：推運行星對本命的相位、換座、轉向、推運月亮換宮、推運月相。
pub fn progression_events(natal: &Chart, start: f64, end: f64, settings: &ChartSettings) -> (Vec<AspectEvent>, Vec<LifeEvent>) {
    let z = settings.zodiac();
    let targets = natal_targets(natal, true);
    let to_p = |t: f64| progressed_jd(natal.jd_ut, t);
    let mut aspects = vec![];
    for key in ["sun", "moon", "mercury", "venus", "mars"] {
        let id = body_id(key).unwrap();
        let pos = |t: f64| swe::calc(to_p(t), id, z).map(|p| p.lon).unwrap_or(0.0);
        let step = if key == "moon" { 10.0 } else { 30.0 };
        aspects.extend(scan("progression", key, pos, &targets, &AspectKind::MAJOR, 1.0, start, end, step));
    }
    // 推運軸點（太陽弧推天頂）對本命行星
    if natal.time_known {
        let sun_n = natal.lon("sun").unwrap_or(0.0);
        let sun_id = body_id("sun").unwrap();
        for (key, base) in [("mc", natal.lon("mc").unwrap_or(0.0)), ("asc", natal.lon("asc").unwrap_or(0.0))] {
            let pos = |t: f64| {
                let arc = norm(swe::calc(to_p(t), sun_id, z).map(|p| p.lon).unwrap_or(sun_n) - sun_n);
                if key == "mc" {
                    norm(base + arc)
                } else {
                    let jd_p = to_p(t);
                    let eps = swe::obliquity(jd_p);
                    swe::houses_armc(ecl_to_ra(norm(natal.lon("mc").unwrap_or(0.0) + arc), eps), natal.lat, eps, settings.hsys())
                        .map(|h| h.asc)
                        .unwrap_or(base)
                }
            };
            let tg: Vec<(String, f64)> = targets.iter().filter(|(k, _)| PLANETS10.contains(&k.as_str())).cloned().collect();
            aspects.extend(scan("progression", key, pos, &tg, &AspectKind::MAJOR, 1.0, start, end, 30.0));
        }
    }

    let mut life = vec![];
    let step = 7.0;
    let n = ((end - start) / step).ceil() as usize;
    let cusps = natal.cusps();
    let mut prev: Option<(f64, Vec<(String, f64, f64)>)> = None;
    let keys = ["sun", "moon", "mercury", "venus", "mars", "jupiter", "saturn"];
    for i in 0..=n {
        let t = start + i as f64 * step;
        let jd_p = to_p(t);
        let cur: Vec<(String, f64, f64)> = keys
            .iter()
            .filter_map(|k| swe::calc(jd_p, body_id(k).unwrap(), z).ok().map(|p| (k.to_string(), p.lon, p.speed)))
            .collect();
        if let Some((pt, pv)) = &prev {
            for (a, b) in pv.iter().zip(cur.iter()) {
                if sign_of(a.1) != sign_of(b.1) {
                    life.push(LifeEvent { kind: "ingress".into(), body: b.0.clone(), value: SIGNS[sign_of(b.1)].into(), date: jd_to_iso(t), jd: t });
                }
                if a.2.signum() != b.2.signum() && b.0 != "sun" && b.0 != "moon" {
                    let v = if b.2 < 0.0 { "retrograde" } else { "direct" };
                    life.push(LifeEvent { kind: "station".into(), body: b.0.clone(), value: v.into(), date: jd_to_iso(t), jd: t });
                }
                if b.0 == "moon" && natal.time_known && chart::house_of(a.1, &cusps) != chart::house_of(b.1, &cusps) {
                    life.push(LifeEvent { kind: "houseIngress".into(), body: "moon".into(), value: chart::house_of(b.1, &cusps).to_string(), date: jd_to_iso(t), jd: t });
                }
            }
            let ph = |v: &Vec<(String, f64, f64)>| (norm(v[1].1 - v[0].1) / 90.0).floor() as i32;
            if ph(pv) != ph(&cur) {
                let names = ["newMoon", "firstQuarter", "fullMoon", "lastQuarter"];
                life.push(LifeEvent { kind: "lunation".into(), body: "moon".into(), value: names[ph(&cur) as usize % 4].into(), date: jd_to_iso(t), jd: t });
            }
            let _ = pt;
        }
        prev = Some((t, cur));
    }
    (aspects, life)
}

/// 太陽弧：所有本命點加上（推運太陽 − 本命太陽）。
pub fn solar_arc_chart(natal: &Chart, target_jd: f64, settings: &ChartSettings) -> Result<Chart, String> {
    let jd_p = progressed_jd(natal.jd_ut, target_jd);
    let sun_p = swe::calc(jd_p, 0, settings.zodiac())?.lon;
    let arc = norm(sun_p - natal.lon("sun").unwrap_or(0.0));
    let raw: Vec<chart::RawPoint> = natal
        .bodies
        .iter()
        .filter(|b| b.kind != "angle" && !matches!(b.key.as_str(), "fortune" | "vertex"))
        .map(|b| chart::RawPoint { key: b.key.clone(), lon: norm(b.lon + arc), lat: b.lat, speed: b.speed, decl: b.decl })
        .collect();
    let frame = if natal.time_known {
        let mut c = natal.cusps();
        for v in c.iter_mut() {
            *v = norm(*v + arc);
        }
        Some(Frame { cusps: c, asc: norm(natal.lon("asc").unwrap_or(0.0) + arc), mc: norm(natal.lon("mc").unwrap_or(0.0) + arc), armc: 0.0, vertex: 0.0 })
    } else {
        None
    };
    Ok(chart::assemble(natal.jd_ut, raw, frame, natal.lat, natal.lon, settings, None))
}

pub fn solar_arc_events(natal: &Chart, start: f64, end: f64, settings: &ChartSettings) -> Vec<AspectEvent> {
    let z = settings.zodiac();
    let sun_n = natal.lon("sun").unwrap_or(0.0);
    let targets = natal_targets(natal, true);
    let movers: Vec<(String, f64)> = targets.clone();
    let mut out = vec![];
    for (key, base) in movers {
        let pos = |t: f64| {
            let arc = norm(swe::calc(progressed_jd(natal.jd_ut, t), 0, z).map(|p| p.lon).unwrap_or(sun_n) - sun_n);
            norm(base + arc)
        };
        let aspects = [AspectKind::Conjunction, AspectKind::Square, AspectKind::Opposition];
        out.extend(scan("solarArc", &key, pos, &targets, &aspects, 1.0, start, end, 30.0));
    }
    out.sort_by(|a, b| a.start_jd.partial_cmp(&b.start_jd).unwrap());
    out
}

/// 太陽回歸：在 after_jd 之後太陽首次回到本命位置的時刻，盤面以指定地點起盤。
pub fn solar_return(natal: &Chart, after_jd: f64, lat: f64, lon: f64, settings: &ChartSettings) -> Result<Chart, String> {
    let sun = natal.lon("sun").ok_or("缺少太陽")?;
    let jd = swe::sun_cross(sun, after_jd, settings.zodiac())?;
    chart::compute_at(jd, lat, lon, true, settings, None)
}

pub fn lunar_return(natal: &Chart, after_jd: f64, lat: f64, lon: f64, settings: &ChartSettings) -> Result<Chart, String> {
    let moon = natal.lon("moon").ok_or("缺少月亮")?;
    let jd = swe::moon_cross(moon, after_jd, settings.zodiac())?;
    chart::compute_at(jd, lat, lon, true, settings, None)
}

#[derive(Serialize, Clone, Debug)]
#[serde(rename_all = "camelCase")]
pub struct Profection {
    pub age: i32,
    pub house: usize,
    pub sign: usize,
    pub lord: String,
    pub start: String,
    pub end: String,
    pub months: Vec<(String, usize, String)>,
}

pub fn profections(natal: &Chart, from_age: i32, to_age: i32) -> Vec<Profection> {
    let asc_sign = natal.body("asc").map(|b| b.sign).unwrap_or_else(|| natal.body("sun").map(|b| b.sign).unwrap_or(0));
    (from_age.max(0)..=to_age)
        .map(|age| {
            let sign = (asc_sign + age as usize) % 12;
            let s = natal.jd_ut + age as f64 * YEAR;
            let months = (0..12)
                .map(|m| {
                    let ms = (sign + m) % 12;
                    (jd_to_iso(s + m as f64 * YEAR / 12.0), ms, ruler(ms, false).to_string())
                })
                .collect();
            Profection {
                age,
                house: age as usize % 12 + 1,
                sign,
                lord: ruler(sign, false).into(),
                start: jd_to_iso(s),
                end: jd_to_iso(s + YEAR),
                months,
            }
        })
        .collect()
}

#[derive(Serialize, Clone, Debug)]
#[serde(rename_all = "camelCase")]
pub struct Firdar {
    pub lord: String,
    pub sub: Option<String>,
    pub start: String,
    pub end: String,
    pub start_jd: f64,
    pub end_jd: f64,
}

pub fn firdaria(natal: &Chart) -> Vec<Firdar> {
    let day = [("sun", 10.0), ("venus", 8.0), ("mercury", 13.0), ("moon", 9.0), ("saturn", 11.0), ("jupiter", 12.0), ("mars", 7.0), ("node", 3.0), ("snode", 2.0)];
    let night = [("moon", 9.0), ("saturn", 11.0), ("jupiter", 12.0), ("mars", 7.0), ("sun", 10.0), ("venus", 8.0), ("mercury", 13.0), ("node", 3.0), ("snode", 2.0)];
    let seq = if natal.day_chart { day } else { night };
    let chaldean = ["sun", "venus", "mercury", "moon", "saturn", "jupiter", "mars"];
    let mut out = vec![];
    let mut t = natal.jd_ut;
    for (lord, years) in seq {
        let len = years * YEAR;
        out.push(Firdar { lord: lord.into(), sub: None, start: jd_to_iso(t), end: jd_to_iso(t + len), start_jd: t, end_jd: t + len });
        if let Some(idx) = chaldean.iter().position(|p| *p == lord) {
            let sl = len / 7.0;
            for k in 0..7 {
                let sub = chaldean[(idx + k) % 7];
                let s = t + k as f64 * sl;
                out.push(Firdar { lord: lord.into(), sub: Some(sub.into()), start: jd_to_iso(s), end: jd_to_iso(s + sl), start_jd: s, end_jd: s + sl });
            }
        }
        t += len;
    }
    out
}

#[allow(dead_code)]
pub fn zodiac_of(settings: &ChartSettings) -> Zodiac {
    settings.zodiac()
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::time::BirthInput;

    fn natal() -> Chart {
        swe::init(concat!(env!("CARGO_MANIFEST_DIR"), "/resources/ephe"));
        let input = BirthInput {
            year: 1990, month: 6, day: 15, hour: 14, minute: 30, second: 0, time_precision: "exact".into(),
            lat: 25.05, lon: 121.53, tz: Some("Asia/Taipei".into()), offset_minutes: None, lmt: false, gregorian: false,
        };
        chart::compute(&input, &ChartSettings::default()).unwrap()
    }

    #[test]
    fn transit_scan_finds_saturn_return() {
        let n = natal();
        // 1990 年生，土星回歸約在 2019～2020
        let start = swe::julday(2018, 1, 1, 0.0);
        let end = swe::julday(2021, 12, 31, 0.0);
        let q = TransitQuery { start_jd: start, end_jd: end, movers: vec!["saturn".into()], aspects: vec!["conjunction".into()], orb: 1.0 };
        let ev = transits(&n, &q, &ChartSettings::default());
        let sr: Vec<_> = ev.iter().filter(|e| e.target == "saturn").collect();
        assert!(!sr.is_empty(), "找不到土星回歸");
        assert!(sr.iter().all(|e| !e.exact.is_empty()));
    }

    #[test]
    fn fast_mover_not_missed() {
        let n = natal();
        let start = swe::julday(2024, 1, 1, 0.0);
        let end = swe::julday(2024, 12, 31, 0.0);
        let q = TransitQuery { start_jd: start, end_jd: end, movers: vec!["mercury".into()], aspects: vec!["conjunction".into()], orb: 1.0 };
        let ev = transits(&n, &q, &ChartSettings::default());
        // 水星一年至少會合本命太陽一次
        assert!(ev.iter().any(|e| e.target == "sun" && !e.exact.is_empty()));
    }

    #[test]
    fn returns_and_progressions() {
        let n = natal();
        let after = swe::julday(2025, 6, 1, 0.0);
        let sr = solar_return(&n, after, n.lat, n.lon, &ChartSettings::default()).unwrap();
        assert!(separation(sr.lon("sun").unwrap(), n.lon("sun").unwrap()) < 0.001);
        let p = progressed_chart(&n, swe::julday(2020, 6, 15, 0.0), &ChartSettings::default()).unwrap();
        // 30 年後推運太陽約前進 29°
        let d = norm(p.lon("sun").unwrap() - n.lon("sun").unwrap());
        assert!((27.0..31.0).contains(&d), "arc {d}");
        let f = firdaria(&n);
        assert_eq!(f.iter().filter(|x| x.sub.is_none()).count(), 9);
        let pr = profections(&n, 0, 13);
        assert_eq!(pr[12].house, 1);
    }
}
