//! 當地時間 → 世界時。處理 IANA 歷史時區、夏令時、地方平時與手動時差。

use chrono::{Datelike, LocalResult, NaiveDate, NaiveDateTime, Offset, TimeZone, Timelike, Utc};
use chrono_tz::{OffsetComponents, Tz};
use serde::{Deserialize, Serialize};

use crate::swe;

#[derive(Serialize, Deserialize, Clone, Debug)]
#[serde(rename_all = "camelCase")]
pub struct BirthInput {
    pub year: i32,
    pub month: u32,
    pub day: u32,
    pub hour: u32,
    pub minute: u32,
    #[serde(default)]
    pub second: u32,
    /// exact | approx | unknown
    #[serde(default = "default_precision")]
    pub time_precision: String,
    pub lat: f64,
    pub lon: f64,
    #[serde(default)]
    pub tz: Option<String>,
    /// 手動 UTC 時差（分鐘），優先於 tz
    #[serde(default)]
    pub offset_minutes: Option<i32>,
    /// 使用地方平時（依經度）
    #[serde(default)]
    pub lmt: bool,
    /// 1582-10-15 以前的日期：true 表示輸入的是推算格里曆；預設 false，依儒略曆解讀
    #[serde(default)]
    pub gregorian: bool,
}

fn default_precision() -> String {
    "exact".into()
}

impl BirthInput {
    pub fn time_known(&self) -> bool {
        self.time_precision != "unknown"
    }
}

#[derive(Serialize, Clone, Debug)]
#[serde(rename_all = "camelCase")]
pub struct TimeResolution {
    pub jd_ut: f64,
    pub utc: String,
    pub offset_minutes: f64,
    pub dst: bool,
    pub source: String,
    pub warnings: Vec<String>,
}

/// 1582-10-15 以前的日期按儒略曆解讀（歷史文獻與占星軟體的通行寫法），換算成其餘計算使用的格里曆。
/// 例：宋徽宗生於儒略曆 1082-11-02，對應格里曆 1082-11-08。
pub fn calendar_date(year: i32, month: u32, day: u32) -> (i32, u32, u32) {
    calendar_date_in(year, month, day, false)
}

pub fn calendar_date_in(year: i32, month: u32, day: u32, gregorian: bool) -> (i32, u32, u32) {
    if gregorian || (year, month, day) >= (1582, 10, 15) {
        return (year, month, day);
    }
    let (y, m) = if month <= 2 { (year - 1, month as i32 + 12) } else { (year, month as i32) };
    let jdn = (365.25 * (y as f64 + 4716.0)).floor() + (30.6001 * (m as f64 + 1.0)).floor() + day as f64 - 1524.0;
    let (gy, gm, gd, _) = swe::revjul(jdn);
    (gy, gm, gd)
}

pub fn resolve(input: &BirthInput) -> Result<TimeResolution, String> {
    let (cy, cm, cd) = calendar_date_in(input.year, input.month, input.day, input.gregorian);
    let (h, mi, se) = if input.time_known() { (input.hour, input.minute, input.second) } else { (12, 0, 0) };
    let date = NaiveDate::from_ymd_opt(cy, cm, cd).ok_or("日期無效")?;
    let local = date.and_hms_opt(h, mi, se).ok_or("時間無效")?;
    let mut warnings = vec![];
    if !input.time_known() {
        warnings.push("出生時間未知：以當地正午計算，上升、宮位與月亮度數僅供參考".into());
    }

    if (cy, cm, cd) != (input.year, input.month, input.day) {
        warnings.push(format!("依儒略曆解讀：儒略曆 {}-{:02}-{:02} = 格里曆 {}-{:02}-{:02}。若資料來源給的已經是格里曆，請把「曆法」改成格里曆。", input.year, input.month, input.day, cy, cm, cd));
    }
    if input.year < 1800 {
        warnings.push("1800 年以前沒有內附的精密星曆，改用內建的低精度星曆（行星約 1 角秒、月亮約 3 角秒），星座與相位仍然可用。".into());
    }
    let (offset_min, dst, source) = if let Some(off) = input.offset_minutes {
        (off as f64, false, "manual".to_string())
    } else if input.lmt {
        (input.lon * 4.0, false, "lmt".to_string())
    } else {
        let tzname = input.tz.as_deref().ok_or("缺少時區")?;
        let tz: Tz = tzname.parse().map_err(|_| format!("無法辨識時區：{tzname}"))?;
        let dt = match tz.from_local_datetime(&local) {
            LocalResult::Single(d) => d,
            LocalResult::Ambiguous(a, _) => {
                warnings.push("這個時刻因夏令時結束出現兩次，採用較早的一次（夏令時）".into());
                a
            }
            LocalResult::None => {
                warnings.push("這個時刻因夏令時開始而不存在，已往後順延一小時".into());
                let shifted = local + chrono::Duration::hours(1);
                tz.from_local_datetime(&shifted).earliest().ok_or("時區換算失敗")?
            }
        };
        let off = dt.offset();
        let dst = off.dst_offset().num_seconds() != 0;
        let total = off.fix().local_minus_utc() as f64 / 60.0;
        if input.year < 1970 {
            warnings.push("1970 年以前的時區紀錄在部分地區不完整，若知道當時實際時制請手動覆蓋".into());
        }
        (total, dst, tzname.to_string())
    };

    let utc: NaiveDateTime = local - chrono::Duration::milliseconds((offset_min * 60_000.0).round() as i64);
    let hour = utc.hour() as f64 + utc.minute() as f64 / 60.0 + utc.second() as f64 / 3600.0;
    let jd = swe::julday(utc.year(), utc.month(), utc.day(), hour);
    Ok(TimeResolution {
        jd_ut: jd,
        utc: utc.format("%Y-%m-%d %H:%M:%S").to_string(),
        offset_minutes: offset_min,
        dst,
        source,
        warnings,
    })
}

pub fn now_jd() -> f64 {
    let n = Utc::now();
    swe::julday(n.year(), n.month(), n.day(), n.hour() as f64 + n.minute() as f64 / 60.0 + n.second() as f64 / 3600.0)
}

/// 儒略日 → ISO 字串（UTC）。
pub fn jd_to_iso(jd: f64) -> String {
    let (y, m, d, h) = swe::revjul(jd);
    let total = (h * 3600.0).round() as i64;
    let base = NaiveDate::from_ymd_opt(y, m, d).and_then(|d| d.and_hms_opt(0, 0, 0));
    match base {
        Some(b) => (b + chrono::Duration::seconds(total)).format("%Y-%m-%dT%H:%M:%SZ").to_string(),
        None => String::new(),
    }
}

pub fn iso_to_jd(iso: &str) -> Result<f64, String> {
    let dt = chrono::DateTime::parse_from_rfc3339(iso).map_err(|e| format!("時間格式錯誤：{e}"))?.with_timezone(&Utc);
    Ok(swe::julday(dt.year(), dt.month(), dt.day(), dt.hour() as f64 + dt.minute() as f64 / 60.0 + dt.second() as f64 / 3600.0))
}

#[cfg(test)]
mod tests {
    use super::*;

    fn input(y: i32, m: u32, d: u32, h: u32, tz: &str) -> BirthInput {
        BirthInput {
            year: y, month: m, day: d, hour: h, minute: 0, second: 0, time_precision: "exact".into(),
            lat: 0.0, lon: 0.0, tz: Some(tz.into()), offset_minutes: None, lmt: false, gregorian: false,
        }
    }

    #[test]
    fn taipei_and_dst() {
        let r = resolve(&input(2000, 1, 1, 8, "Asia/Taipei")).unwrap();
        assert_eq!(r.utc, "2000-01-01 00:00:00");
        assert!((r.jd_ut - 2451544.5).abs() < 1e-6);
        // 1988 年中國實施夏令時
        let r = resolve(&input(1988, 7, 1, 12, "Asia/Shanghai")).unwrap();
        assert!(r.dst);
        assert_eq!(r.offset_minutes, 540.0);
        // 紐約夏令時開始的不存在時刻
        let r = resolve(&input(2021, 3, 14, 2, "America/New_York")).unwrap();
        assert!(!r.warnings.is_empty());
    }

    #[test]
    fn iso_roundtrip() {
        let jd = iso_to_jd("2024-06-01T12:30:00Z").unwrap();
        assert_eq!(jd_to_iso(jd), "2024-06-01T12:30:00Z");
    }
}
