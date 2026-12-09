//! 天象日曆：換座、逆行與順行、月相、日月食、月亮空亡。

use serde::Serialize;

use crate::astro::*;
use crate::swe::{self, Zodiac};
use crate::time::jd_to_iso;

#[derive(Serialize, Clone, Debug)]
#[serde(rename_all = "camelCase")]
pub struct SkyEvent {
    /// ingress | station | lunation | eclipse | voidStart | voidEnd
    pub kind: String,
    pub body: String,
    pub value: String,
    pub date: String,
    pub jd: f64,
    pub lon: Option<f64>,
}

fn lon_of(jd: f64, id: i32, z: Zodiac) -> f64 {
    swe::calc(jd, id, z).map(|p| p.lon).unwrap_or(0.0)
}

fn bisect<F: Fn(f64) -> bool>(mut lo: f64, mut hi: f64, f: F) -> f64 {
    // f(lo) == false, f(hi) == true
    for _ in 0..40 {
        let mid = (lo + hi) / 2.0;
        if f(mid) { hi = mid } else { lo = mid }
    }
    (lo + hi) / 2.0
}

pub fn ingresses_and_stations(start: f64, end: f64, z: Zodiac) -> Vec<SkyEvent> {
    let mut out = vec![];
    let movers = ["sun", "moon", "mercury", "venus", "mars", "jupiter", "saturn", "uranus", "neptune", "pluto", "chiron"];
    for key in movers {
        let id = body_id(key).unwrap();
        let step = if key == "moon" { 0.25 } else { 1.0 };
        let n = ((end - start) / step).ceil() as usize;
        let mut prev = swe::calc(start, id, z).ok();
        for i in 1..=n {
            let t = start + i as f64 * step;
            let Ok(cur) = swe::calc(t, id, z) else { continue };
            if let Some(p) = prev {
                if sign_of(p.lon) != sign_of(cur.lon) {
                    let s0 = sign_of(p.lon);
                    let jd = bisect(t - step, t, |x| sign_of(lon_of(x, id, z)) != s0);
                    out.push(SkyEvent { kind: "ingress".into(), body: key.into(), value: SIGNS[sign_of(cur.lon)].into(), date: jd_to_iso(jd), jd, lon: Some(lon_of(jd, id, z)) });
                }
                if key != "sun" && key != "moon" && p.speed.signum() != cur.speed.signum() {
                    let s0 = p.speed.signum();
                    let jd = bisect(t - step, t, |x| swe::calc(x, id, z).map(|q| q.speed.signum() != s0).unwrap_or(true));
                    let v = if cur.speed < 0.0 { "retrograde" } else { "direct" };
                    out.push(SkyEvent { kind: "station".into(), body: key.into(), value: v.into(), date: jd_to_iso(jd), jd, lon: Some(lon_of(jd, id, z)) });
                }
            }
            prev = Some(cur);
        }
    }
    out
}

pub fn lunations(start: f64, end: f64, z: Zodiac) -> Vec<SkyEvent> {
    let elong = |t: f64| norm(lon_of(t, 1, z) - lon_of(t, 0, z));
    let names = ["newMoon", "firstQuarter", "fullMoon", "lastQuarter"];
    let mut out = vec![];
    let step = 0.5;
    let n = ((end - start) / step).ceil() as usize;
    let mut prev = (elong(start) / 90.0).floor() as i32;
    for i in 1..=n {
        let t = start + i as f64 * step;
        let q = (elong(t) / 90.0).floor() as i32;
        if q != prev {
            let p0 = prev;
            let jd = bisect(t - step, t, |x| (elong(x) / 90.0).floor() as i32 != p0);
            out.push(SkyEvent { kind: "lunation".into(), body: "moon".into(), value: names[q.rem_euclid(4) as usize].into(), date: jd_to_iso(jd), jd, lon: Some(lon_of(jd, 1, z)) });
        }
        prev = q;
    }
    out
}

fn eclipse_type(flags: i32, solar: bool) -> &'static str {
    if flags & swe::SE_ECL_TOTAL != 0 {
        "total"
    } else if solar && flags & swe::SE_ECL_ANNULAR_TOTAL != 0 {
        "hybrid"
    } else if solar && flags & swe::SE_ECL_ANNULAR != 0 {
        "annular"
    } else if flags & swe::SE_ECL_PARTIAL != 0 {
        "partial"
    } else if !solar && flags & swe::SE_ECL_PENUMBRAL != 0 {
        "penumbral"
    } else {
        "partial"
    }
}

pub fn eclipses(start: f64, end: f64, z: Zodiac) -> Vec<SkyEvent> {
    let mut out = vec![];
    let mut t = start;
    while let Ok((jd, f)) = swe::next_solar_eclipse(t, false) {
        if jd > end {
            break;
        }
        out.push(SkyEvent { kind: "eclipse".into(), body: "sun".into(), value: eclipse_type(f, true).into(), date: jd_to_iso(jd), jd, lon: Some(lon_of(jd, 0, z)) });
        t = jd + 1.0;
    }
    let mut t = start;
    while let Ok((jd, f)) = swe::next_lunar_eclipse(t, false) {
        if jd > end {
            break;
        }
        out.push(SkyEvent { kind: "eclipse".into(), body: "moon".into(), value: eclipse_type(f, false).into(), date: jd_to_iso(jd), jd, lon: Some(lon_of(jd, 1, z)) });
        t = jd + 1.0;
    }
    out
}

/// 月亮空亡：月亮在當前星座內與十大行星的最後一個主要相位，到離開星座為止。
pub fn void_periods(start: f64, end: f64, z: Zodiac) -> Vec<(f64, f64)> {
    let mut out = vec![];
    let ids: Vec<i32> = ["sun", "mercury", "venus", "mars", "jupiter", "saturn", "uranus", "neptune", "pluto"].iter().map(|k| body_id(k).unwrap()).collect();
    // 從 start 前三天開始，才能抓到跨進區間的空亡
    let mut t = start - 3.0;
    while t < end {
        let s0 = sign_of(lon_of(t, 1, z));
        // 找下一次換座
        let mut t2 = t;
        while sign_of(lon_of(t2, 1, z)) == s0 {
            t2 += 0.25;
        }
        let ingress = bisect(t2 - 0.25, t2, |x| sign_of(lon_of(x, 1, z)) != s0);
        // 換座前，往回找最後一次精準相位
        let sign_start = {
            let mut t0 = t;
            while sign_of(lon_of(t0, 1, z)) == s0 && t0 > t - 3.0 {
                t0 -= 0.25;
            }
            bisect(t0, t0 + 0.25, |x| sign_of(lon_of(x, 1, z)) == s0)
        };
        let step = 1.0 / 24.0;
        let mut last_aspect = sign_start;
        let mut tt = sign_start;
        let g = |x: f64, id: i32, a: f64| -> [f64; 2] {
            let m = lon_of(x, 1, z);
            let p = lon_of(x, id, z);
            [signed_diff(norm(p + a), m), signed_diff(norm(p - a), m)]
        };
        while tt < ingress {
            let nt = (tt + step).min(ingress);
            for &id in &ids {
                for a in [0.0, 60.0, 90.0, 120.0, 180.0] {
                    let (g0, g1) = (g(tt, id, a), g(nt, id, a));
                    for k in 0..2 {
                        if g0[k].signum() != g1[k].signum() && g0[k].abs() < 20.0 {
                            let s = g0[k].signum();
                            let jd = bisect(tt, nt, |x| g(x, id, a)[k].signum() != s);
                            if jd > last_aspect {
                                last_aspect = jd;
                            }
                        }
                    }
                }
            }
            tt = nt;
        }
        if ingress >= start && last_aspect <= end && ingress - last_aspect > 1.0 / 1440.0 {
            out.push((last_aspect, ingress));
        }
        t = ingress + 0.01;
    }
    out
}

pub fn calendar(start: f64, end: f64, z: Zodiac, include_void: bool) -> Vec<SkyEvent> {
    let mut out = ingresses_and_stations(start, end, z);
    out.extend(lunations(start, end, z));
    out.extend(eclipses(start, end, z));
    if include_void {
        for (s, e) in void_periods(start, end, z) {
            out.push(SkyEvent { kind: "voidStart".into(), body: "moon".into(), value: String::new(), date: jd_to_iso(s), jd: s, lon: None });
            out.push(SkyEvent { kind: "voidEnd".into(), body: "moon".into(), value: String::new(), date: jd_to_iso(e), jd: e, lon: None });
        }
    }
    out.retain(|e| e.jd >= start && e.jd <= end);
    out.sort_by(|a, b| a.jd.partial_cmp(&b.jd).unwrap());
    out
}

/// 指定時刻月亮是否空亡；回傳空亡區間。
pub fn void_at(jd: f64, z: Zodiac) -> Option<(f64, f64)> {
    void_periods(jd - 0.1, jd + 0.1, z).into_iter().find(|(s, e)| *s <= jd && jd <= *e)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn calendar_2024() {
        swe::init(concat!(env!("CARGO_MANIFEST_DIR"), "/resources/ephe"));
        let s = swe::julday(2024, 4, 1, 0.0);
        let e = swe::julday(2024, 4, 30, 0.0);
        let ev = calendar(s, e, Zodiac::Tropical, true);
        // 2024-04-08 日全食
        assert!(ev.iter().any(|x| x.kind == "eclipse" && x.value == "total" && x.date.starts_with("2024-04-08")));
        // 2024-04-01 水星逆行（UT 22:14）
        assert!(ev.iter().any(|x| x.kind == "station" && x.body == "mercury" && x.value == "retrograde"));
        // 2024-04-19 太陽進入金牛
        assert!(ev.iter().any(|x| x.kind == "ingress" && x.body == "sun" && x.value == "taurus" && x.date.starts_with("2024-04-19")));
        assert!(ev.iter().any(|x| x.kind == "voidStart"));
        let nm = ev.iter().filter(|x| x.kind == "lunation" && x.value == "newMoon").count();
        assert_eq!(nm, 1);
    }
}
