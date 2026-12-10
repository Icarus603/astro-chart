pub mod ai;
pub mod astro;
pub mod chart;
pub mod cities;
pub mod events;
pub mod predict;
pub mod store;
pub mod swe;
pub mod synastry;
pub mod time;
pub mod tools;

use serde::Serialize;
use tauri::menu::{Menu, MenuItem, PredefinedMenuItem, Submenu};
use tauri::tray::TrayIconBuilder;
use tauri::{AppHandle, Emitter, Manager};

use chart::{Chart, ChartSettings};
use time::BirthInput;

type R<T> = Result<T, String>;

async fn blocking<T: Send + 'static>(f: impl FnOnce() -> R<T> + Send + 'static) -> R<T> {
    tauri::async_runtime::spawn_blocking(f).await.map_err(|e| e.to_string())?
}

#[tauri::command]
async fn compute_chart(input: BirthInput, settings: ChartSettings) -> R<Chart> {
    blocking(move || chart::compute(&input, &settings)).await
}

#[tauri::command]
async fn compute_chart_at(iso: String, lat: f64, lon: f64, settings: ChartSettings) -> R<Chart> {
    blocking(move || chart::compute_at(time::iso_to_jd(&iso)?, lat, lon, true, &settings, None)).await
}

#[tauri::command]
fn resolve_time(input: BirthInput) -> R<time::TimeResolution> {
    time::resolve(&input)
}

#[tauri::command]
fn search_cities(query: String) -> Vec<cities::City> {
    cities::search(&query, 12)
}

#[tauri::command]
fn nearest_city(lat: f64, lon: f64) -> Option<cities::City> {
    cities::nearest(lat, lon)
}

#[tauri::command]
fn list_timezones() -> Vec<&'static str> {
    cities::timezones()
}

#[tauri::command]
async fn transits(natal: BirthInput, query: predict::TransitQuery, settings: ChartSettings) -> R<Vec<predict::AspectEvent>> {
    blocking(move || {
        let n = chart::compute(&natal, &settings)?;
        Ok(predict::transits(&n, &query, &settings))
    })
    .await
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct ProgressionResult {
    chart: Chart,
    aspects: Vec<predict::AspectEvent>,
    life: Vec<predict::LifeEvent>,
}

#[tauri::command]
async fn progressions(natal: BirthInput, target: String, start: String, end: String, settings: ChartSettings) -> R<ProgressionResult> {
    blocking(move || {
        let n = chart::compute(&natal, &settings)?;
        let c = predict::progressed_chart(&n, time::iso_to_jd(&target)?, &settings)?;
        let (aspects, life) = predict::progression_events(&n, time::iso_to_jd(&start)?, time::iso_to_jd(&end)?, &settings);
        Ok(ProgressionResult { chart: c, aspects, life })
    })
    .await
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct SolarArcResult {
    chart: Chart,
    events: Vec<predict::AspectEvent>,
}

#[tauri::command]
async fn solar_arc(natal: BirthInput, target: String, start: String, end: String, settings: ChartSettings) -> R<SolarArcResult> {
    blocking(move || {
        let n = chart::compute(&natal, &settings)?;
        let c = predict::solar_arc_chart(&n, time::iso_to_jd(&target)?, &settings)?;
        let events = predict::solar_arc_events(&n, time::iso_to_jd(&start)?, time::iso_to_jd(&end)?, &settings);
        Ok(SolarArcResult { chart: c, events })
    })
    .await
}

#[tauri::command]
async fn return_chart(natal: BirthInput, kind: String, after: String, lat: f64, lon: f64, settings: ChartSettings) -> R<Chart> {
    blocking(move || {
        let n = chart::compute(&natal, &settings)?;
        let jd = time::iso_to_jd(&after)?;
        if kind == "lunar" {
            predict::lunar_return(&n, jd, lat, lon, &settings)
        } else {
            predict::solar_return(&n, jd, lat, lon, &settings)
        }
    })
    .await
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct TimeLords {
    profections: Vec<predict::Profection>,
    firdaria: Vec<predict::Firdar>,
}

#[tauri::command]
async fn time_lords(natal: BirthInput, settings: ChartSettings) -> R<TimeLords> {
    blocking(move || {
        let n = chart::compute(&natal, &settings)?;
        Ok(TimeLords { profections: predict::profections(&n, 0, 96), firdaria: predict::firdaria(&n) })
    })
    .await
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct RelationResult {
    a: Chart,
    b: Chart,
    synastry: synastry::Synastry,
    composite: Chart,
    davison: Chart,
}

#[tauri::command]
async fn relationship(a: BirthInput, b: BirthInput, settings: ChartSettings) -> R<RelationResult> {
    blocking(move || {
        let ca = chart::compute(&a, &settings)?;
        let cb = chart::compute(&b, &settings)?;
        let syn = synastry::synastry(&ca, &cb, &settings);
        let comp = synastry::composite(&ca, &cb, &settings)?;
        let dav = synastry::davison(&ca, &cb, &settings)?;
        Ok(RelationResult { a: ca, b: cb, synastry: syn, composite: comp, davison: dav })
    })
    .await
}

#[tauri::command]
async fn sky_calendar(start: String, end: String, include_void: bool, settings: ChartSettings) -> R<Vec<events::SkyEvent>> {
    blocking(move || {
        let (s, e) = (time::iso_to_jd(&start)?, time::iso_to_jd(&end)?);
        if e - s > 400.0 {
            return Err("日曆範圍最多約一年".into());
        }
        Ok(events::calendar(s, e, settings.zodiac(), include_void && e - s <= 100.0))
    })
    .await
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct SkyNow {
    chart: Chart,
    void_of_course: Option<(String, String)>,
    next_events: Vec<events::SkyEvent>,
}

#[tauri::command]
async fn sky_now(iso: Option<String>, lat: f64, lon: f64, settings: ChartSettings) -> R<SkyNow> {
    blocking(move || {
        let jd = match iso {
            Some(s) => time::iso_to_jd(&s)?,
            None => time::now_jd(),
        };
        let c = chart::compute_at(jd, lat, lon, true, &settings, None)?;
        let z = settings.zodiac();
        let v = events::void_at(jd, z).map(|(s, e)| (time::jd_to_iso(s), time::jd_to_iso(e)));
        let mut next = events::ingresses_and_stations(jd, jd + 30.0, z);
        next.extend(events::lunations(jd, jd + 30.0, z));
        next.extend(events::eclipses(jd, jd + 200.0, z).into_iter().take(2));
        next.sort_by(|a, b| a.jd.partial_cmp(&b.jd).unwrap());
        Ok(SkyNow { chart: c, void_of_course: v, next_events: next })
    })
    .await
}

#[tauri::command]
async fn elect(query: tools::ElectionQuery, settings: ChartSettings) -> R<Vec<tools::ElectionWindow>> {
    blocking(move || tools::elect(&query, &settings)).await
}

#[tauri::command]
async fn rectify(query: tools::RectifyQuery, settings: ChartSettings) -> R<Vec<tools::RectifyCandidate>> {
    blocking(move || tools::rectify(&query, &settings)).await
}

const DATA_FILES: [&str; 5] = ["people.json", "settings.json", "notes.json", "history.json", "ai-chats.json"];

#[tauri::command]
fn load_data(name: String) -> R<Option<String>> {
    if !DATA_FILES.contains(&name.as_str()) {
        return Err("不允許的檔名".into());
    }
    store::read(&name)
}

#[tauri::command]
fn save_data(name: String, content: String) -> R<()> {
    if !DATA_FILES.contains(&name.as_str()) {
        return Err("不允許的檔名".into());
    }
    store::write(&name, &content)
}

/// 匯出檔案：路徑由使用者在系統存檔對話框中選定。
#[tauri::command]
fn write_file(path: String, data: Vec<u8>) -> R<()> {
    let p = std::path::PathBuf::from(&path);
    let ok = p.extension().and_then(|e| e.to_str()).is_some_and(|e| ["png", "svg", "json", "csv", "ics", "txt", "md"].contains(&e));
    if !ok {
        return Err("只能匯出 png、svg、json、csv、ics、txt、md 檔".into());
    }
    std::fs::write(p, data).map_err(|e| e.to_string())
}

#[tauri::command]
fn read_text_file(path: String) -> R<String> {
    let p = std::path::PathBuf::from(&path);
    let ok = p.extension().and_then(|e| e.to_str()).is_some_and(|e| ["json", "csv", "txt"].contains(&e.to_lowercase().as_str()));
    if !ok {
        return Err("只能匯入 json、csv、txt 檔".into());
    }
    let meta = std::fs::metadata(&p).map_err(|e| e.to_string())?;
    if meta.len() > 20 * 1024 * 1024 {
        return Err("檔案過大".into());
    }
    std::fs::read_to_string(p).map_err(|e| e.to_string())
}

#[tauri::command]
fn ai_status(cli_path: Option<String>) -> ai::AiStatus {
    ai::status(cli_path.as_deref())
}

#[tauri::command]
fn ai_start(app: AppHandle, request: ai::AiRequest) -> R<()> {
    ai::start(app, request)
}

#[tauri::command]
fn save_ai_memory(files: Vec<(String, String)>) -> R<()> {
    ai::save_memory(files)
}

#[tauri::command]
fn ai_cancel(id: String) {
    ai::cancel(&id)
}

#[tauri::command]
fn print_page(window: tauri::WebviewWindow) -> R<()> {
    window.print().map_err(|e| e.to_string())
}

fn moon_title() -> String {
    let jd = time::now_jd();
    let z = swe::Zodiac::Tropical;
    let (Ok(m), Ok(s)) = (swe::calc(jd, 1, z), swe::calc(jd, 0, z)) else { return "☾".into() };
    let signs = ["牡羊", "金牛", "雙子", "巨蟹", "獅子", "處女", "天秤", "天蠍", "射手", "摩羯", "水瓶", "雙魚"];
    let phases = ["🌑", "🌒", "🌓", "🌔", "🌕", "🌖", "🌗", "🌘"];
    let angle = astro::norm(m.lon - s.lon);
    let ph = ((astro::norm(angle + 22.5)) / 45.0).floor() as usize % 8;
    let void = if events::void_at(jd, z).is_some() { " 空亡" } else { "" };
    format!("{} 月{}{}", phases[ph], signs[astro::sign_of(m.lon)], void)
}

fn build_menu(app: &AppHandle) -> tauri::Result<Menu<tauri::Wry>> {
    let menu = Menu::default(app)?;
    let new_person = MenuItem::with_id(app, "new-person", "新增人物", true, Some("CmdOrCtrl+N"))?;
    let today = MenuItem::with_id(app, "go-today", "今日天空", true, Some("CmdOrCtrl+1"))?;
    let people = MenuItem::with_id(app, "go-people", "人物庫", true, Some("CmdOrCtrl+2"))?;
    let calendar = MenuItem::with_id(app, "go-calendar", "天象日曆", true, Some("CmdOrCtrl+3"))?;
    let new_window = MenuItem::with_id(app, "new-window", "新視窗", true, Some("CmdOrCtrl+Shift+N"))?;
    let print = MenuItem::with_id(app, "print", "列印或存成 PDF…", true, Some("CmdOrCtrl+P"))?;
    let export = MenuItem::with_id(app, "export-chart", "匯出星盤圖…", true, Some("CmdOrCtrl+E"))?;
    let sep = PredefinedMenuItem::separator(app)?;
    let sub = Submenu::with_items(app, "星盤", true, &[&new_person, &new_window, &sep, &today, &people, &calendar, &PredefinedMenuItem::separator(app)?, &export, &print])?;
    menu.insert(&sub, 1)?;
    Ok(menu)
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_updater::Builder::new().build())
        .plugin(tauri_plugin_process::init())
        // 記住主視窗的大小、位置與最大化狀態（動態開出的星盤視窗不記）
        .plugin(
            tauri_plugin_window_state::Builder::default()
                .with_state_flags(
                    tauri_plugin_window_state::StateFlags::SIZE
                        | tauri_plugin_window_state::StateFlags::POSITION
                        | tauri_plugin_window_state::StateFlags::MAXIMIZED
                        | tauri_plugin_window_state::StateFlags::FULLSCREEN,
                )
                .build(),
        )
        .setup(|app| {
            let res = app.path().resource_dir()?;
            swe::init(&res.join("ephe").to_string_lossy());
            cities::load(&res.join("cities.tsv"));
            store::init(app.path().app_data_dir()?);

            // 更新後重新啟動時，視窗常被正在使用的其他 App 壓在後面。
            // 正式版啟動後稍等一下，請系統把自己叫到最前面（開發版不是 .app，不做這件事）。
            #[cfg(all(target_os = "macos", not(debug_assertions)))]
            {
                let id = app.config().identifier.clone();
                std::thread::spawn(move || {
                    std::thread::sleep(std::time::Duration::from_millis(900));
                    let _ = std::process::Command::new("/usr/bin/open").args(["-b", &id]).status();
                });
            }
            if let Some(w) = app.get_webview_window("main") {
                let _ = w.show();
                let _ = w.set_focus();
            }

            let menu = build_menu(app.handle())?;
            app.set_menu(menu)?;
            app.on_menu_event(|app, ev| {
                let _ = app.emit("menu", ev.id().0.clone());
            });

            let open = MenuItem::with_id(app, "tray-open", "開啟星盤", true, None::<&str>)?;
            let quit = MenuItem::with_id(app, "tray-quit", "結束", true, None::<&str>)?;
            let tray_menu = Menu::with_items(app, &[&open, &quit])?;
            let tray = TrayIconBuilder::with_id("moon")
                .title(moon_title())
                .tooltip("今日月亮")
                .menu(&tray_menu)
                .on_menu_event(|app, ev| match ev.id().as_ref() {
                    "tray-quit" => app.exit(0),
                    _ => {
                        if let Some(w) = app.get_webview_window("main") {
                            let _ = w.show();
                            let _ = w.set_focus();
                        }
                    }
                })
                .build(app)?;
            std::thread::spawn(move || loop {
                std::thread::sleep(std::time::Duration::from_secs(600));
                let _ = tray.set_title(Some(moon_title()));
            });
            Ok(())
        })
        // 紅色關閉鈕對主視窗只是把視窗收起來，不結束 App；點 Dock 圖示或選單列的月相圖示就會回來；要結束請用 ⌘Q。其他視窗照常關閉。
        .on_window_event(|window, event| {
            if let tauri::WindowEvent::CloseRequested { api, .. } = event {
                if window.label() == "main" {
                    api.prevent_close();
                    let _ = window.hide();
                }
            }
        })
        .invoke_handler(tauri::generate_handler![
            compute_chart,
            compute_chart_at,
            resolve_time,
            search_cities,
            nearest_city,
            list_timezones,
            transits,
            progressions,
            solar_arc,
            return_chart,
            time_lords,
            relationship,
            sky_calendar,
            sky_now,
            elect,
            rectify,
            load_data,
            save_data,
            write_file,
            read_text_file,
            ai_status,
            ai_start,
            ai_cancel,
            save_ai_memory,
            print_page
        ])
        .build(tauri::generate_context!())
        .expect("error while building tauri application")
        .run(|app, event| {
            // 視窗被收起來之後，點 Dock 圖示要能把它叫回來
            #[cfg(target_os = "macos")]
            if let tauri::RunEvent::Reopen { .. } = event {
                if let Some(w) = app.get_webview_window("main") {
                    let _ = w.show();
                    let _ = w.unminimize();
                    let _ = w.set_focus();
                }
            }
            #[cfg(not(target_os = "macos"))]
            let _ = (app, event);
        });
}
