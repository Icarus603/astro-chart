//! 內建城市資料庫（GeoNames cities15000，CC BY 4.0）的離線搜尋。

use serde::Serialize;
use std::sync::OnceLock;

#[derive(Serialize, Clone, Debug)]
#[serde(rename_all = "camelCase")]
pub struct City {
    pub id: u32,
    pub name: String,
    pub ascii: String,
    pub zh: Vec<String>,
    pub country: String,
    pub region: String,
    pub lat: f64,
    pub lon: f64,
    pub population: u64,
    pub tz: String,
}

static CITIES: OnceLock<Vec<City>> = OnceLock::new();

pub fn load(path: &std::path::Path) {
    let text = std::fs::read_to_string(path).unwrap_or_default();
    let list = text
        .lines()
        .filter_map(|l| {
            let f: Vec<&str> = l.split('\t').collect();
            if f.len() < 10 {
                return None;
            }
            Some(City {
                id: f[0].parse().ok()?,
                name: f[1].into(),
                ascii: f[2].into(),
                zh: if f[3].is_empty() { vec![] } else { f[3].split('|').map(String::from).collect() },
                country: f[4].into(),
                region: f[5].into(),
                lat: f[6].parse().ok()?,
                lon: f[7].parse().ok()?,
                population: f[8].parse().unwrap_or(0),
                tz: f[9].into(),
            })
        })
        .collect();
    let _ = CITIES.set(list);
}

fn all() -> &'static [City] {
    CITIES.get().map(|v| v.as_slice()).unwrap_or(&[])
}

/// 常見簡繁對照，讓「台北／臺北」「广州／廣州」都搜得到。
fn fold(s: &str) -> String {
    const PAIRS: &[(char, char)] = &[
        ('臺', '台'), ('廣', '广'), ('東', '东'), ('門', '门'), ('陽', '阳'), ('興', '兴'), ('華', '华'), ('灣', '湾'),
        ('蘭', '兰'), ('爾', '尔'), ('倫', '伦'), ('約', '约'), ('紐', '纽'), ('長', '长'), ('連', '连'), ('寧', '宁'),
        ('濟', '济'), ('鄭', '郑'), ('漢', '汉'), ('慶', '庆'), ('義', '义'), ('雲', '云'), ('貴', '贵'), ('龍', '龙'),
        ('島', '岛'), ('莊', '庄'), ('蘇', '苏'), ('戶', '户'), ('黃', '黄'), ('瀋', '沈'), ('嶼', '屿'), ('灘', '滩'),
        ('樂', '乐'), ('會', '会'), ('壽', '寿'), ('雄', '雄'), ('羅', '罗'), ('馬', '马'), ('亞', '亚'), ('蒙', '蒙'),
        ('維', '维'), ('納', '纳'), ('達', '达'), ('爾', '尔'), ('閩', '闽'), ('滬', '沪'), ('鄉', '乡'), ('縣', '县'),
        ('區', '区'), ('鎮', '镇'), ('橋', '桥'), ('淺', '浅'), ('關', '关'), ('崗', '岗'), ('嶺', '岭'), ('灣', '湾'),
    ];
    s.to_lowercase()
        .chars()
        .map(|c| PAIRS.iter().find(|(t, _)| *t == c).map(|(_, s)| *s).unwrap_or(c))
        .collect()
}

pub fn search(query: &str, limit: usize) -> Vec<City> {
    let q = fold(query.trim());
    if q.is_empty() {
        return vec![];
    }
    let mut hits: Vec<(u8, &City)> = all()
        .iter()
        .filter_map(|c| {
            let names = std::iter::once(c.name.as_str()).chain(std::iter::once(c.ascii.as_str())).chain(c.zh.iter().map(|s| s.as_str()));
            let mut rank = None;
            for n in names {
                let f = fold(n);
                let r = if f == q {
                    0
                } else if f.starts_with(&q) {
                    1
                } else if f.contains(&q) {
                    2
                } else {
                    continue;
                };
                rank = Some(rank.map_or(r, |x: u8| x.min(r)));
            }
            rank.map(|r| (r, c))
        })
        .collect();
    hits.sort_by(|a, b| a.0.cmp(&b.0).then(b.1.population.cmp(&a.1.population)));
    hits.into_iter().take(limit).map(|(_, c)| c.clone()).collect()
}

/// 依座標找最近的城市（用來替手動座標推估時區）。
pub fn nearest(lat: f64, lon: f64) -> Option<City> {
    let cl = lat.to_radians().cos();
    all()
        .iter()
        .min_by(|a, b| {
            let da = (a.lat - lat).powi(2) + ((a.lon - lon) * cl).powi(2);
            let db = (b.lat - lat).powi(2) + ((b.lon - lon) * cl).powi(2);
            da.partial_cmp(&db).unwrap()
        })
        .cloned()
}

pub fn timezones() -> Vec<&'static str> {
    chrono_tz::TZ_VARIANTS.iter().map(|t| t.name()).collect()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn search_cn() {
        load(std::path::Path::new(concat!(env!("CARGO_MANIFEST_DIR"), "/resources/cities.tsv")));
        let r = search("臺北", 5);
        assert_eq!(r[0].tz, "Asia/Taipei");
        let r = search("广州", 5);
        assert!(r.iter().any(|c| c.ascii == "Guangzhou"));
        let r = search("london", 3);
        assert_eq!(r[0].country, "GB");
        let n = nearest(22.3, 114.17).unwrap();
        assert_eq!(n.tz, "Asia/Hong_Kong");
    }
}
