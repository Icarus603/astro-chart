//! 本機資料：人物庫與設定，以 JSON 存在 App 資料目錄。寫入採「先寫暫存檔再改名」避免中斷時損壞。

use std::path::{Path, PathBuf};
use std::sync::Mutex;

static DIR: Mutex<Option<PathBuf>> = Mutex::new(None);

pub fn init(dir: PathBuf) {
    let _ = std::fs::create_dir_all(&dir);
    *DIR.lock().unwrap() = Some(dir);
}

fn path(name: &str) -> Result<PathBuf, String> {
    DIR.lock().unwrap().as_ref().map(|d| d.join(name)).ok_or_else(|| "資料目錄未初始化".into())
}

pub fn read(name: &str) -> Result<Option<String>, String> {
    let p = path(name)?;
    if !p.exists() {
        return Ok(None);
    }
    std::fs::read_to_string(&p).map(Some).map_err(|e| e.to_string())
}

pub fn write(name: &str, content: &str) -> Result<(), String> {
    let p = path(name)?;
    atomic_write(&p, content.as_bytes())?;
    // 保留上一版作為備份
    Ok(())
}

pub fn atomic_write(p: &Path, bytes: &[u8]) -> Result<(), String> {
    if p.exists() {
        let _ = std::fs::copy(p, p.with_extension("bak"));
    }
    let tmp = p.with_extension("tmp");
    std::fs::write(&tmp, bytes).map_err(|e| e.to_string())?;
    std::fs::rename(&tmp, p).map_err(|e| e.to_string())
}

pub fn data_dir() -> Option<PathBuf> {
    DIR.lock().unwrap().clone()
}
