//! 進階工具：擇時搜尋、出生時間校正輔助。

use serde::{Deserialize, Serialize};

use crate::astro::*;
use crate::chart::{self, ChartSettings};
use crate::events;
use crate::predict;
use crate::swe;
use crate::time::{self, jd_to_iso, BirthInput};

#[derive(Deserialize, Clone, Debug)]
#[serde(rename_all = "camelCase")]
pub struct ElectionQuery {
    pub start_jd: f64,
    pub end_jd: f64,
    pub lat: f64,
    pub lon: f64,
    pub step_minutes: f64,
    /// 條件鍵 → 是否必須
    pub conditions: Vec<(String, bool)>,
    #[serde(default)]
    pub asc_signs: Vec<usize>,
}

#[derive(Serialize, Clone, Debug)]
#[serde(rename_all = "camelCase")]
pub struct ElectionWindow {
    pub start: String,
    pub end: String,
    pub start_jd: f64,
    pub end_jd: f64,
    pub score: usize,
    pub total: usize,
    pub met: Vec<String>,
    pub asc_sign: usize,
    pub moon_sign: usize,
}

pub fn elect(q: &ElectionQuery, settings: &ChartSettings) -> Result<Vec<ElectionWindow>, String> {
    let span = q.end_jd - q.start_jd;
    if span <= 0.0 || span > 92.0 {
        return Err("搜尋範圍需介於 1 到 92 天".into());
    }
    let z = settings.zodiac();
    let step = q.step_minutes.max(5.0) / 1440.0;
    let voids = events::void_periods(q.start_jd, q.end_jd, z);
    let ids: Vec<(&str, i32)> = ["sun", "moon", "mercury", "venus", "mars", "jupiter", "saturn"].iter().map(|k| (*k, body_id(k).unwrap())).collect();
    let mut slots: Vec<(f64, Vec<String>, usize, usize, bool)> = vec![];
    let mut t = q.start_jd;
    while t <= q.end_jd {
        let mut pos = std::collections::HashMap::new();
        for (k, id) in &ids {
            pos.insert(*k, swe::calc(t, *id, z)?);
        }
        let h = swe::houses(t, q.lat, q.lon, settings.hsys(), z)?;
        let angles = [h.asc, h.mc, norm(h.asc + 180.0), norm(h.mc + 180.0)];
        let moon = pos["moon"];
        let sun = pos["sun"];
        let mut met = vec![];
        let mut fail_required = false;
        for (cond, required) in &q.conditions {
            let ok = match cond.as_str() {
                "moonNotVoid" => !voids.iter().any(|(s, e)| *s <= t && t <= *e),
                "moonWaxing" => norm(moon.lon - sun.lon) < 180.0,
                "moonNotDebilitated" => !matches!(sign_of(moon.lon), 7 | 9),
                "moonNotCombust" => separation(moon.lon, sun.lon) > 12.0,
                "mercuryDirect" => pos["mercury"].speed > 0.0,
                "venusDirect" => pos["venus"].speed > 0.0,
                "marsDirect" => pos["mars"].speed > 0.0,
                "noMaleficOnAngles" => !["mars", "saturn"].iter().any(|k| angles.iter().any(|a| separation(pos[k].lon, *a) < 5.0)),
                "beneficAngular" => ["venus", "jupiter"].iter().any(|k| {
                    let hs = chart::house_of(pos[k].lon, &h.cusps);
                    matches!(hs, 1 | 4 | 7 | 10) || angles.iter().any(|a| separation(pos[k].lon, *a) < 8.0)
                }),
                "moonApplyingBenefic" => ["venus", "jupiter"].iter().any(|k| {
                    let p = pos[k];
                    let asp = [(AspectKind::Conjunction, 8.0), (AspectKind::Sextile, 6.0), (AspectKind::Trine, 8.0)];
                    chart::aspect_between("moon", moon.lon, moon.speed, k, p.lon, p.speed, &asp).is_some_and(|a| a.applying)
                }),
                "ascSign" => q.asc_signs.is_empty() || q.asc_signs.contains(&sign_of(h.asc)),
                _ => true,
            };
            if ok {
                met.push(cond.clone());
            } else if *required {
                fail_required = true;
            }
        }
        slots.push((t, met, sign_of(h.asc), sign_of(moon.lon), fail_required));
        t += step;
    }
    // 合併相鄰且條件相同的時段
    let total = q.conditions.len();
    let mut windows: Vec<ElectionWindow> = vec![];
    for (t, met, asc, moon, fail) in slots {
        if fail {
            continue;
        }
        if let Some(w) = windows.last_mut() {
            if w.met == met && w.asc_sign == asc && (t - w.end_jd).abs() <= step * 0.01 {
                w.end_jd = t + step;
                w.end = jd_to_iso(t + step);
                continue;
            }
        }
        windows.push(ElectionWindow { start: jd_to_iso(t), end: jd_to_iso(t + step), start_jd: t, end_jd: t + step, score: met.len(), total, met, asc_sign: asc, moon_sign: moon });
    }
    windows.sort_by(|a, b| b.score.cmp(&a.score).then(a.start_jd.partial_cmp(&b.start_jd).unwrap()));
    windows.truncate(60);
    Ok(windows)
}

#[derive(Deserialize, Clone, Debug)]
#[serde(rename_all = "camelCase")]
pub struct LifeEventInput {
    pub date: String,
    pub label: String,
}

#[derive(Deserialize, Clone, Debug)]
#[serde(rename_all = "camelCase")]
pub struct RectifyQuery {
    pub birth: BirthInput,
    /// 候選時間範圍（當地時間，分鐘數，自 00:00 起算）
    pub from_minute: u32,
    pub to_minute: u32,
    pub step_minutes: u32,
    pub events: Vec<LifeEventInput>,
}

#[derive(Serialize, Clone, Debug)]
#[serde(rename_all = "camelCase")]
pub struct RectifyCandidate {
    pub minute: u32,
    pub time: String,
    pub asc: f64,
    pub mc: f64,
    pub score: f64,
    pub hits: Vec<String>,
}

pub fn rectify(q: &RectifyQuery, settings: &ChartSettings) -> Result<Vec<RectifyCandidate>, String> {
    if q.step_minutes == 0 || q.to_minute < q.from_minute || q.events.is_empty() {
        return Err("請設定時間範圍、間隔，並至少輸入一件人生大事".into());
    }
    let z = settings.zodiac();
    let event_jds: Vec<(f64, String)> = q
        .events
        .iter()
        .map(|e| {
            let iso = if e.date.len() == 10 { format!("{}T12:00:00Z", e.date) } else { e.date.clone() };
            time::iso_to_jd(&iso).map(|jd| (jd, e.label.clone()))
        })
        .collect::<Result<_, _>>()?;
    let mut out = vec![];
    let mut m = q.from_minute;
    while m <= q.to_minute {
        let mut b = q.birth.clone();
        b.hour = m / 60;
        b.minute = m % 60;
        b.second = 0;
        b.time_precision = "exact".into();
        let natal = chart::compute(&b, settings)?;
        let asc = natal.lon("asc").unwrap_or(0.0);
        let mc = natal.lon("mc").unwrap_or(0.0);
        let mut score = 0.0;
        let mut hits = vec![];
        let hard = [(0.0, "conjunction", 2.0), (90.0, "square", 1.5), (180.0, "opposition", 1.5)];
        for (jd, label) in &event_jds {
            for slow in ["jupiter", "saturn", "uranus", "neptune", "pluto"] {
                let p = swe::calc(*jd, body_id(slow).unwrap(), z)?.lon;
                for (ak, an) in [("asc", asc), ("mc", mc)] {
                    for (ang, name, w) in hard {
                        if (separation(p, an) - ang).abs() < 1.5 {
                            score += w;
                            hits.push(format!("{label}｜行運 {slow} {name} {ak}"));
                        }
                    }
                }
            }
            let jd_p = predict::progressed_jd(natal.jd_ut, *jd);
            let arc = norm(swe::calc(jd_p, 0, z)?.lon - natal.lon("sun").unwrap_or(0.0));
            for (ak, an) in [("asc", asc), ("mc", mc)] {
                for pk in PLANETS10 {
                    let pl = natal.lon(pk).unwrap_or(0.0);
                    for (ang, name, w) in hard {
                        if (separation(norm(an + arc), pl) - ang).abs() < 1.0 {
                            score += w;
                            hits.push(format!("{label}｜太陽弧 {ak} {name} 本命 {pk}"));
                        }
                        if (separation(norm(pl + arc), an) - ang).abs() < 1.0 {
                            score += w;
                            hits.push(format!("{label}｜太陽弧 {pk} {name} 本命 {ak}"));
                        }
                    }
                }
                let pm = swe::calc(jd_p, 1, z)?.lon;
                if separation(pm, an) < 1.0 {
                    score += 1.0;
                    hits.push(format!("{label}｜推運月亮 conjunction {ak}"));
                }
            }
        }
        out.push(RectifyCandidate { minute: m, time: format!("{:02}:{:02}", m / 60, m % 60), asc, mc, score, hits });
        m += q.step_minutes;
    }
    out.sort_by(|a, b| b.score.partial_cmp(&a.score).unwrap().then(a.minute.cmp(&b.minute)));
    Ok(out)
}
