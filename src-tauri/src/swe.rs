//! Swiss Ephemeris 的最小 FFI 與安全封裝。
//! C 函式庫有全域狀態、非執行緒安全，所有呼叫都經過同一把鎖。

use std::ffi::{CStr, CString};
use std::os::raw::{c_char, c_double, c_int};
use std::sync::Mutex;

unsafe extern "C" {
    fn swe_set_ephe_path(path: *const c_char);
    fn swe_julday(year: c_int, month: c_int, day: c_int, hour: c_double, gregflag: c_int) -> c_double;
    fn swe_revjul(jd: c_double, gregflag: c_int, y: *mut c_int, m: *mut c_int, d: *mut c_int, h: *mut c_double);
    fn swe_calc_ut(tjd_ut: c_double, ipl: i32, iflag: i32, xx: *mut c_double, serr: *mut c_char) -> i32;
    fn swe_houses_ex(tjd_ut: c_double, iflag: i32, lat: c_double, lon: c_double, hsys: c_int, cusps: *mut c_double, ascmc: *mut c_double) -> c_int;
    fn swe_houses_armc(armc: c_double, lat: c_double, eps: c_double, hsys: c_int, cusps: *mut c_double, ascmc: *mut c_double) -> c_int;
    fn swe_set_sid_mode(sid_mode: i32, t0: c_double, ayan_t0: c_double);
    fn swe_get_ayanamsa_ut(tjd_ut: c_double) -> c_double;
    fn swe_sol_eclipse_when_glob(tjd_start: c_double, ifl: i32, ifltype: i32, tret: *mut c_double, backward: i32, serr: *mut c_char) -> i32;
    fn swe_lun_eclipse_when(tjd_start: c_double, ifl: i32, ifltype: i32, tret: *mut c_double, backward: i32, serr: *mut c_char) -> i32;
    fn swe_solcross_ut(x2cross: c_double, jd_ut: c_double, flag: i32, serr: *mut c_char) -> c_double;
    fn swe_mooncross_ut(x2cross: c_double, jd_ut: c_double, flag: i32, serr: *mut c_char) -> c_double;
}

pub const SEFLG_SWIEPH: i32 = 2;
pub const SEFLG_SPEED: i32 = 256;
pub const SEFLG_EQUATORIAL: i32 = 2048;
pub const SEFLG_SIDEREAL: i32 = 64 * 1024;
pub const SE_ECL_NUT: i32 = -1;

pub const SE_ECL_CENTRAL: i32 = 1;
pub const SE_ECL_NONCENTRAL: i32 = 2;
pub const SE_ECL_TOTAL: i32 = 4;
pub const SE_ECL_ANNULAR: i32 = 8;
pub const SE_ECL_PARTIAL: i32 = 16;
pub const SE_ECL_ANNULAR_TOTAL: i32 = 32;
pub const SE_ECL_PENUMBRAL: i32 = 64;

static LOCK: Mutex<()> = Mutex::new(());

/// 黃道設定：回歸黃道，或恆星黃道加上歲差模式。
#[derive(Clone, Copy, Debug, PartialEq)]
pub enum Zodiac {
    Tropical,
    Sidereal(i32),
}

impl Zodiac {
    fn flag(self) -> i32 {
        match self {
            Zodiac::Tropical => 0,
            Zodiac::Sidereal(_) => SEFLG_SIDEREAL,
        }
    }
    fn apply(self) {
        if let Zodiac::Sidereal(m) = self {
            unsafe { swe_set_sid_mode(m, 0.0, 0.0) };
        }
    }
}

pub fn init(path: &str) {
    let _g = LOCK.lock().unwrap();
    let c = CString::new(path).unwrap_or_default();
    unsafe { swe_set_ephe_path(c.as_ptr()) };
}

pub fn julday(y: i32, m: u32, d: u32, hour: f64) -> f64 {
    unsafe { swe_julday(y, m as c_int, d as c_int, hour, 1) }
}

/// 儒略日 → (年, 月, 日, 小時[UT])
pub fn revjul(jd: f64) -> (i32, u32, u32, f64) {
    let (mut y, mut m, mut d, mut h) = (0, 0, 0, 0.0);
    unsafe { swe_revjul(jd, 1, &mut y, &mut m, &mut d, &mut h) };
    (y, m as u32, d as u32, h)
}

fn err_string(buf: &[c_char]) -> String {
    unsafe { CStr::from_ptr(buf.as_ptr()) }.to_string_lossy().into_owned()
}

/// 黃道座標：經度、緯度、距離、經度速度。
#[derive(Clone, Copy, Debug, Default)]
pub struct Pos {
    pub lon: f64,
    pub lat: f64,
    pub dist: f64,
    pub speed: f64,
}

pub fn calc(jd_ut: f64, ipl: i32, zodiac: Zodiac) -> Result<Pos, String> {
    let _g = LOCK.lock().unwrap();
    zodiac.apply();
    let mut xx = [0.0f64; 6];
    let mut serr = [0 as c_char; 256];
    let r = unsafe { swe_calc_ut(jd_ut, ipl, SEFLG_SWIEPH | SEFLG_SPEED | zodiac.flag(), xx.as_mut_ptr(), serr.as_mut_ptr()) };
    if r < 0 {
        return Err(err_string(&serr));
    }
    Ok(Pos { lon: xx[0], lat: xx[1], dist: xx[2], speed: xx[3] })
}

/// 赤緯（用於出界判斷）。
pub fn declination(jd_ut: f64, ipl: i32) -> Result<f64, String> {
    let _g = LOCK.lock().unwrap();
    let mut xx = [0.0f64; 6];
    let mut serr = [0 as c_char; 256];
    let r = unsafe { swe_calc_ut(jd_ut, ipl, SEFLG_SWIEPH | SEFLG_EQUATORIAL, xx.as_mut_ptr(), serr.as_mut_ptr()) };
    if r < 0 {
        return Err(err_string(&serr));
    }
    Ok(xx[1])
}

/// 黃赤交角（真）。
pub fn obliquity(jd_ut: f64) -> f64 {
    let _g = LOCK.lock().unwrap();
    let mut xx = [0.0f64; 6];
    let mut serr = [0 as c_char; 256];
    unsafe { swe_calc_ut(jd_ut, SE_ECL_NUT, 0, xx.as_mut_ptr(), serr.as_mut_ptr()) };
    xx[0]
}

#[derive(Clone, Debug)]
pub struct Houses {
    pub cusps: [f64; 12],
    pub asc: f64,
    pub mc: f64,
    pub armc: f64,
    pub vertex: f64,
}

fn houses_from(cusps: &[f64; 13], ascmc: &[f64; 10]) -> Houses {
    let mut c = [0.0; 12];
    c.copy_from_slice(&cusps[1..13]);
    Houses { cusps: c, asc: ascmc[0], mc: ascmc[1], armc: ascmc[2], vertex: ascmc[3] }
}

pub fn houses(jd_ut: f64, lat: f64, lon: f64, hsys: char, zodiac: Zodiac) -> Result<Houses, String> {
    let _g = LOCK.lock().unwrap();
    zodiac.apply();
    let mut cusps = [0.0f64; 13];
    let mut ascmc = [0.0f64; 10];
    let r = unsafe { swe_houses_ex(jd_ut, zodiac.flag(), lat, lon, hsys as c_int, cusps.as_mut_ptr(), ascmc.as_mut_ptr()) };
    if r < 0 {
        return Err("宮位計算失敗".into());
    }
    Ok(houses_from(&cusps, &ascmc))
}

pub fn houses_armc(armc: f64, lat: f64, eps: f64, hsys: char) -> Result<Houses, String> {
    let _g = LOCK.lock().unwrap();
    let mut cusps = [0.0f64; 13];
    let mut ascmc = [0.0f64; 10];
    let r = unsafe { swe_houses_armc(armc, lat, eps, hsys as c_int, cusps.as_mut_ptr(), ascmc.as_mut_ptr()) };
    if r < 0 {
        return Err("宮位計算失敗".into());
    }
    Ok(houses_from(&cusps, &ascmc))
}

pub fn ayanamsa(jd_ut: f64, mode: i32) -> f64 {
    let _g = LOCK.lock().unwrap();
    unsafe {
        swe_set_sid_mode(mode, 0.0, 0.0);
        swe_get_ayanamsa_ut(jd_ut)
    }
}

/// 下一次（或上一次）日食：回傳 (食甚 jd, 類型旗標)。
pub fn next_solar_eclipse(jd: f64, backward: bool) -> Result<(f64, i32), String> {
    let _g = LOCK.lock().unwrap();
    let mut tret = [0.0f64; 10];
    let mut serr = [0 as c_char; 256];
    let r = unsafe { swe_sol_eclipse_when_glob(jd, SEFLG_SWIEPH, 0, tret.as_mut_ptr(), backward as i32, serr.as_mut_ptr()) };
    if r < 0 {
        return Err(err_string(&serr));
    }
    Ok((tret[0], r))
}

pub fn next_lunar_eclipse(jd: f64, backward: bool) -> Result<(f64, i32), String> {
    let _g = LOCK.lock().unwrap();
    let mut tret = [0.0f64; 10];
    let mut serr = [0 as c_char; 256];
    let r = unsafe { swe_lun_eclipse_when(jd, SEFLG_SWIEPH, 0, tret.as_mut_ptr(), backward as i32, serr.as_mut_ptr()) };
    if r < 0 {
        return Err(err_string(&serr));
    }
    Ok((tret[0], r))
}

/// 太陽下一次回到指定黃經的時刻（太陽回歸）。
pub fn sun_cross(lon: f64, jd: f64, zodiac: Zodiac) -> Result<f64, String> {
    let _g = LOCK.lock().unwrap();
    zodiac.apply();
    let mut serr = [0 as c_char; 256];
    let r = unsafe { swe_solcross_ut(lon, jd, SEFLG_SWIEPH | zodiac.flag(), serr.as_mut_ptr()) };
    if r < jd {
        return Err(err_string(&serr));
    }
    Ok(r)
}

pub fn moon_cross(lon: f64, jd: f64, zodiac: Zodiac) -> Result<f64, String> {
    let _g = LOCK.lock().unwrap();
    zodiac.apply();
    let mut serr = [0 as c_char; 256];
    let r = unsafe { swe_mooncross_ut(lon, jd, SEFLG_SWIEPH | zodiac.flag(), serr.as_mut_ptr()) };
    if r < jd {
        return Err(err_string(&serr));
    }
    Ok(r)
}
