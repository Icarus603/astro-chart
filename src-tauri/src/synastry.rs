//! 關係盤：比較盤相位、宮位疊入、組合中點盤、時空中點盤。

use serde::Serialize;

use crate::astro::*;
use crate::chart::{self, Aspect, Chart, ChartSettings, Frame};
use crate::swe;

#[derive(Serialize, Clone, Debug)]
#[serde(rename_all = "camelCase")]
pub struct Overlay {
    /// 誰的行星
    pub owner: String,
    pub body: String,
    /// 落入對方的第幾宮
    pub house: usize,
}

#[derive(Serialize, Clone, Debug)]
#[serde(rename_all = "camelCase")]
pub struct Synastry {
    pub aspects: Vec<Aspect>,
    pub overlays: Vec<Overlay>,
}

fn rel_keys(c: &Chart) -> Vec<&chart::Body> {
    c.bodies
        .iter()
        .filter(|b| PLANETS10.contains(&b.key.as_str()) || matches!(b.key.as_str(), "asc" | "mc" | "node" | "chiron"))
        .collect()
}

/// a 的點在前、b 的點在後；aspect.a / aspect.b 是各自的鍵名。
pub fn synastry(a: &Chart, b: &Chart, settings: &ChartSettings) -> Synastry {
    let enabled: Vec<(AspectKind, f64)> = settings
        .enabled_aspects()
        .into_iter()
        .filter(|(k, _)| AspectKind::MAJOR.contains(k) || *k == AspectKind::Quincunx)
        .map(|(k, o)| (k, o * 0.8))
        .collect();
    let mut aspects = vec![];
    for x in rel_keys(a) {
        for y in rel_keys(b) {
            if let Some(asp) = chart::aspect_between(&x.key, x.lon, 0.0, &y.key, y.lon, 0.0, &enabled) {
                aspects.push(asp);
            }
        }
    }
    aspects.sort_by(|p, q| q.exactness.partial_cmp(&p.exactness).unwrap());
    let mut overlays = vec![];
    if b.time_known {
        let cb = b.cusps();
        for x in rel_keys(a).into_iter().filter(|x| x.kind != "angle") {
            overlays.push(Overlay { owner: "a".into(), body: x.key.clone(), house: chart::house_of(x.lon, &cb) });
        }
    }
    if a.time_known {
        let ca = a.cusps();
        for y in rel_keys(b).into_iter().filter(|y| y.kind != "angle") {
            overlays.push(Overlay { owner: "b".into(), body: y.key.clone(), house: chart::house_of(y.lon, &ca) });
        }
    }
    Synastry { aspects, overlays }
}

/// 組合中點盤：每個點取兩盤的較短弧中點；宮位用中點 ARMC 加平均緯度推導。
pub fn composite(a: &Chart, b: &Chart, settings: &ChartSettings) -> Result<Chart, String> {
    let raw: Vec<chart::RawPoint> = a
        .bodies
        .iter()
        .filter(|x| x.kind != "angle" && !matches!(x.key.as_str(), "fortune" | "vertex"))
        .filter_map(|x| {
            b.body(&x.key).map(|y| chart::RawPoint {
                key: x.key.clone(),
                lon: midpoint(x.lon, y.lon),
                lat: 0.0,
                speed: (x.speed + y.speed) / 2.0,
                decl: 0.0,
            })
        })
        .collect();
    let jd = (a.jd_ut + b.jd_ut) / 2.0;
    let lat = (a.lat + b.lat) / 2.0;
    let frame = if a.time_known && b.time_known {
        let armc = midpoint(a.armc, b.armc);
        let eps = swe::obliquity(jd);
        let h = swe::houses_armc(armc, lat, eps, settings.hsys())?;
        Some(Frame { cusps: h.cusps, asc: h.asc, mc: h.mc, armc: h.armc, vertex: h.vertex })
    } else {
        None
    };
    Ok(chart::assemble(jd, raw, frame, lat, midpoint(a.lon, b.lon), settings, None))
}

/// 時空中點盤：時間與地點都取中點，起一張真實存在的盤。
pub fn davison(a: &Chart, b: &Chart, settings: &ChartSettings) -> Result<Chart, String> {
    let jd = (a.jd_ut + b.jd_ut) / 2.0;
    let lat = (a.lat + b.lat) / 2.0;
    let lon = {
        let m = midpoint(norm(a.lon), norm(b.lon));
        if m > 180.0 { m - 360.0 } else { m }
    };
    chart::compute_at(jd, lat, lon, a.time_known && b.time_known, settings, None)
}
