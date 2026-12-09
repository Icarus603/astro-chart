//! 選配的 AI 解讀：啟動本機 Claude Code CLI（`claude -p`）子程序，用使用者自己的訂閱。
//! 關閉所有工具、不載入使用者的 MCP 與設定，工作目錄是 App 專屬的空資料夾。

use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::io::{BufRead, BufReader, Write};
use std::path::PathBuf;
use std::process::{Child, Command, Stdio};
use std::sync::Mutex;
use tauri::{AppHandle, Emitter};

static CHILDREN: Mutex<Option<HashMap<String, Child>>> = Mutex::new(None);

#[derive(Deserialize, Clone, Debug)]
#[serde(rename_all = "camelCase")]
pub struct AiRequest {
    pub id: String,
    pub system: String,
    pub prompt: String,
    #[serde(default)]
    pub model: Option<String>,
    #[serde(default)]
    pub resume: Option<String>,
    #[serde(default)]
    pub cli_path: Option<String>,
}

#[derive(Serialize, Clone, Debug)]
#[serde(rename_all = "camelCase")]
pub struct AiEvent {
    pub id: String,
    /// delta | done | error
    pub kind: String,
    pub text: String,
    pub session_id: Option<String>,
}

/// 依序找 claude 執行檔：使用者指定 → 常見安裝位置 → login shell 的 PATH。
pub fn locate(custom: Option<&str>) -> Option<PathBuf> {
    if let Some(c) = custom.filter(|c| !c.trim().is_empty()) {
        let p = PathBuf::from(shellexpand(c));
        return p.exists().then_some(p);
    }
    let home = std::env::var("HOME").unwrap_or_default();
    let candidates = [
        format!("{home}/.local/bin/claude"),
        format!("{home}/.claude/local/claude"),
        "/opt/homebrew/bin/claude".into(),
        "/usr/local/bin/claude".into(),
        format!("{home}/.bun/bin/claude"),
    ];
    for c in candidates {
        let p = PathBuf::from(&c);
        if p.exists() {
            return Some(p);
        }
    }
    // GUI App 拿不到 shell 的 PATH，透過 login shell 查一次
    let out = Command::new("/bin/zsh").args(["-lc", "command -v claude"]).output().ok()?;
    let s = String::from_utf8_lossy(&out.stdout).trim().to_string();
    (!s.is_empty()).then(|| PathBuf::from(s))
}

fn shellexpand(p: &str) -> String {
    if let Some(rest) = p.strip_prefix("~/") {
        format!("{}/{}", std::env::var("HOME").unwrap_or_default(), rest)
    } else {
        p.to_string()
    }
}

fn workdir() -> PathBuf {
    let d = crate::store::data_dir().unwrap_or_else(std::env::temp_dir).join("ai-workdir");
    let _ = std::fs::create_dir_all(&d);
    d
}

/// 對話記憶：把歷史對話整理成 Markdown，放在 Claude 的工作目錄底下，讓它需要時自己去讀。
/// 只接受簡單檔名，並移除已經不存在的舊檔。
pub fn save_memory(files: Vec<(String, String)>) -> Result<(), String> {
    let dir = workdir().join("memory");
    std::fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    let ok = |n: &str| n.ends_with(".md") && n.len() < 64 && n.chars().all(|c| c.is_ascii_alphanumeric() || c == '-' || c == '.');
    for (n, _) in &files {
        if !ok(n) {
            return Err("不允許的檔名".into());
        }
    }
    for e in std::fs::read_dir(&dir).map_err(|e| e.to_string())?.flatten() {
        let name = e.file_name().to_string_lossy().into_owned();
        if name.ends_with(".md") && !files.iter().any(|(n, _)| *n == name) {
            let _ = std::fs::remove_file(e.path());
        }
    }
    for (n, c) in files {
        std::fs::write(dir.join(n), c).map_err(|e| e.to_string())?;
    }
    Ok(())
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AiStatus {
    pub found: bool,
    pub path: Option<String>,
    pub version: Option<String>,
}

pub fn status(custom: Option<&str>) -> AiStatus {
    match locate(custom) {
        Some(p) => {
            let v = Command::new(&p).arg("--version").output().ok().map(|o| String::from_utf8_lossy(&o.stdout).trim().to_string());
            AiStatus { found: true, path: Some(p.to_string_lossy().into()), version: v }
        }
        None => AiStatus { found: false, path: None, version: None },
    }
}

pub fn start(app: AppHandle, req: AiRequest) -> Result<(), String> {
    let exe = locate(req.cli_path.as_deref()).ok_or("找不到 claude 指令，請確認已安裝 Claude Code，或在設定中指定路徑")?;
    let wd = workdir();
    let sys_file = wd.join(format!("system-{}.md", req.id));
    std::fs::write(&sys_file, &req.system).map_err(|e| e.to_string())?;

    let mut cmd = Command::new(exe);
    cmd.current_dir(&wd)
        .args(["-p", "--output-format", "stream-json", "--verbose", "--include-partial-messages"])
        // 只給唯讀的檔案工具；檔案工具預設只能碰工作目錄，也就是對話記憶所在的資料夾
        .args(["--tools", "Read,Grep,Glob"])
        .args(["--strict-mcp-config", "--setting-sources", ""])
        .arg("--system-prompt-file")
        .arg(&sys_file);
    if let Some(m) = req.model.as_deref().filter(|m| !m.is_empty()) {
        cmd.args(["--model", m]);
    }
    match req.resume.as_deref().filter(|s| !s.is_empty()) {
        Some(sid) => {
            cmd.args(["--resume", sid]);
        }
        None => {}
    }
    // 補上 login shell 常見的 PATH，避免 claude 內部再呼叫 node 等找不到
    let home = std::env::var("HOME").unwrap_or_default();
    let path = format!("{home}/.local/bin:/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin:{}", std::env::var("PATH").unwrap_or_default());
    cmd.env("PATH", path).stdin(Stdio::piped()).stdout(Stdio::piped()).stderr(Stdio::piped());

    let mut child = cmd.spawn().map_err(|e| format!("無法啟動 claude：{e}"))?;
    if let Some(mut stdin) = child.stdin.take() {
        stdin.write_all(req.prompt.as_bytes()).map_err(|e| e.to_string())?;
    }
    let stdout = child.stdout.take().ok_or("無法讀取輸出")?;
    let stderr = child.stderr.take();
    let id = req.id.clone();
    CHILDREN.lock().unwrap().get_or_insert_with(HashMap::new).insert(id.clone(), child);

    std::thread::spawn(move || {
        let emit = |kind: &str, text: String, sid: Option<String>| {
            let _ = app.emit("ai-event", AiEvent { id: id.clone(), kind: kind.into(), text, session_id: sid });
        };
        let mut got_text = false;
        let mut finished = false;
        for line in BufReader::new(stdout).lines().map_while(Result::ok) {
            let Ok(v) = serde_json::from_str::<serde_json::Value>(&line) else { continue };
            match v["type"].as_str() {
                Some("stream_event") => {
                    let ev = &v["event"];
                    if ev["type"] == "content_block_delta" && ev["delta"]["type"] == "text_delta" {
                        if let Some(t) = ev["delta"]["text"].as_str() {
                            got_text = true;
                            emit("delta", t.to_string(), None);
                        }
                    }
                }
                Some("assistant") if !got_text => {
                    if let Some(arr) = v["message"]["content"].as_array() {
                        for c in arr {
                            if let Some(t) = c["text"].as_str() {
                                emit("delta", t.to_string(), None);
                            }
                        }
                        got_text = true;
                    }
                }
                Some("result") => {
                    let sid = v["session_id"].as_str().map(String::from);
                    if v["is_error"].as_bool().unwrap_or(false) {
                        emit("error", v["result"].as_str().unwrap_or("AI 回應失敗").to_string(), sid);
                    } else {
                        emit("done", String::new(), sid);
                    }
                    finished = true;
                }
                _ => {}
            }
        }
        let child = CHILDREN.lock().unwrap().as_mut().and_then(|m| m.remove(&id));
        if let Some(mut c) = child {
            let status = c.wait().ok();
            if !finished {
                let mut err = String::new();
                if let Some(mut s) = stderr {
                    let _ = std::io::Read::read_to_string(&mut s, &mut err);
                }
                let msg = if err.trim().is_empty() {
                    format!("claude 結束但沒有回應（{status:?}），可能未登入或額度已用完")
                } else {
                    err.trim().chars().take(400).collect()
                };
                emit("error", msg, None);
            }
        } else if !finished {
            emit("error", "已停止".into(), None);
        }
        let _ = std::fs::remove_file(&sys_file);
    });
    Ok(())
}

pub fn cancel(id: &str) {
    if let Some(mut c) = CHILDREN.lock().unwrap().as_mut().and_then(|m| m.remove(id)) {
        let _ = c.kill();
    }
}
