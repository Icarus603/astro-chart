use astro_chart_lib::{chart, swe, synastry, time::BirthInput, tools};

fn init() {
    swe::init(concat!(env!("CARGO_MANIFEST_DIR"), "/resources/ephe"));
}

fn birth(y: i32, m: u32, d: u32, h: u32, mi: u32) -> BirthInput {
    BirthInput {
        year: y, month: m, day: d, hour: h, minute: mi, second: 0, time_precision: "exact".into(),
        lat: 25.0531, lon: 121.5264, tz: Some("Asia/Taipei".into()), offset_minutes: None, lmt: false, gregorian: false,
    }
}

#[test]
fn synastry_and_composite() {
    init();
    let s = chart::ChartSettings::default();
    let a = chart::compute(&birth(1992, 8, 21, 9, 40), &s).unwrap();
    let b = chart::compute(&birth(1990, 3, 3, 22, 15), &s).unwrap();
    let syn = synastry::synastry(&a, &b, &s);
    assert!(!syn.aspects.is_empty());
    assert!(syn.overlays.iter().all(|o| (1..=12).contains(&o.house)));
    let c = synastry::composite(&a, &b, &s).unwrap();
    assert_eq!(c.houses.len(), 12);
    let d = synastry::davison(&a, &b, &s).unwrap();
    assert!(d.jd_ut > b.jd_ut && d.jd_ut < a.jd_ut);
}

#[test]
fn election_respects_required_void() {
    init();
    let s = chart::ChartSettings::default();
    let start = swe::julday(2024, 4, 1, 0.0);
    let q = tools::ElectionQuery {
        start_jd: start, end_jd: start + 7.0, lat: 25.05, lon: 121.53, step_minutes: 60.0,
        conditions: vec![("moonNotVoid".into(), true), ("mercuryDirect".into(), false)], asc_signs: vec![],
    };
    let w = tools::elect(&q, &s).unwrap();
    assert!(!w.is_empty());
    assert!(w.iter().all(|x| x.met.contains(&"moonNotVoid".to_string())));
}

#[test]
fn rectify_ranks_candidates() {
    init();
    let s = chart::ChartSettings::default();
    let q = tools::RectifyQuery {
        birth: birth(1992, 8, 21, 9, 40), from_minute: 8 * 60, to_minute: 11 * 60, step_minutes: 15,
        events: vec![tools::LifeEventInput { date: "2015-06-01".into(), label: "結婚".into() }],
    };
    let r = tools::rectify(&q, &s).unwrap();
    assert_eq!(r.len(), 13);
    assert!(r.windows(2).all(|w| w[0].score >= w[1].score));
}

/// 產生前端測試用的星盤樣本
#[test]
fn dump_fixture() {
    init();
    let s = chart::ChartSettings::default();
    let c = chart::compute(&birth(1992, 8, 21, 9, 40), &s).unwrap();
    let mut u = birth(1985, 11, 2, 0, 0);
    u.time_precision = "unknown".into();
    let cu = chart::compute(&u, &s).unwrap();
    let dir = concat!(env!("CARGO_MANIFEST_DIR"), "/../tests/fixtures");
    std::fs::create_dir_all(dir).unwrap();
    std::fs::write(format!("{dir}/chart.json"), serde_json::to_string(&c).unwrap()).unwrap();
    std::fs::write(format!("{dir}/chart-unknown-time.json"), serde_json::to_string(&cu).unwrap()).unwrap();
}

#[test]
fn ancient_date_before_ephemeris_range() {
    // 星曆檔只涵蓋 1800–2400；更早的日期退回內建的 Moshier 星曆，仍須能起盤（例：宋徽宗，1082-11-02，開封，地方平時）
    init();
    let s = chart::ChartSettings::default();
    let mut b = birth(1082, 11, 2, 12, 0);
    b.time_precision = "unknown".into();
    b.lat = 34.797;
    b.lon = 114.307;
    b.tz = None;
    b.lmt = true;
    let c = chart::compute(&b, &s).unwrap();
    assert!(c.bodies.iter().any(|x| x.key == "sun"));
    // 11 月初太陽應在天蠍座（黃經 210–240）；公曆 11 月 2 日對應的回歸黃經約 220°
    let sun = c.bodies.iter().find(|x| x.key == "sun").unwrap();
    assert!(sun.lon > 210.0 && sun.lon < 240.0, "sun lon {}", sun.lon);
}

#[test]
fn julian_dates_before_1582_are_converted() {
    // 宋徽宗：儒略曆 1082-11-02（元豐五年十月初十），對應格里曆 1082-11-08
    assert_eq!(astro_chart_lib::time::calendar_date(1082, 11, 2), (1082, 11, 8));
    assert_eq!(astro_chart_lib::time::calendar_date(1582, 10, 4), (1582, 10, 14));
    assert_eq!(astro_chart_lib::time::calendar_date(1582, 10, 15), (1582, 10, 15));
    assert_eq!(astro_chart_lib::time::calendar_date(1925, 1, 14), (1925, 1, 14));
    init();
    let s = chart::ChartSettings::default();
    let mut b = birth(1082, 11, 2, 12, 0);
    b.time_precision = "unknown".into();
    b.lat = 34.797;
    b.lon = 114.307;
    b.tz = None;
    b.lmt = true;
    let c = chart::compute(&b, &s).unwrap();
    let sun = c.bodies.iter().find(|x| x.key == "sun").unwrap().lon;
    // 格里曆 11 月 8 日的太陽應比 11 月 2 日大約多走 6°
    assert!(sun > 225.0 && sun < 232.0, "sun lon {sun}");
}
