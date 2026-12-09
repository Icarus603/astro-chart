//! 占星基本常數：天體、星座、守護、尊貴、相位。

use serde::{Deserialize, Serialize};

pub const SIGNS: [&str; 12] = [
    "aries", "taurus", "gemini", "cancer", "leo", "virgo", "libra", "scorpio", "sagittarius", "capricorn",
    "aquarius", "pisces",
];

/// 天體鍵名與 Swiss Ephemeris 編號。南交點、福點等衍生點在 chart.rs 另行計算。
pub const BODY_IDS: &[(&str, i32)] = &[
    ("sun", 0),
    ("moon", 1),
    ("mercury", 2),
    ("venus", 3),
    ("mars", 4),
    ("jupiter", 5),
    ("saturn", 6),
    ("uranus", 7),
    ("neptune", 8),
    ("pluto", 9),
    ("chiron", 15),
    ("ceres", 17),
    ("pallas", 18),
    ("juno", 19),
    ("vesta", 20),
];
pub const MEAN_NODE: i32 = 10;
pub const TRUE_NODE: i32 = 11;
pub const MEAN_APOG: i32 = 12;
pub const OSCU_APOG: i32 = 13;

pub const PLANETS10: [&str; 10] =
    ["sun", "moon", "mercury", "venus", "mars", "jupiter", "saturn", "uranus", "neptune", "pluto"];
pub const TRADITIONAL7: [&str; 7] = ["sun", "moon", "mercury", "venus", "mars", "jupiter", "saturn"];

pub fn body_id(key: &str) -> Option<i32> {
    BODY_IDS.iter().find(|(k, _)| *k == key).map(|(_, id)| *id)
}

pub fn norm(x: f64) -> f64 {
    let r = x % 360.0;
    if r < 0.0 { r + 360.0 } else { r }
}

/// 帶正負號的角距 b - a，範圍 (-180, 180]。
pub fn signed_diff(a: f64, b: f64) -> f64 {
    let d = norm(b - a);
    if d > 180.0 { d - 360.0 } else { d }
}

pub fn separation(a: f64, b: f64) -> f64 {
    signed_diff(a, b).abs()
}

/// 兩點的較短弧中點。
pub fn midpoint(a: f64, b: f64) -> f64 {
    norm(a + signed_diff(a, b) / 2.0)
}

pub fn sign_of(lon: f64) -> usize {
    (norm(lon) / 30.0).floor() as usize % 12
}

pub fn element_of(sign: usize) -> &'static str {
    ["fire", "earth", "air", "water"][sign % 4]
}

pub fn modality_of(sign: usize) -> &'static str {
    ["cardinal", "fixed", "mutable"][sign % 3]
}

/// 星座守護星。modern=true 時天蠍、水瓶、雙魚用現代守護。
pub fn ruler(sign: usize, modern: bool) -> &'static str {
    match sign {
        0 => "mars",
        1 => "venus",
        2 => "mercury",
        3 => "moon",
        4 => "sun",
        5 => "mercury",
        6 => "venus",
        7 => if modern { "pluto" } else { "mars" },
        8 => "jupiter",
        9 => "saturn",
        10 => if modern { "uranus" } else { "saturn" },
        _ => if modern { "neptune" } else { "jupiter" },
    }
}

pub fn domiciles(planet: &str) -> Vec<usize> {
    (0..12).filter(|&s| ruler(s, false) == planet || ruler(s, true) == planet).collect()
}

pub fn exaltation(planet: &str) -> Option<usize> {
    Some(match planet {
        "sun" => 0,
        "moon" => 1,
        "mercury" => 5,
        "venus" => 11,
        "mars" => 9,
        "jupiter" => 3,
        "saturn" => 6,
        _ => return None,
    })
}

/// 多羅西斯三分性主星：(日間, 夜間, 參與)。
pub fn triplicity(sign: usize) -> [&'static str; 3] {
    match sign % 4 {
        0 => ["sun", "jupiter", "saturn"],
        1 => ["venus", "moon", "mars"],
        2 => ["saturn", "mercury", "jupiter"],
        _ => ["venus", "mars", "moon"],
    }
}

/// 埃及界。
const TERMS: [[(&str, f64); 5]; 12] = [
    [("jupiter", 6.), ("venus", 12.), ("mercury", 20.), ("mars", 25.), ("saturn", 30.)],
    [("venus", 8.), ("mercury", 14.), ("jupiter", 22.), ("saturn", 27.), ("mars", 30.)],
    [("mercury", 6.), ("jupiter", 12.), ("venus", 17.), ("mars", 24.), ("saturn", 30.)],
    [("mars", 7.), ("venus", 13.), ("mercury", 19.), ("jupiter", 26.), ("saturn", 30.)],
    [("jupiter", 6.), ("venus", 11.), ("saturn", 18.), ("mercury", 24.), ("mars", 30.)],
    [("mercury", 7.), ("venus", 17.), ("jupiter", 21.), ("mars", 28.), ("saturn", 30.)],
    [("saturn", 6.), ("mercury", 14.), ("jupiter", 21.), ("venus", 28.), ("mars", 30.)],
    [("mars", 7.), ("venus", 11.), ("mercury", 19.), ("jupiter", 24.), ("saturn", 30.)],
    [("jupiter", 12.), ("venus", 17.), ("mercury", 21.), ("saturn", 26.), ("mars", 30.)],
    [("mercury", 7.), ("jupiter", 14.), ("venus", 22.), ("saturn", 26.), ("mars", 30.)],
    [("mercury", 7.), ("venus", 13.), ("jupiter", 20.), ("mars", 25.), ("saturn", 30.)],
    [("venus", 12.), ("jupiter", 16.), ("mercury", 19.), ("mars", 28.), ("saturn", 30.)],
];

pub fn term_ruler(lon: f64) -> &'static str {
    let s = sign_of(lon);
    let d = norm(lon) - s as f64 * 30.0;
    TERMS[s].iter().find(|(_, end)| d < *end).map(|(p, _)| *p).unwrap_or("saturn")
}

const CHALDEAN_FROM_MARS: [&str; 7] = ["mars", "sun", "venus", "mercury", "moon", "saturn", "jupiter"];

pub fn face_ruler(lon: f64) -> &'static str {
    let decan = (norm(lon) / 10.0).floor() as usize;
    CHALDEAN_FROM_MARS[decan % 7]
}

#[derive(Serialize, Deserialize, Clone, Copy, Debug, PartialEq)]
#[serde(rename_all = "camelCase")]
pub enum AspectKind {
    Conjunction,
    Sextile,
    Square,
    Trine,
    Opposition,
    Semisextile,
    Semisquare,
    Sesquiquadrate,
    Quincunx,
    Quintile,
    Biquintile,
}

impl AspectKind {
    pub const ALL: [AspectKind; 11] = [
        AspectKind::Conjunction,
        AspectKind::Sextile,
        AspectKind::Square,
        AspectKind::Trine,
        AspectKind::Opposition,
        AspectKind::Semisextile,
        AspectKind::Semisquare,
        AspectKind::Sesquiquadrate,
        AspectKind::Quincunx,
        AspectKind::Quintile,
        AspectKind::Biquintile,
    ];
    pub const MAJOR: [AspectKind; 5] =
        [AspectKind::Conjunction, AspectKind::Sextile, AspectKind::Square, AspectKind::Trine, AspectKind::Opposition];

    pub fn angle(self) -> f64 {
        match self {
            AspectKind::Conjunction => 0.0,
            AspectKind::Sextile => 60.0,
            AspectKind::Square => 90.0,
            AspectKind::Trine => 120.0,
            AspectKind::Opposition => 180.0,
            AspectKind::Semisextile => 30.0,
            AspectKind::Semisquare => 45.0,
            AspectKind::Sesquiquadrate => 135.0,
            AspectKind::Quincunx => 150.0,
            AspectKind::Quintile => 72.0,
            AspectKind::Biquintile => 144.0,
        }
    }
    pub fn key(self) -> &'static str {
        match self {
            AspectKind::Conjunction => "conjunction",
            AspectKind::Sextile => "sextile",
            AspectKind::Square => "square",
            AspectKind::Trine => "trine",
            AspectKind::Opposition => "opposition",
            AspectKind::Semisextile => "semisextile",
            AspectKind::Semisquare => "semisquare",
            AspectKind::Sesquiquadrate => "sesquiquadrate",
            AspectKind::Quincunx => "quincunx",
            AspectKind::Quintile => "quintile",
            AspectKind::Biquintile => "biquintile",
        }
    }
    pub fn from_key(k: &str) -> Option<AspectKind> {
        AspectKind::ALL.iter().copied().find(|a| a.key() == k)
    }
    pub fn default_orb(self) -> f64 {
        match self {
            AspectKind::Conjunction | AspectKind::Opposition => 8.0,
            AspectKind::Square | AspectKind::Trine => 7.0,
            AspectKind::Sextile => 5.0,
            AspectKind::Quincunx => 3.0,
            AspectKind::Semisextile | AspectKind::Semisquare | AspectKind::Sesquiquadrate => 2.0,
            AspectKind::Quintile | AspectKind::Biquintile => 1.5,
        }
    }
}

/// 容許度倍數：發光體較寬，小天體較窄。
pub fn orb_factor(key: &str) -> f64 {
    match key {
        "sun" | "moon" => 1.25,
        "mercury" | "venus" | "mars" | "jupiter" | "saturn" | "asc" | "mc" => 1.0,
        "uranus" | "neptune" | "pluto" => 0.9,
        "chiron" | "node" | "snode" | "dsc" | "ic" => 0.7,
        "lilith" | "ceres" | "pallas" | "juno" | "vesta" => 0.5,
        _ => 0.4,
    }
}

/// 停滯判定的速度閾值（度/日）。
pub fn station_threshold(key: &str) -> f64 {
    match key {
        "mercury" => 0.1,
        "venus" => 0.07,
        "mars" => 0.04,
        "jupiter" => 0.01,
        "saturn" => 0.006,
        "uranus" | "chiron" => 0.003,
        "neptune" | "pluto" => 0.0015,
        _ => 0.0,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn angles() {
        assert!((signed_diff(350.0, 10.0) - 20.0).abs() < 1e-9);
        assert!((signed_diff(10.0, 350.0) + 20.0).abs() < 1e-9);
        assert!((midpoint(350.0, 10.0) - 0.0).abs() < 1e-9 || (midpoint(350.0, 10.0) - 360.0).abs() < 1e-9);
        assert_eq!(sign_of(359.9), 11);
        assert_eq!(term_ruler(5.0), "jupiter");
        assert_eq!(face_ruler(25.0), "venus");
        assert_eq!(face_ruler(35.0), "mercury");
        assert_eq!(ruler(10, true), "uranus");
        assert_eq!(domiciles("mercury"), vec![2, 5]);
    }
}
