#![recursion_limit = "256"]
// 创作者: SUYUHUAN
// 创作灵感: 一次孤独时光的理解
// 联系方式: 18928465260@163.com


mod cats;
mod config;
mod game_detect;
mod input_hook;
#[cfg(target_os = "macos")]
mod macos_window;
mod mcp;
mod obs;
mod privacy;
mod tray;
mod updater;
#[cfg(windows)]
mod win7_layered;
#[cfg(windows)]
mod windows_display;

#[cfg(windows)]
const WIN7_OFFSCREEN_PARK_POS: i32 = -16000;

use cats::{all_cats, cat_exists, cats_path, sanitize_cat_id, CatSkinConfig};
use config::{
    config_path, load_settings, normalize_keyboard_layout, normalize_keyboard_orientation,
    normalize_tail_key_ids, normalize_tail_key_mode, save_settings, set_windows_autostart,
    try_save_settings, AppSettings,
};
use serde::{Deserialize, Serialize};
use std::io::{Read, Write};
use std::net::TcpStream;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex};
use std::time::{Duration, Instant, SystemTime};
use tauri::{AppHandle, Emitter, Listener, LogicalSize, Manager, PhysicalPosition, Size, State};

pub const BASE_WIDTH: f64 = 420.0;
pub const BASE_HEIGHT: f64 = 440.0;
pub const BASE_WIDTH_108: f64 = 540.0;
pub const BASE_HEIGHT_108: f64 = 456.0;
pub const MIN_WINDOW_WIDTH: f64 = 100.0;
pub const MIN_WINDOW_HEIGHT: f64 = 100.0;
#[cfg(windows)]
pub const WIN7_MIN_WINDOW_WIDTH: f64 = 260.0;
#[cfg(windows)]
pub const WIN7_MIN_WINDOW_HEIGHT: f64 = 410.0;

// 按键盘配列返回窗口基准尺寸
pub fn base_dimensions(layout: &str) -> (f64, f64) {
    if layout == "108" {
        (BASE_WIDTH_108, BASE_HEIGHT_108)
    } else {
        (BASE_WIDTH, BASE_HEIGHT)
    }
}

// 按配列与缩放计算窗口实际尺寸
pub fn window_dimensions(layout: &str, scale: f64) -> (f64, f64) {
    let (bw, bh) = base_dimensions(layout);
    let s = scale.clamp(0.20, 1.50);
    #[cfg(windows)]
    let (min_w, min_h) = if win_needs_win7_ulw() {
        (WIN7_MIN_WINDOW_WIDTH, WIN7_MIN_WINDOW_HEIGHT)
    } else {
        (MIN_WINDOW_WIDTH, MIN_WINDOW_HEIGHT)
    };
    #[cfg(not(windows))]
    let (min_w, min_h) = (MIN_WINDOW_WIDTH, MIN_WINDOW_HEIGHT);
    (
        (bw * s).round().max(min_w),
        (bh * s).round().max(min_h),
    )
}

// 把拖拽目标位置约束在屏幕可见范围内
fn clamp_pet_drag_position(
    x: i32,
    y: i32,
    win_w: i32,
    win_h: i32,
    v_left: i32,
    v_top: i32,
    v_width: i32,
    v_height: i32,
) -> (i32, i32) {
    let v_right = v_left + v_width.max(320);
    let v_bottom = v_top + v_height.max(240);

    let top_headroom = ((win_h as f64) * 0.17).round() as i32;
    let side_margin = ((win_w as f64) * 0.10).round() as i32;
    let min_visible_h = ((win_h as f64) * 0.68).round() as i32;

    let min_x = v_left - side_margin;
    let max_x = (v_right - win_w + side_margin).max(min_x);
    let min_y = v_top - top_headroom;
    let max_y = (v_bottom - min_visible_h).max(min_y);

    (x.clamp(min_x, max_x), y.clamp(min_y, max_y))
}

// 以右下角为锚点调整窗口尺寸(缩放时猫不跑偏)
fn resize_window_anchored_bottom_right(
    win: &tauri::WebviewWindow,
    layout: &str,
    scale: f64,
) -> Option<(i32, i32)> {
    let (new_w, new_h) = window_dimensions(layout, scale);
    #[cfg(target_os = "macos")]
    if win
        .state::<AppState>()
        .settings
        .lock()
        .unwrap()
        .display_id
        .is_some()
    {
        macos_window::resize_pinned(win, new_w, new_h);
        return None;
    }
    #[cfg(windows)]
    {
        let preferred = win
            .state::<AppState>()
            .settings
            .lock()
            .unwrap()
            .windows_display_id
            .clone();
        if let Some(id) = preferred.as_deref() {
            return windows_display::resize_pinned(win, id, new_w, new_h);
        }
    }
    let sf = win.scale_factor().unwrap_or(1.0);

    #[cfg(windows)]
    if win_needs_win7_ulw() {
        let old_rect = win7_layered::get_rect();
        let _ = win.set_size(Size::Logical(LogicalSize::new(new_w, new_h)));
        let new_pw = (new_w * sf).round() as i32;
        let new_ph = (new_h * sf).round() as i32;
        if let Some((ox, oy, ow, oh)) = old_rect {
            let new_x = ox + ow - new_pw;
            let new_y = oy + oh - new_ph;
            if new_x != ox || new_y != oy {
                win7_layered::set_position(new_x, new_y);
            }
            if win7_layered::is_overlay_active() {
                let _ = win.set_position(PhysicalPosition::new(new_x, new_y));
            } else {
                let _ = win.set_position(PhysicalPosition::new(
                    WIN7_OFFSCREEN_PARK_POS,
                    WIN7_OFFSCREEN_PARK_POS,
                ));
            }
            return Some((new_x, new_y));
        }
        return None;
    }

    let old_pos = win.outer_position().ok();
    let old_size = win.outer_size().ok();
    let _ = win.set_size(Size::Logical(LogicalSize::new(new_w, new_h)));

    if let (Some(pos), Some(sz)) = (old_pos, old_size) {
        let new_pw = (new_w * sf).round() as i32;
        let new_ph = (new_h * sf).round() as i32;
        let (new_x, new_y) = (
            pos.x + sz.width as i32 - new_pw,
            pos.y + sz.height as i32 - new_ph,
        );
        #[cfg(all(not(windows), not(target_os = "macos")))]
        let (new_x, new_y) = (new_x.max(0), new_y.max(0));
        if new_x != pos.x || new_y != pos.y {
            let _ = win.set_position(PhysicalPosition::new(new_x, new_y));
        }
        return Some((new_x, new_y));
    }
    None
}

// 查询宠物窗口是否可见
pub fn is_pet_visible(app: &AppHandle) -> bool {
    #[cfg(windows)]
    if win_needs_win7_ulw() {
        return win7_layered::is_visible();
    }
    app.get_webview_window("main")
        .and_then(|w| w.is_visible().ok())
        .unwrap_or(true)
}

// 显示/隐藏宠物窗口
pub fn set_pet_visible(app: &AppHandle, visible: bool) {
    let on_top = app
        .state::<AppState>()
        .settings
        .lock()
        .unwrap()
        .always_on_top;

    #[cfg(windows)]
    if win_needs_win7_ulw() {
        win7_layered::set_visible(visible);
        if !visible {
            let _ = app.emit("okm-win7-close-menu", ());
            win7_layered::set_overlay_active(false);
            if let Some(win) = app.get_webview_window("main") {
                let _ = win.set_position(PhysicalPosition::new(
                    WIN7_OFFSCREEN_PARK_POS,
                    WIN7_OFFSCREEN_PARK_POS,
                ));
            }
        } else if on_top {
            win7_layered::reassert_topmost();
        }
        let _ = app.emit("okm-win7-visibility", visible);
        return;
    }

    if let Some(win) = app.get_webview_window("main") {
        if visible {
            let _ = win.show();
            #[cfg(windows)]
            if on_top {
                win_gentle_reassert_topmost(&win);
            }
        } else {
            let _ = win.hide();
        }
    }
}

// 设置宠物窗口置顶
pub fn set_pet_always_on_top(app: &AppHandle, on_top: bool) {
    #[cfg(windows)]
    if win_needs_win7_ulw() {
        win7_layered::set_always_on_top(on_top);
    }
    if let Some(win) = app.get_webview_window("main") {
        #[cfg(target_os = "macos")]
        macos_window::configure_fullscreen(&win, on_top);
        #[cfg(not(target_os = "macos"))]
        let _ = win.set_always_on_top(on_top);
    }
}

// 关闭全部宠物相关窗口(退出时)
pub fn shutdown_pet_windows() {
    obs::shutdown_obs_server();
    #[cfg(windows)]
    if win_needs_win7_ulw() {
        win7_layered::shutdown();
    }
}

// 以 stdio 模式运行 MCP 服务(供 AI 工具拉起)
pub fn run_mcp_stdio() {
    mcp::run_stdio_mcp();
}

pub struct AppState {
    pub settings: Arc<Mutex<AppSettings>>,
    pub menu_open: Arc<AtomicBool>,
    tail_picker_bounds: Arc<Mutex<Option<TailPickerBounds>>>,
    perf_overlay_bounds: Arc<Mutex<Option<PerfOverlayBounds>>>,
    chat_overlay_bounds: Arc<Mutex<Option<ChatOverlayBounds>>>,
    snack_overlay_bounds: Arc<Mutex<Option<SnackOverlayBounds>>>,
    pub menu_creating: Arc<AtomicBool>,
    pub menu_opened_at: Arc<Mutex<Instant>>,
    pub dragging: Arc<AtomicBool>,
    pub mcp_enabled: Arc<AtomicBool>,
    pub update_banner_open: Arc<AtomicBool>,
    pub paused_guard: Arc<AtomicBool>,
}

#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
struct WindowCursorInfo {
    rel_x: f64,
    rel_y: f64,
    inside_window: bool,
    over_cat: bool,
    alt_override: bool,
}

#[derive(Clone, Copy, Deserialize)]
#[serde(rename_all = "camelCase")]
struct TailPickerBounds {
    toolbar: [f64; 4],
    keyboard: [f64; 4],
    close_button: [f64; 4],
}

#[derive(Clone, Copy, Deserialize)]
#[serde(rename_all = "camelCase")]
struct PerfOverlayBounds {
    controls: [f64; 4],
}

#[derive(Clone, Copy, Deserialize)]
#[serde(rename_all = "camelCase")]
struct ChatOverlayBounds {
    panel: [f64; 4],
}

#[derive(Clone, Copy, Deserialize)]
#[serde(rename_all = "camelCase")]
struct SnackOverlayBounds {
    area: [f64; 4],
}

#[tauri::command]
// 命令:获取当前全部设置
fn get_settings(state: State<'_, AppState>) -> AppSettings {
    state.settings.lock().unwrap().clone()
}

#[tauri::command]
// 命令:获取全部猫种(内置+定制)
fn get_cats() -> Vec<CatSkinConfig> {
    all_cats()
}

#[tauri::command]
// 命令:查询当前是否检测到游戏运行
fn get_game_active() -> bool {
    game_detect::is_game_active()
}

#[tauri::command]
// 命令:生成 MCP 客户端配置 JSON
fn get_mcp_config(state: State<'_, AppState>) -> String {
    let port = state.settings.lock().unwrap().mcp_port;
    let exe = std::env::current_exe()
        .map(|p| p.to_string_lossy().to_string())
        .unwrap_or_else(|_| "OkmCat.exe".to_string());
    serde_json::to_string_pretty(&serde_json::json!({
        "mcpServers": {
            "okmcat": {
                "command": exe,
                "args": ["--mcp"],
                "url": format!("http://127.0.0.1:{}/mcp", port)
            }
        }
    }))
    .unwrap_or_default()
}

#[tauri::command]
// 命令:应用设置补丁并广播/落盘/联动窗口
fn update_settings(app: AppHandle, state: State<'_, AppState>, mut patch: AppSettings) -> AppSettings {
    patch.scale = patch.scale.clamp(0.20, 1.50);
    let clean_breed = sanitize_cat_id(&patch.cat_breed);
    patch.cat_breed = if cat_exists(&clean_breed) {
        clean_breed
    } else {
        "okcat".to_string()
    };
    if patch.mcp_port == 0 {
        patch.mcp_port = 27420;
    }
    if patch.obs_port == 0 {
        patch.obs_port = 27421;
    }
    if !patch.obs_enabled {
        patch.obs_hide_pet = false;
    }
    patch.keyboard_layout = normalize_keyboard_layout(&patch.keyboard_layout);
    patch.keyboard_orientation = normalize_keyboard_orientation(&patch.keyboard_orientation);
    patch.tail_key_mode = normalize_tail_key_mode(&patch.tail_key_mode);
    patch.tail_key_ids = normalize_tail_key_ids(&patch.tail_key_ids);
    patch.render_mode = config::normalize_render_mode(&patch.render_mode);
    patch.collar_color = config::normalize_collar_color(&patch.collar_color);
    patch.headphone_mode = config::normalize_headphone_mode(&patch.headphone_mode);

    let (prev_autostart, prev_scale, prev_layout, prev_obs_hide) = {
        let s = state.settings.lock().unwrap();
        (
            s.autostart,
            s.scale,
            s.keyboard_layout.clone(),
            s.obs_enabled && s.obs_hide_pet,
        )
    };
    if patch.autostart != prev_autostart {
        let _ = set_windows_autostart(patch.autostart);
    }

    state.mcp_enabled.store(patch.mcp_enabled, Ordering::Relaxed);
    obs::sync_obs_server(&app, patch.obs_enabled, patch.obs_port);

    let next_obs_hide = patch.obs_enabled && patch.obs_hide_pet;
    if next_obs_hide != prev_obs_hide && !state.paused_guard.load(Ordering::Relaxed) {
        set_pet_visible(&app, !next_obs_hide);
    }

    let size_changed = (patch.scale - prev_scale).abs() > 0.005 || patch.keyboard_layout != prev_layout;
    set_pet_always_on_top(&app, patch.always_on_top);
    if let Some(win) = app.get_webview_window("main") {
        if size_changed {
            if let Some((nx, ny)) =
                resize_window_anchored_bottom_right(&win, &patch.keyboard_layout, patch.scale)
            {
                patch.x = Some(nx);
                patch.y = Some(ny);
            }
        }
    }

    {
        let mut s = state.settings.lock().unwrap();
        #[cfg(target_os = "macos")]
        {
            patch.display_id = s.display_id.clone();
            if patch.display_id.is_some() || !size_changed {
                patch.x = s.x;
                patch.y = s.y;
            }
        }
        #[cfg(windows)]
        {
            patch.windows_display_id = s.windows_display_id.clone();
            if !size_changed {
                patch.x = s.x;
                patch.y = s.y;
            }
        }
        *s = patch.clone();
        save_settings(&s);
    }
    let _ = app.emit("okm-settings", patch.clone());
    if size_changed {
        reposition_context_menu_if_open(&app);
    }
    patch
}

const SIDE_MENU_LOGICAL_W: f64 = 266.0;

// 计算右键菜单窗口的弹出位置(贴宠物侧边)
fn compute_side_menu_pos(
    pet_rect: (i32, i32, i32, i32),
    work_area: (i32, i32, i32, i32),
    menu_size: (i32, i32),
    gap: i32,
    pad: i32,
) -> (i32, i32) {
    let (px, py, pw, ph) = pet_rect;
    let (wx, wy, ww, wh) = work_area;
    let (mw, mh) = menu_size;

    let min_x = wx + pad;
    let max_x = (wx + ww - mw - pad).max(min_x);
    let min_y = wy + pad;
    let max_y = (wy + wh - mh - pad).max(min_y);

    let space_left = (px - gap) - min_x;
    let space_right = (wx + ww - pad) - (px + pw + gap);

    if space_left >= mw {
        let mx = px - mw - gap;
        let my = (py + ph - mh).clamp(min_y, max_y);
        return (mx.clamp(min_x, max_x), my);
    }
    if space_right >= mw {
        let mx = px + pw + gap;
        let my = (py + ph - mh).clamp(min_y, max_y);
        return (mx.clamp(min_x, max_x), my);
    }

    let space_above = (py - gap) - min_y;
    if space_above >= mh {
        let mx = (px + (pw - mw) / 2).clamp(min_x, max_x);
        let my = (py - mh - gap).clamp(min_y, max_y);
        return (mx, my);
    }

    let mx = if space_left >= space_right { min_x } else { max_x };
    let my = (py + ph - mh).clamp(min_y, max_y);
    (mx, my)
}

// 获取宠物窗口矩形与所在显示器信息
fn current_pet_rect_and_monitor(app: &AppHandle) -> Option<((i32, i32, i32, i32), (i32, i32, i32, i32), f64)> {
    let main_win = app.get_webview_window("main")?;
    let sf = main_win.scale_factor().unwrap_or(1.0);

    #[cfg(windows)]
    let pet_rect = if win_needs_win7_ulw() {
        win7_layered::get_rect().map(|(x, y, w, h)| (x, y, w as i32, h as i32))
    } else {
        match (main_win.outer_position().ok(), main_win.outer_size().ok()) {
            (Some(p), Some(sz)) => Some((p.x, p.y, sz.width as i32, sz.height as i32)),
            _ => None,
        }
    };
    #[cfg(not(windows))]
    let pet_rect = match (main_win.outer_position().ok(), main_win.outer_size().ok()) {
        (Some(p), Some(sz)) => Some((p.x, p.y, sz.width as i32, sz.height as i32)),
        _ => None,
    };

    let pet_rect = pet_rect?;
    let monitor = main_win
        .current_monitor()
        .ok()
        .flatten()
        .or_else(|| main_win.primary_monitor().ok().flatten());

    let work_area = if let Some(mon) = monitor {
        let mp = mon.position();
        let ms = mon.size();
        let taskbar_margin = (46.0 * sf).round() as i32;
        (mp.x, mp.y, ms.width as i32, (ms.height as i32 - taskbar_margin).max(320))
    } else {
        (0, 0, (1920.0 * sf).round() as i32, (1030.0 * sf).round() as i32)
    };

    Some((pet_rect, work_area, sf))
}

// 计算侧边菜单的几何位置
fn side_menu_geometry(app: &AppHandle) -> Option<(i32, i32, f64, f64)> {
    let (pet_rect, work_area, sf) = current_pet_rect_and_monitor(app)?;
    let mon_logical_h = work_area.3 as f64 / sf.max(0.5);
    let menu_logical_h = (mon_logical_h - 24.0).clamp(360.0, 648.0);
    let mw = (SIDE_MENU_LOGICAL_W * sf).round() as i32;
    let mh = (menu_logical_h * sf).round() as i32;
    let gap = (10.0 * sf).round() as i32;
    let pad = (10.0 * sf).round() as i32;
    let (mx, my) = compute_side_menu_pos(pet_rect, work_area, (mw, mh), gap, pad);
    Some((mx, my, SIDE_MENU_LOGICAL_W, menu_logical_h))
}

// 若菜单开着则随宠物移动重新定位
fn reposition_context_menu_if_open(app: &AppHandle) {
    let Some(menu_win) = app.get_webview_window("menu") else {
        return;
    };
    if !menu_win.is_visible().unwrap_or(false) {
        return;
    }
    if let Some((mx, my, lw, lh)) = side_menu_geometry(app) {
        let _ = menu_win.set_size(Size::Logical(LogicalSize::new(lw, lh)));
        let _ = menu_win.set_position(PhysicalPosition::new(mx, my));
    }
}

#[cfg(windows)]
// Windows:给菜单窗口应用亚克力模糊背景
fn win_apply_menu_blur(win: &tauri::WebviewWindow) {
    use std::ffi::c_void;
    #[repr(C)]
    struct AccentPolicy {
        accent_state: u32,
        accent_flags: u32,
        gradient_color: u32,
        animation_id: u32,
    }
    #[repr(C)]
    struct WindowCompositionAttribData {
        attrib: u32,
        pv_data: *mut c_void,
        cb_data: u32,
    }
    type SetWcaFn = unsafe extern "system" fn(*mut c_void, *mut WindowCompositionAttribData) -> i32;
    #[link(name = "kernel32")]
    extern "system" {
        fn GetModuleHandleA(name: *const u8) -> *mut c_void;
        fn GetProcAddress(module: *mut c_void, name: *const u8) -> *mut c_void;
    }
    const WCA_ACCENT_POLICY: u32 = 19;
    const ACCENT_ENABLE_ACRYLICBLURBEHIND: u32 = 4;
    let Ok(hwnd) = win.hwnd() else {
        return;
    };
    unsafe {
        let user32 = GetModuleHandleA(b"user32.dll\0".as_ptr());
        if user32.is_null() {
            return;
        }
        let proc = GetProcAddress(user32, b"SetWindowCompositionAttribute\0".as_ptr());
        if proc.is_null() {
            return;
        }
        let set_wca: SetWcaFn = std::mem::transmute(proc);
        let mut accent = AccentPolicy {
            accent_state: ACCENT_ENABLE_ACRYLICBLURBEHIND,
            accent_flags: 2,
            gradient_color: 0x99F2_EAE2,
            animation_id: 0,
        };
        let mut data = WindowCompositionAttribData {
            attrib: WCA_ACCENT_POLICY,
            pv_data: &mut accent as *mut _ as *mut c_void,
            cb_data: std::mem::size_of::<AccentPolicy>() as u32,
        };
        set_wca(hwnd.0 as *mut c_void, &mut data);
    }
}

#[cfg(windows)]
// Windows:检查菜单窗口是否仍持有焦点
fn win_is_menu_still_focused(menu_win: &tauri::WebviewWindow) -> bool {
    use windows_sys::Win32::UI::WindowsAndMessaging::{GetForegroundWindow, IsChild};
    let Ok(raw_hwnd) = menu_win.hwnd() else {
        return false;
    };
    let menu_hwnd = raw_hwnd.0 as windows_sys::Win32::Foundation::HWND;
    if menu_hwnd.is_null() {
        return false;
    }
    let fg = unsafe { GetForegroundWindow() };
    if fg.is_null() {
        return false;
    }
    fg == menu_hwnd || unsafe { IsChild(menu_hwnd, fg) != 0 }
}

#[tauri::command]
// 命令:打开右键菜单窗口
async fn open_context_menu(app: AppHandle) -> Result<(), String> {
    let Some((mx, my, lw, lh)) = side_menu_geometry(&app) else {
        return Err("side_menu_geometry returned None".into());
    };

    struct ResetFlag(Arc<AtomicBool>);
    impl Drop for ResetFlag {
        fn drop(&mut self) {
            self.0.store(false, Ordering::Release);
        }
    }

    let menu_win = if let Some(existing) = app.get_webview_window("menu") {
        existing
    } else {
        let creating_flag = app.state::<AppState>().menu_creating.clone();
        if creating_flag
            .compare_exchange(false, true, Ordering::AcqRel, Ordering::Acquire)
            .is_err()
        {
            return Ok(());
        }
        let _reset_guard = ResetFlag(creating_flag);

        if let Some(existing) = app.get_webview_window("menu") {
            existing
        } else {
            #[cfg(windows)]
            let use_transparent = !win_needs_win7_ulw();
            #[cfg(not(windows))]
            let use_transparent = true;

            let created = match tauri::WebviewWindowBuilder::new(
                &app,
                "menu",
                tauri::WebviewUrl::App("menu.html".into()),
            )
            .title("OkmCat Menu")
            .inner_size(lw, lh)
            .decorations(false)
            .resizable(false)
            .transparent(use_transparent)
            .shadow(false)
            .always_on_top(true)
            .skip_taskbar(true)
            .visible(false)
            .additional_browser_args("--autoplay-policy=no-user-gesture-required")
            .build()
            {
                Ok(w) => w,
                Err(err) => {
                    eprintln!("[okmcat] open_context_menu: failed to build menu window: {err}");
                    return Err(err.to_string());
                }
            };
            #[cfg(windows)]
            win_apply_menu_blur(&created);

            let app_ev = app.clone();
            created.on_window_event(move |event| match event {
                tauri::WindowEvent::Focused(false) => {
                    let state = app_ev.state::<AppState>();
                    let elapsed = state.menu_opened_at.lock().unwrap().elapsed();
                    if elapsed >= Duration::from_millis(360) {
                        if let Some(w) = app_ev.get_webview_window("menu") {
                            #[cfg(windows)]
                            if win_is_menu_still_focused(&w) {
                                return;
                            }
                            let _ = w.hide();
                        }
                        state.menu_open.store(false, Ordering::Relaxed);
                    }
                }
                tauri::WindowEvent::CloseRequested { api, .. } => {
                    api.prevent_close();
                    if let Some(w) = app_ev.get_webview_window("menu") {
                        let _ = w.hide();
                    }
                    app_ev
                        .state::<AppState>()
                        .menu_open
                        .store(false, Ordering::Relaxed);
                }
                _ => {}
            });
            created
        }
    };

    let state = app.state::<AppState>();
    *state.menu_opened_at.lock().unwrap() = Instant::now();
    state.menu_open.store(true, Ordering::Relaxed);

    let _ = menu_win.set_size(Size::Logical(LogicalSize::new(lw, lh)));
    let _ = menu_win.set_position(PhysicalPosition::new(mx, my));
    let _ = menu_win.set_always_on_top(true);
    let _ = menu_win.show();
    let _ = menu_win.set_focus();
    let _ = app.emit("okm-menu-opened", ());
    Ok(())
}

#[tauri::command]
// 命令:关闭右键菜单窗口
fn close_context_menu(app: AppHandle) {
    if let Some(menu_win) = app.get_webview_window("menu") {
        let _ = menu_win.hide();
    }
    app.state::<AppState>()
        .menu_open
        .store(false, Ordering::Relaxed);
}

#[tauri::command]
// 命令:从菜单进入尾巴选键模式
fn open_tail_picker_from_menu(app: AppHandle) {
    close_context_menu(app.clone());
    set_pet_visible(&app, true);
    let _ = app.emit("okm-open-tail-picker", ());
}

#[tauri::command]
// 命令:缩放预览(拖动滑块时实时预览)
fn preview_scale(app: AppHandle, scale: f64) {
    let clamped = scale.clamp(0.20, 1.50);
    let _ = app.emit("okm-scale-preview", clamped);
}

#[tauri::command]
// 命令:获取 OBS 透明源地址
fn get_obs_url(state: State<'_, AppState>) -> String {
    let port = state.settings.lock().unwrap().obs_port;
    obs::obs_url(port)
}

#[tauri::command]
// 命令:同步菜单开合状态(交互区域控制)
fn set_menu_open(state: State<'_, AppState>, open: bool) {
    state.menu_open.store(open, Ordering::Relaxed);
}

#[tauri::command]
// 命令:上报尾巴选键可点击区域
fn set_tail_picker_bounds(state: State<'_, AppState>, bounds: Option<TailPickerBounds>) {
    *state.tail_picker_bounds.lock().unwrap() = bounds;
}

#[tauri::command]
// 命令:上报钢琴面板可点击区域
fn set_perf_overlay_bounds(state: State<'_, AppState>, bounds: Option<PerfOverlayBounds>) {
    *state.perf_overlay_bounds.lock().unwrap() = bounds;
}

#[tauri::command]
// 命令:上报聊天面板可点击区域
fn set_chat_overlay_bounds(state: State<'_, AppState>, bounds: Option<ChatOverlayBounds>) {
    *state.chat_overlay_bounds.lock().unwrap() = bounds;
}

#[tauri::command]
// 命令:上报福袋可点击区域
fn set_snack_overlay_bounds(state: State<'_, AppState>, bounds: Option<SnackOverlayBounds>) {
    *state.snack_overlay_bounds.lock().unwrap() = bounds;
}

#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
struct AuthStatus {
    logged_in: bool,
    user: Option<String>,
}

// 本地账号密码加盐哈希
fn hash_pass(user: &str, pass: &str) -> String {
    let salt = format!("okmcat-auth:{}:", user);
    let mut h: u64 = 0xcbf29ce484222325;
    for round in 0u32..8 {
        for b in salt
            .as_bytes()
            .iter()
            .chain(pass.as_bytes())
            .chain(round.to_le_bytes().iter())
        {
            h ^= *b as u64;
            h = h.wrapping_mul(0x100000001b3);
        }
    }
    format!("{:016x}", h)
}

#[tauri::command]
// 命令:查询登录状态
fn auth_status(state: State<'_, AppState>) -> AuthStatus {
    let s = state.settings.lock().unwrap();
    AuthStatus {
        logged_in: s.auth_logged_in,
        user: s.auth_user.clone(),
    }
}

#[tauri::command]
// 命令:本地账号注册
fn auth_register(
    app: AppHandle,
    state: State<'_, AppState>,
    user: String,
    pass: String,
) -> Result<(), String> {
    let user = user.trim().to_string();
    if user.len() < 2 {
        return Err("用户名至少 2 个字符".into());
    }
    if pass.len() < 4 {
        return Err("密码至少 4 位".into());
    }
    let mut s = state.settings.lock().unwrap();
    if s.auth_user.is_some() {
        return Err("本机已注册过账号，请直接登录".into());
    }
    s.auth_pass_hash = Some(hash_pass(&user, &pass));
    s.auth_user = Some(user.clone());
    s.auth_logged_in = true;
    let snapshot = s.clone();
    drop(s);
    config::save_settings(&snapshot);
    let _ = app.emit("okm-settings", snapshot);
    Ok(())
}

#[tauri::command]
// 命令:本地账号登录
fn auth_login(
    app: AppHandle,
    state: State<'_, AppState>,
    user: String,
    pass: String,
) -> Result<(), String> {
    let user = user.trim().to_string();
    let mut s = state.settings.lock().unwrap();
    let ok = match (&s.auth_user, &s.auth_pass_hash) {
        (Some(u), Some(h)) => *u == user && *h == hash_pass(u, &pass),
        _ => false,
    };
    if !ok {
        return Err("用户名或密码错误，或未注册".into());
    }
    s.auth_logged_in = true;
    let snapshot = s.clone();
    drop(s);
    config::save_settings(&snapshot);
    let _ = app.emit("okm-settings", snapshot);
    Ok(())
}

#[tauri::command]
// 命令:退出登录
fn auth_logout(app: AppHandle, state: State<'_, AppState>) -> Result<(), String> {
    let mut s = state.settings.lock().unwrap();
    s.auth_logged_in = false;
    s.auth_cookie = None;
    let snapshot = s.clone();
    drop(s);
    config::save_settings(&snapshot);
    let _ = app.emit("okm-settings", snapshot);
    Ok(())
}

const OKM_AUTH_API: &str = "http://47.106.10.3/wp-content/themes/modown/action/login.php";

// URL 编码表单字段
fn urlenc(s: &str) -> String {
    let mut out = String::new();
    for b in s.as_bytes() {
        match *b {
            b'A'..=b'Z' | b'a'..=b'z' | b'0'..=b'9' | b'-' | b'_' | b'.' | b'~' => {
                out.push(*b as char)
            }
            _ => out.push_str(&format!("%{:02X}", b)),
        }
    }
    out
}

// 发起 HTTP 表单 POST 并返回响应体
fn http_post_form(url: &str, form: &[(&str, &str)]) -> Result<String, String> {
    http_post_form_full(url, form, None).map(|(_, body)| body)
}

// 发起 HTTP 表单 POST,同时返回 Set-Cookie 与响应体
fn http_post_form_full(
    url: &str,
    form: &[(&str, &str)],
    cookie: Option<&str>,
) -> Result<(Vec<String>, String), String> {
    let rest = url.strip_prefix("http://").ok_or("仅支持 http 接口")?;
    let (host, path) = match rest.find('/') {
        Some(i) => (&rest[..i], &rest[i..]),
        None => (rest, "/"),
    };
    let body = form
        .iter()
        .map(|(k, v)| format!("{}={}", urlenc(k), urlenc(v)))
        .collect::<Vec<_>>()
        .join("&");
    let mut stream = TcpStream::connect((host, 80))
        .map_err(|e| format!("无法连接账号服务器：{e}"))?;
    stream
        .set_read_timeout(Some(Duration::from_secs(12)))
        .ok();
    stream
        .set_write_timeout(Some(Duration::from_secs(12)))
        .ok();
    let cookie_header = match cookie {
        Some(c) if !c.is_empty() => format!("Cookie: {c}\r\n"),
        _ => String::new(),
    };
    let req = format!(
        "POST {path} HTTP/1.0\r\nHost: {host}\r\nContent-Type: application/x-www-form-urlencoded\r\nContent-Length: {}\r\n{cookie_header}Connection: close\r\n\r\n{body}",
        body.len()
    );
    stream
        .write_all(req.as_bytes())
        .map_err(|e| format!("发送请求失败：{e}"))?;
    let mut buf = Vec::new();
    stream
        .read_to_end(&mut buf)
        .map_err(|e| format!("读取响应失败：{e}"))?;
    let resp = String::from_utf8_lossy(&buf);
    let mut set_cookies: Vec<String> = Vec::new();
    let head = resp.split("\r\n\r\n").next().unwrap_or("");
    for line in head.lines() {
        let lower = line.to_ascii_lowercase();
        if let Some(rest) = lower.strip_prefix("set-cookie:") {
            let raw = line[line.len() - rest.len()..].trim();
            let pair = raw.split(';').next().unwrap_or("").trim();
            if !pair.is_empty() {
                set_cookies.push(pair.to_string());
            }
        }
    }
    let body = resp.split("\r\n\r\n").nth(1).unwrap_or("").to_string();
    Ok((set_cookies, body))
}

// ===== 国内服务器自签名证书锁定的 HTTPS 客户端(shop.php 等加密接口) =====
// 服务器证书为自签名(CN=47.106.10.3),公网 CA 无法验签,
// 这里采用「证书锁定」:只信任内嵌的这一张证书,其余一律拒绝。
const OKM_SERVER_CERT_B64: &str = "MIIDVDCCAjygAwIBAgIUOVb863gBHkRPljtADZiLhcLB+lswDQYJKoZIhvcNAQELBQAwMTEUMBIGA1UEAwwLNDcuMTA2LjEwLjMxDDAKBgNVBAoMA1hDTTELMAkGA1UEBhMCQ04wHhcNMjYxMjA5MDI0MzI5WhcNMzYxMjA2MDI0MzI5WjAxMRQwEgYDVQQDDAs0Ny4xMDYuMTAuMzEMMAoGA1UECgwDWENNMQswCQYDVQQGEwJDTjCCASIwDQYJKoZIhvcNAQEBBQADggEPADCCAQoCggEBAOECwtHE4aJd66XlhanlxVtOcSt9OnpiRJgFn4m1lB/7Rjk/NRX9R/N7wkAtFayjeSsI8LjR6f+73y+w24/ege5jGCtaR0q/fTELb0OB65kPu7NKRxADxclsqK0XvDxTEU+XhjQm9YgsgBMV6WkII4S5kI9ST88Q3LNWx8FjrCdjXIE6djStqJPokUNpJ8+qMEV/O5O/8W3wWlTUAP+fyaPcwqwibrhCDixMlK85J8A6dD6mxsjK1f7AJ3HpXQoYNEnEq6GMroEPsHIb/MZDEj0X7YsPfynErScAWsULvsVAm6As3H8SqvYpe8IUZ50FDjQocoPRrFS1GUtKLZezEaMCAwEAAaNkMGIwHQYDVR0OBBYEFKk1mXb/Op9F8sTl1mys8X2qjwBKMB8GA1UdIwQYMBaAFKk1mXb/Op9F8sTl1mys8X2qjwBKMA8GA1UdEwEB/wQFMAMBAf8wDwYDVR0RBAgwBocEL2oKAzANBgkqhkiG9w0BAQsFAAOCAQEAbB3FLk1a9kCbHtKuigNC2kV+wLoyoKB7c0sgkREBTWwOLEj19ssXp9/LyChNm9GkQ5XHweQXpwtRbleoe12ogMEWOG3koV+iXgatCuGFL0AAmKWnZ5BlOEL+mfURmZibaRyCmnpNjqslJRn2OMxHlJNbhJyKGRYrXuVhs072uYk+DiBR5kUHugCBDRLQGe9fhNLwgyESQlR/8Ckh814xrd5g5Rk/9X1l4kgBShOlUjvx1Cxii43Nm7FoUflnR1IeZiGev6NueC39aE1nSfaoJKy0nH3MR9gF0KBu+kKn+sdt2dAjhYzWdg0AK6ba9vBy0YN8st63E5+aVh/BANHAOQ==";

#[derive(Debug)]
struct PinnedCertVerifier {
    pinned: rustls::pki_types::CertificateDer<'static>,
}

impl rustls::client::danger::ServerCertVerifier for PinnedCertVerifier {
    fn verify_server_cert(
        &self,
        end_entity: &rustls::pki_types::CertificateDer<'_>,
        _intermediates: &[rustls::pki_types::CertificateDer<'_>],
        _server_name: &rustls::pki_types::ServerName<'_>,
        _ocsp_response: &[u8],
        _now: rustls::pki_types::UnixTime,
    ) -> Result<rustls::client::danger::ServerCertVerified, rustls::Error> {
        if end_entity.as_ref() == self.pinned.as_ref() {
            Ok(rustls::client::danger::ServerCertVerified::assertion())
        } else {
            Err(rustls::Error::General(
                "服务器证书与内置证书不一致,已拒绝连接".to_string(),
            ))
        }
    }
    fn verify_tls12_signature(
        &self,
        _message: &[u8],
        _cert: &rustls::pki_types::CertificateDer<'_>,
        _dss: &rustls::DigitallySignedStruct,
    ) -> Result<rustls::client::danger::HandshakeSignatureValid, rustls::Error> {
        Ok(rustls::client::danger::HandshakeSignatureValid::assertion())
    }
    fn verify_tls13_signature(
        &self,
        _message: &[u8],
        _cert: &rustls::pki_types::CertificateDer<'_>,
        _dss: &rustls::DigitallySignedStruct,
    ) -> Result<rustls::client::danger::HandshakeSignatureValid, rustls::Error> {
        Ok(rustls::client::danger::HandshakeSignatureValid::assertion())
    }
    fn supported_verify_schemes(&self) -> Vec<rustls::SignatureScheme> {
        vec![
            rustls::SignatureScheme::RSA_PKCS1_SHA256,
            rustls::SignatureScheme::RSA_PKCS1_SHA384,
            rustls::SignatureScheme::RSA_PKCS1_SHA512,
            rustls::SignatureScheme::ECDSA_NISTP256_SHA256,
            rustls::SignatureScheme::ECDSA_NISTP384_SHA384,
            rustls::SignatureScheme::ECDSA_NISTP521_SHA512,
            rustls::SignatureScheme::RSA_PSS_SHA256,
            rustls::SignatureScheme::RSA_PSS_SHA384,
            rustls::SignatureScheme::RSA_PSS_SHA512,
            rustls::SignatureScheme::ED25519,
        ]
    }
}

// 拆分 HTTP 原始响应为 (Set-Cookie 列表, 响应体)
fn split_http_response(resp: &str) -> (Vec<String>, String) {
    let mut set_cookies: Vec<String> = Vec::new();
    let head = resp.split("\r\n\r\n").next().unwrap_or("");
    for line in head.lines() {
        let lower = line.to_ascii_lowercase();
        if let Some(rest2) = lower.strip_prefix("set-cookie:") {
            let raw = line[line.len() - rest2.len()..].trim();
            let pair = raw.split(';').next().unwrap_or("").trim();
            if !pair.is_empty() {
                set_cookies.push(pair.to_string());
            }
        }
    }
    let body = resp.split("\r\n\r\n").nth(1).unwrap_or("").to_string();
    (set_cookies, body)
}

// 证书锁定的 HTTPS GET,同时返回 Set-Cookie 与响应体
fn https_get_full(url: &str, cookie: Option<&str>) -> Result<(Vec<String>, String), String> {
    use base64::Engine;
    let rest = url.strip_prefix("https://").ok_or("仅支持 https 接口")?;
    let (host, path) = match rest.find('/') {
        Some(i) => (&rest[..i], &rest[i..]),
        None => (rest, "/"),
    };
    let pinned_der = base64::engine::general_purpose::STANDARD
        .decode(OKM_SERVER_CERT_B64)
        .map_err(|e| format!("内置证书解码失败:{e}"))?;
    let provider = rustls::crypto::ring::default_provider();
    let cfg = rustls::ClientConfig::builder_with_provider(provider.into())
        .with_safe_default_protocol_versions()
        .map_err(|e| format!("TLS 版本配置失败:{e}"))?
        .dangerous()
        .with_custom_certificate_verifier(std::sync::Arc::new(PinnedCertVerifier {
            pinned: rustls::pki_types::CertificateDer::from(pinned_der),
        }))
        .with_no_client_auth();
    let server_name = rustls::pki_types::ServerName::try_from(host.to_string())
        .map_err(|_| format!("非法服务器名:{host}"))?;
    let conn =
        rustls::ClientConnection::new(std::sync::Arc::new(cfg), server_name)
            .map_err(|e| format!("TLS 握手初始化失败:{e}"))?;
    let sock = TcpStream::connect((host, 443)).map_err(|e| format!("无法连接商城服务器:{e}"))?;
    sock.set_read_timeout(Some(Duration::from_secs(15))).ok();
    sock.set_write_timeout(Some(Duration::from_secs(15))).ok();
    let mut stream = rustls::StreamOwned::new(conn, sock);
    let cookie_header = match cookie {
        Some(c) if !c.is_empty() => format!("Cookie: {c}\r\n"),
        _ => String::new(),
    };
    let req = format!("GET {path} HTTP/1.0\r\nHost: {host}\r\n{cookie_header}Connection: close\r\n\r\n");
    stream
        .write_all(req.as_bytes())
        .map_err(|e| format!("发送请求失败:{e}"))?;
    let mut buf = Vec::new();
    stream
        .read_to_end(&mut buf)
        .map_err(|e| format!("读取响应失败:{e}"))?;
    let resp = String::from_utf8_lossy(&buf);
    Ok(split_http_response(&resp))
}

// 合并新旧 Cookie(保持登录态续期)
fn merge_cookies(existing: Option<&str>, new_pairs: &[String]) -> Option<String> {
    let mut map: Vec<(String, String)> = Vec::new();
    if let Some(cur) = existing {
        for part in cur.split(';') {
            let p = part.trim();
            if let Some(eq) = p.find('=') {
                map.push((p[..eq].trim().to_string(), p[eq + 1..].trim().to_string()));
            }
        }
    }
    for pair in new_pairs {
        if let Some(eq) = pair.find('=') {
            let name = pair[..eq].trim().to_string();
            let value = pair[eq + 1..].trim().to_string();
            if let Some(slot) = map.iter_mut().find(|(n, _)| *n == name) {
                slot.1 = value;
            } else {
                map.push((name, value));
            }
        }
    }
    if map.is_empty() {
        None
    } else {
        Some(
            map.iter()
                .map(|(n, v)| format!("{n}={v}"))
                .collect::<Vec<_>>()
                .join("; "),
        )
    }
}

// 去除 HTML 标签取纯文本
fn strip_html(s: &str) -> String {
    let mut out = String::new();
    let mut in_tag = false;
    for c in s.chars() {
        match c {
            '<' => in_tag = true,
            '>' => in_tag = false,
            _ => {
                if !in_tag {
                    out.push(c);
                }
            }
        }
    }
    let t = out.trim().to_string();
    if t.is_empty() {
        "操作失败，请稍后再试".into()
    } else {
        t
    }
}

const OKM_STAT_API: &str = "http://47.106.10.3/okmcat/api.php?action=stat";
const OKM_SHOP_API: &str = "https://47.106.10.3/okmcat/shop.php?action=my";
const OKM_SYNC_API: &str = "http://47.106.10.3/okmcat/api.php?action=sync";
const OKM_PULL_API: &str = "http://47.106.10.3/okmcat/api.php?action=pull";

// 从 JSON 响应中提取 msg 字段
fn json_msg(body: &str) -> String {
    if let Some(i) = body.find("\"msg\"") {
        let rest = &body[i + 5..];
        if let Some(q1) = rest.find('"') {
            let rest2 = &rest[q1 + 1..];
            if let Some(q2) = rest2.find('"') {
                let msg = &rest2[..q2];
                if !msg.is_empty() {
                    return msg.to_string();
                }
            }
        }
    }
    "上报失败，请稍后再试".into()
}

#[tauri::command]
// 命令:上报累计统计到服务器(带登录 Cookie)
async fn report_stats(
    app: AppHandle,
    typed: u64,
    songs: u64,
    candy: u64,
    food: u64,
    fed: u64,
    fed_candy: u64,
) -> Result<(), String> {
    tauri::async_runtime::spawn_blocking(move || {
        let cookie = {
            let state = app.state::<AppState>();
            let s = state.settings.lock().unwrap();
            if !s.auth_logged_in {
                return Err("未登录".to_string());
            }
            s.auth_cookie.clone().ok_or_else(|| "登录状态已过期".to_string())?
        };
        let typed_s = typed.to_string();
        let songs_s = songs.to_string();
        let candy_s = candy.to_string();
        let food_s = food.to_string();
        let fed_s = fed.to_string();
        let fed_candy_s = fed_candy.to_string();
        let ts_s = std::time::SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH)
            .map(|d| d.as_secs().to_string())
            .unwrap_or_default();
        let (set_cookies, body) = http_post_form_full(
            OKM_STAT_API,
            &[
                ("typed", typed_s.as_str()),
                ("songs", songs_s.as_str()),
                ("candy", candy_s.as_str()),
                ("food", food_s.as_str()),
                ("fed", fed_s.as_str()),
                ("fed_candy", fed_candy_s.as_str()),
                ("ts", ts_s.as_str()),
            ],
            Some(&cookie),
        )?;
        if !set_cookies.is_empty() {
            let merged = merge_cookies(Some(&cookie), &set_cookies);
            let state = app.state::<AppState>();
            let mut s = state.settings.lock().unwrap();
            s.auth_cookie = merged;
            let snapshot = s.clone();
            drop(s);
            config::save_settings(&snapshot);
        }
        if body.contains("\"ok\":true") {
            Ok(())
        } else {
            Err(json_msg(&body))
        }
    })
    .await
    .map_err(|e| e.to_string())?
}

// 商城已购皮肤同步结果
#[derive(Debug, Clone, serde::Serialize)]
pub struct ShopSyncResult {
    pub added: u32,
    pub updated: u32,
}

#[tauri::command]
// 命令:启动时拉取商城已购皮肤并写入本地自定义皮肤(需登录)
async fn sync_shop_skins(app: AppHandle) -> Result<ShopSyncResult, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let cookie = {
            let state = app.state::<AppState>();
            let s = state.settings.lock().unwrap();
            if !s.auth_logged_in {
                return Err("未登录".to_string());
            }
            s.auth_cookie.clone().ok_or_else(|| "登录状态已过期".to_string())?
        };
        let (set_cookies, body) = https_get_full(OKM_SHOP_API, Some(&cookie))?;
        if !set_cookies.is_empty() {
            let merged = merge_cookies(Some(&cookie), &set_cookies);
            let state = app.state::<AppState>();
            let mut s = state.settings.lock().unwrap();
            s.auth_cookie = merged;
            let snapshot = s.clone();
            drop(s);
            config::save_settings(&snapshot);
        }
        #[derive(Debug, serde::Deserialize)]
        struct ShopMyResponse {
            ok: bool,
            #[serde(default)]
            skins: Vec<crate::cats::CatSkinConfig>,
            msg: Option<String>,
        }
        let resp: ShopMyResponse =
            serde_json::from_str(&body).map_err(|e| format!("解析已购皮肤列表失败:{e}"))?;
        if !resp.ok {
            return Err(resp.msg.unwrap_or_else(|| "获取已购皮肤失败".to_string()));
        }
        let mut added = 0u32;
        let mut updated = 0u32;
        for skin in resp.skins {
            let id = crate::cats::sanitize_cat_id(&skin.id);
            let is_new = !crate::cats::cat_exists(&id);
            let mut cat = skin;
            cat.id = id;
            cat.builtin = false;
            crate::cats::upsert_custom_cat(cat)?;
            if is_new {
                added += 1;
            } else {
                updated += 1;
            }
        }
        if added + updated > 0 {
            let cats = crate::cats::all_cats();
            let _ = app.emit("okm-cats", cats);
        }
        Ok(ShopSyncResult { added, updated })
    })
    .await
    .map_err(|e| e.to_string())?
}

#[tauri::command]
// 命令:同步个人配置与数据快照到用户中心
async fn report_pet_sync(
    app: AppHandle,
    typed_today: u64,
    typed_total: u64,
    candy: u64,
    food: u64,
    candy_earned: u64,
    food_earned: u64,
    fed_food: u64,
    fed_candy: u64,
    songs: u64,
    praises: u64,
) -> Result<(), String> {
    tauri::async_runtime::spawn_blocking(move || {
        let (cookie, cfg) = {
            let state = app.state::<AppState>();
            let s = state.settings.lock().unwrap();
            if !s.auth_logged_in {
                return Err("未登录".to_string());
            }
            (
                s.auth_cookie.clone().ok_or_else(|| "登录状态已过期".to_string())?,
                s.clone(),
            )
        };
        let v = |n: u64| n.to_string();
        let (typed_today_s, typed_total_s) = (v(typed_today), v(typed_total));
        let (candy_s, food_s) = (v(candy), v(food));
        let (candy_earned_s, food_earned_s) = (v(candy_earned), v(food_earned));
        let (fed_food_s, fed_candy_s) = (v(fed_food), v(fed_candy));
        let (songs_s, praises_s) = (v(songs), v(praises));
        let scale_s = format!("{:.2}", cfg.scale);
        let perf_s = if cfg.performance_mode { "1".to_string() } else { "0".to_string() };
        let ts_s = std::time::SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH)
            .map(|d| d.as_secs().to_string())
            .unwrap_or_default();
        let (set_cookies, body) = http_post_form_full(
            OKM_SYNC_API,
            &[
                ("typed_today", typed_today_s.as_str()),
                ("typed_total", typed_total_s.as_str()),
                ("candy", candy_s.as_str()),
                ("food", food_s.as_str()),
                ("candy_earned", candy_earned_s.as_str()),
                ("food_earned", food_earned_s.as_str()),
                ("fed_food", fed_food_s.as_str()),
                ("fed_candy", fed_candy_s.as_str()),
                ("songs", songs_s.as_str()),
                ("praises", praises_s.as_str()),
                ("cat_breed", cfg.cat_breed.as_str()),
                ("collar_color", cfg.collar_color.as_str()),
                ("pet_phrase", cfg.pet_phrase.as_str()),
                ("scale", scale_s.as_str()),
                ("render_mode", cfg.render_mode.as_str()),
                ("keyboard_layout", cfg.keyboard_layout.as_str()),
                ("keyboard_orientation", cfg.keyboard_orientation.as_str()),
                ("tail_key_mode", cfg.tail_key_mode.as_str()),
                ("headphone_mode", cfg.headphone_mode.as_str()),
                ("performance_mode", perf_s.as_str()),
                ("ts", ts_s.as_str()),
            ],
            Some(&cookie),
        )?;
        if !set_cookies.is_empty() {
            let merged = merge_cookies(Some(&cookie), &set_cookies);
            let state = app.state::<AppState>();
            let mut s = state.settings.lock().unwrap();
            s.auth_cookie = merged;
            let snapshot = s.clone();
            drop(s);
            config::save_settings(&snapshot);
        }
        if body.contains("\"ok\":true") {
            Ok(())
        } else {
            Err(json_msg(&body))
        }
    })
    .await
    .map_err(|e| e.to_string())?
}

#[tauri::command]
// 命令:拉取当前账号的云端配置与数据快照
async fn fetch_pet_sync(app: AppHandle) -> Result<String, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let cookie = {
            let state = app.state::<AppState>();
            let s = state.settings.lock().unwrap();
            if !s.auth_logged_in {
                return Err("未登录".to_string());
            }
            s.auth_cookie.clone().ok_or_else(|| "登录状态已过期".to_string())?
        };
        let (set_cookies, body) = http_post_form_full(OKM_PULL_API, &[], Some(&cookie))?;
        if !set_cookies.is_empty() {
            let merged = merge_cookies(Some(&cookie), &set_cookies);
            let state = app.state::<AppState>();
            let mut s = state.settings.lock().unwrap();
            s.auth_cookie = merged;
            let snapshot = s.clone();
            drop(s);
            config::save_settings(&snapshot);
        }
        Ok(body)
    })
    .await
    .map_err(|e| e.to_string())?
}

// 标记服务器登录成功并持久化 Cookie
fn mark_server_logged_in(app: &AppHandle, user: String, cookie: Option<String>) {
    let state = app.state::<AppState>();
    let mut s = state.settings.lock().unwrap();
    s.auth_user = Some(user);
    s.auth_logged_in = true;
    s.auth_cookie = cookie;
    let snapshot = s.clone();
    drop(s);
    config::save_settings(&snapshot);
    let _ = app.emit("okm-settings", snapshot);
}

#[tauri::command]
// 命令:服务器账号密码登录
async fn server_login(app: AppHandle, user: String, pass: String) -> Result<(), String> {
    tauri::async_runtime::spawn_blocking(move || {
        let (set_cookies, body) = http_post_form_full(
            OKM_AUTH_API,
            &[
                ("log", user.as_str()),
                ("pwd", pass.as_str()),
                ("cpt", ""),
                ("action", "mobantu_login"),
            ],
            None,
        )?;
        if body.trim() == "1" {
            let cookie = merge_cookies(None, &set_cookies);
            mark_server_logged_in(&app, user, cookie);
            Ok(())
        } else {
            Err(strip_html(&body))
        }
    })
    .await
    .map_err(|e| e.to_string())?
}

#[tauri::command]
// 命令:发送短信验证码
async fn server_send_sms(phone: String) -> Result<(), String> {
    tauri::async_runtime::spawn_blocking(move || {
        let body = http_post_form(
            OKM_AUTH_API,
            &[("action", "mobantu_captcha_sms"), ("mobile", phone.as_str())],
        )?;
        if body.trim() == "1" {
            Ok(())
        } else {
            Err(strip_html(&body))
        }
    })
    .await
    .map_err(|e| e.to_string())?
}

#[tauri::command]
// 命令:手机号验证码登录
async fn server_mobile_login(app: AppHandle, mobile: String, code: String) -> Result<(), String> {
    tauri::async_runtime::spawn_blocking(move || {
        let (set_cookies, body) = http_post_form_full(
            OKM_AUTH_API,
            &[
                ("mobile", mobile.as_str()),
                ("captcha", code.as_str()),
                ("action", "mobantu_mobile_login"),
            ],
            None,
        )?;
        if body.trim() == "1" {
            let cookie = merge_cookies(None, &set_cookies);
            mark_server_logged_in(&app, mobile, cookie);
            Ok(())
        } else {
            Err(strip_html(&body))
        }
    })
    .await
    .map_err(|e| e.to_string())?
}

#[tauri::command]
// 命令:服务器注册(手机+验证码)
async fn server_register(
    app: AppHandle,
    name: String,
    email: String,
    pass: String,
    phone: String,
    code: String,
    idcard: String,
) -> Result<(), String> {
    tauri::async_runtime::spawn_blocking(move || {
        let (set_cookies, body) = http_post_form_full(
            OKM_AUTH_API,
            &[
                ("user_register", name.as_str()),
                ("user_email", email.as_str()),
                ("password", pass.as_str()),
                ("captcha", ""),
                ("mobile", phone.as_str()),
                ("phone_code", code.as_str()),
                ("idcard", idcard.as_str()),
                ("action", "mobantu_register"),
            ],
            None,
        )?;
        if body.trim() == "1" {
            let cookie = merge_cookies(None, &set_cookies);
            mark_server_logged_in(&app, name, cookie);
            Ok(())
        } else {
            Err(strip_html(&body))
        }
    })
    .await
    .map_err(|e| e.to_string())?
}

#[tauri::command]
// 命令:保存尾巴选键结果
fn save_tail_picker_selection(
    app: AppHandle,
    state: State<'_, AppState>,
    key_ids: Vec<String>,
) -> Result<AppSettings, String> {
    let updated = {
        let mut settings = state.settings.lock().unwrap();
        let mut updated = settings.clone();
        updated.tail_key_mode = "custom".to_string();
        updated.tail_key_ids = normalize_tail_key_ids(&key_ids);
        try_save_settings(&updated).map_err(|error| format!("保存自定义尾巴按键失败: {error}"))?;
        *settings = updated.clone();
        updated
    };
    let _ = app.emit("okm-settings", updated.clone());
    Ok(updated)
}

#[tauri::command]
// 命令:标记宠物正在被拖拽
fn set_dragging(state: State<'_, AppState>, dragging: bool) {
    state.dragging.store(dragging, Ordering::Relaxed);
}

#[tauri::command]
// 命令:开始拖拽宠物窗口(系统级拖拽)
async fn start_pet_drag(app: AppHandle) -> bool {
    #[cfg(windows)]
    {
        use windows_sys::Win32::Foundation::POINT;
        use windows_sys::Win32::UI::Input::KeyboardAndMouse::{GetAsyncKeyState, VK_LBUTTON};
        use windows_sys::Win32::UI::WindowsAndMessaging::{
            GetCursorPos, GetSystemMetrics, SetWindowPos, SM_CXVIRTUALSCREEN, SM_CYVIRTUALSCREEN,
            SM_XVIRTUALSCREEN, SM_YVIRTUALSCREEN, SWP_NOACTIVATE, SWP_NOSIZE, SWP_NOZORDER,
        };

        let Some(win) = app.get_webview_window("main") else {
            return false;
        };
        let is_win7 = win_needs_win7_ulw();
        let hwnd_raw: isize = match win.hwnd() {
            Ok(h) => h.0 as isize,
            Err(_) => return false,
        };
        let (start_wx, start_wy, win_w, win_h) = if is_win7 {
            match win7_layered::get_rect() {
                Some((x, y, w, h)) => (x, y, w, h),
                None => return false,
            }
        } else {
            let Ok(pos) = win.outer_position() else {
                return false;
            };
            let Ok(sz) = win.outer_size() else {
                return false;
            };
            (pos.x, pos.y, sz.width as i32, sz.height as i32)
        };

        let mut start_pt = POINT { x: 0, y: 0 };
        if unsafe { GetCursorPos(&mut start_pt) } == 0 {
            return false;
        }
        let offset_x = start_pt.x - start_wx;
        let offset_y = start_pt.y - start_wy;

        let state = app.state::<AppState>();
        state.dragging.store(true, Ordering::Relaxed);
        let dragging_flag = state.dragging.clone();

        let _ = tauri::async_runtime::spawn_blocking(move || {
            let mut last_x = start_wx;
            let mut last_y = start_wy;
            let hwnd = hwnd_raw as windows_sys::Win32::Foundation::HWND;

            loop {
                let lbtn_down = unsafe { (GetAsyncKeyState(VK_LBUTTON as i32) as u16 & 0x8000) != 0 };
                if !lbtn_down {
                    break;
                }
                let mut pt = POINT { x: 0, y: 0 };
                if unsafe { GetCursorPos(&mut pt) } != 0 {
                    let (v_left, v_top, v_w, v_h) = unsafe {
                        (
                            GetSystemMetrics(SM_XVIRTUALSCREEN),
                            GetSystemMetrics(SM_YVIRTUALSCREEN),
                            GetSystemMetrics(SM_CXVIRTUALSCREEN),
                            GetSystemMetrics(SM_CYVIRTUALSCREEN),
                        )
                    };
                    let (nx, ny) = clamp_pet_drag_position(
                        pt.x - offset_x,
                        pt.y - offset_y,
                        win_w,
                        win_h,
                        v_left,
                        v_top,
                        v_w,
                        v_h,
                    );
                    if nx != last_x || ny != last_y {
                        last_x = nx;
                        last_y = ny;
                        if is_win7 {
                            win7_layered::set_position(nx, ny);
                            if win7_layered::is_overlay_active() {
                                unsafe {
                                    SetWindowPos(
                                        hwnd,
                                        std::ptr::null_mut(),
                                        nx,
                                        ny,
                                        0,
                                        0,
                                        SWP_NOSIZE | SWP_NOZORDER | SWP_NOACTIVATE,
                                    );
                                }
                            }
                        } else {
                            unsafe {
                                SetWindowPos(
                                    hwnd,
                                    std::ptr::null_mut(),
                                    nx,
                                    ny,
                                    0,
                                    0,
                                    SWP_NOSIZE | SWP_NOZORDER | SWP_NOACTIVATE,
                                );
                            }
                        }
                    }
                }
                std::thread::sleep(Duration::from_millis(8));
            }
            dragging_flag.store(false, Ordering::Relaxed);
        })
        .await;

        save_window_pos(app);
        true
    }
    #[cfg(not(windows))]
    {
        let _ = app;
        false
    }
}

#[tauri::command]
// 命令:同步更新横幅开合状态
fn set_update_banner_open(state: State<'_, AppState>, open: bool) {
    state.update_banner_open.store(open, Ordering::Relaxed);
}

#[tauri::command]
// 命令:获取应用版本号
fn get_app_version() -> String {
    updater::CURRENT_VERSION.to_string()
}

#[tauri::command]
// 命令:获取缓存的更新信息
fn get_cached_update_info() -> Option<updater::UpdateInfo> {
    updater::get_cached_update_info()
}

#[tauri::command]
// 命令:检查是否有新版本
async fn check_for_update() -> Result<updater::UpdateInfo, String> {
    tauri::async_runtime::spawn_blocking(updater::check_latest_update)
        .await
        .map_err(|e| format!("检查更新任务异常: {}", e))?
}

#[tauri::command]
// 命令:下载并安装更新
async fn install_update(app: AppHandle, info: updater::UpdateInfo) -> Result<(), String> {
    tauri::async_runtime::spawn_blocking(move || updater::perform_update_install(&app, info))
        .await
        .map_err(|e| format!("安装更新任务异常: {}", e))?
}

#[tauri::command]
// 命令:在浏览器打开下载页
fn open_release_page(url: String) {
    updater::open_url_in_browser(&url);
}

#[tauri::command]
#[cfg(windows)]
// 保存宠物窗口位置
fn save_window_pos(app: AppHandle) {
    if win_needs_win7_ulw() {
        if let Some((x, y, _, _)) = win7_layered::get_rect() {
            windows_display::remember_dragged_position(&app, PhysicalPosition::new(x, y));
        }
    } else if let Some(position) = app
        .get_webview_window("main")
        .and_then(|win| win.outer_position().ok())
    {
        windows_display::remember_dragged_position(&app, position);
    }
}

#[tauri::command]
#[cfg(target_os = "macos")]
fn save_window_pos(app: AppHandle) {
    let handle = app.clone();
    let _ = app.run_on_main_thread(move || {
        let Some(win) = handle.get_webview_window("main") else {
            return;
        };
        let Ok(position) = win.outer_position() else {
            return;
        };
        let state = handle.state::<AppState>();
        let unpinned = {
            let mut settings = state.settings.lock().unwrap();
            let unpinned = settings
                .display_id
                .as_deref()
                .is_some_and(|id| !macos_window::is_at_display_corner(&win, id));
            if unpinned {
                settings.display_id = None;
            }
            settings.x = Some(position.x);
            settings.y = Some(position.y);
            save_settings(&settings);
            unpinned.then(|| settings.clone())
        };
        if let Some(settings) = unpinned {
            let _ = macos_window::refresh_menu(&handle);
            let _ = handle.emit("okm-settings", settings);
        }
    });
}

#[tauri::command]
#[cfg(all(not(windows), not(target_os = "macos")))]
fn save_window_pos(app: AppHandle, state: State<'_, AppState>) {
    if let Some(win) = app.get_webview_window("main") {
        if let Ok(pos) = win.outer_position() {
            let mut s = state.settings.lock().unwrap();
            s.x = Some(pos.x);
            s.y = Some(pos.y);
            save_settings(&s);
        }
    }
}

#[tauri::command]
// 命令:重置宠物到右下角默认位置
fn reset_position(app: AppHandle) {
    reset_window_position(&app);
}

#[tauri::command]
// 命令:创建桌面快捷方式
fn create_desktop_shortcut() -> Result<String, String> {
    config::create_desktop_shortcut()
}

#[tauri::command]
// 命令:退出应用
fn quit_app(app: AppHandle) {
    shutdown_pet_windows();
    app.exit(0);
}

// 应用猫种切换并保存设置
pub fn apply_breed_and_save(app: &AppHandle, breed: &str) {
    let clean = sanitize_cat_id(breed);
    let normalized = if cat_exists(&clean) {
        clean
    } else {
        "okcat".to_string()
    };
    let state = app.state::<AppState>();
    let updated = {
        let mut s = state.settings.lock().unwrap();
        s.cat_breed = normalized;
        save_settings(&s);
        s.clone()
    };
    let _ = app.emit("okm-settings", updated);
}

// 重新加载设置并向全部窗口广播
pub fn reload_and_emit_all(app: &AppHandle) {
    let cats = all_cats();
    let state = app.state::<AppState>();

    let (disk_settings, size_changed, top_changed, display_changed) = {
        let mut s = state.settings.lock().unwrap();
        let disk_settings = load_settings();
        let sc = (s.scale - disk_settings.scale).abs() > 0.01
            || s.keyboard_layout != disk_settings.keyboard_layout;
        let tc = s.always_on_top != disk_settings.always_on_top;
        #[cfg(target_os = "macos")]
        let display_changed = s.display_id != disk_settings.display_id;
        #[cfg(windows)]
        let display_changed = s.windows_display_id != disk_settings.windows_display_id;
        #[cfg(all(not(windows), not(target_os = "macos")))]
        let display_changed = false;
        *s = disk_settings.clone();
        (disk_settings, sc, tc, display_changed)
    };
    state
        .mcp_enabled
        .store(disk_settings.mcp_enabled, Ordering::Relaxed);

    if top_changed {
        set_pet_always_on_top(app, disk_settings.always_on_top);
    }
    #[cfg(target_os = "macos")]
    if display_changed {
        let handle = app.clone();
        let _ = app.run_on_main_thread(move || {
            macos_window::restore_pinned_position(&handle);
            let _ = macos_window::refresh_menu(&handle);
        });
    }
    #[cfg(windows)]
    if display_changed {
        windows_display::refresh_placement(app);
    }
    #[cfg(all(not(windows), not(target_os = "macos")))]
    let _ = display_changed;
    if let Some(win) = app.get_webview_window("main") {
        if size_changed {
            let _ = resize_window_anchored_bottom_right(
                &win,
                &disk_settings.keyboard_layout,
                disk_settings.scale,
            );
        }
    }

    let _ = app.emit("okm-cats", cats);
    let _ = app.emit("okm-settings", disk_settings);
}

// 获取文件修改时间
fn file_mtime(path: &std::path::Path) -> Option<SystemTime> {
    std::fs::metadata(path).ok().and_then(|m| m.modified().ok())
}

// 监视设置/猫配置文件变化并热更新(供 MCP 修改后生效)
fn start_storage_watcher(app: AppHandle) {
    std::thread::spawn(move || {
        let c_path = cats_path();
        let s_path = config_path();
        let mut last_cats_m = file_mtime(&c_path);
        let mut last_settings_m = file_mtime(&s_path);

        loop {
            std::thread::sleep(Duration::from_millis(400));
            let cur_c = file_mtime(&c_path);
            let cur_s = file_mtime(&s_path);
            if cur_c != last_cats_m || cur_s != last_settings_m {
                last_cats_m = cur_c;
                last_settings_m = cur_s;
                reload_and_emit_all(&app);
            }
        }
    });
}

// 应用缩放并保存
pub fn apply_scale_and_save(app: &AppHandle, scale: f64) {
    let clamped = scale.clamp(0.20, 1.50);
    let state = app.state::<AppState>();
    let layout = { state.settings.lock().unwrap().keyboard_layout.clone() };
    let new_pos = app
        .get_webview_window("main")
        .and_then(|win| resize_window_anchored_bottom_right(&win, &layout, clamped));
    let updated = {
        let mut s = state.settings.lock().unwrap();
        s.scale = clamped;
        if let Some((nx, ny)) = new_pos {
            s.x = Some(nx);
            s.y = Some(ny);
        }
        save_settings(&s);
        s.clone()
    };
    let _ = app.emit("okm-settings", updated);
}

pub fn apply_keyboard_layout_and_save(app: &AppHandle, layout: &str) {
    let normalized = normalize_keyboard_layout(layout);
    let state = app.state::<AppState>();
    let cur_scale = { state.settings.lock().unwrap().scale };
    let new_pos = app
        .get_webview_window("main")
        .and_then(|win| resize_window_anchored_bottom_right(&win, &normalized, cur_scale));
    let updated = {
        let mut s = state.settings.lock().unwrap();
        s.keyboard_layout = normalized;
        if let Some((nx, ny)) = new_pos {
            s.x = Some(nx);
            s.y = Some(ny);
        }
        save_settings(&s);
        s.clone()
    };
    let _ = app.emit("okm-settings", updated);
}

pub fn apply_keyboard_orientation_and_save(app: &AppHandle, orientation: &str) {
    let normalized = normalize_keyboard_orientation(orientation);
    let state = app.state::<AppState>();
    let updated = {
        let mut s = state.settings.lock().unwrap();
        s.keyboard_orientation = normalized;
        save_settings(&s);
        s.clone()
    };
    let _ = app.emit("okm-settings", updated);
}

pub fn apply_tail_key_mode_and_save(app: &AppHandle, mode: &str) {
    let normalized = normalize_tail_key_mode(mode);
    let state = app.state::<AppState>();
    let updated = {
        let mut s = state.settings.lock().unwrap();
        s.tail_key_mode = normalized;
        save_settings(&s);
        s.clone()
    };
    let _ = app.emit("okm-settings", updated);
}

#[cfg(target_os = "macos")]
pub fn reset_window_position(app: &AppHandle) {
    let handle = app.clone();
    let _ = app.run_on_main_thread(move || {
        let Some(win) = handle.get_webview_window("main") else {
            return;
        };
        let state = handle.state::<AppState>();
        let mut settings = state.settings.lock().unwrap();
        if macos_window::place(&win, settings.display_id.as_deref()) {
            if let Ok(position) = win.outer_position() {
                settings.x = Some(position.x);
                settings.y = Some(position.y);
                save_settings(&settings);
            }
        }
    });
}

#[cfg(not(target_os = "macos"))]
pub fn reset_window_position(app: &AppHandle) {
    if let Some(win) = app.get_webview_window("main") {
        #[cfg(windows)]
        if windows_display::reset_position(app, &win) {
            return;
        }
        let size = win.outer_size().unwrap_or(tauri::PhysicalSize::new(420, 440));
        let sf = win.scale_factor().unwrap_or(1.0);
        #[cfg(windows)]
        let (w_px, h_px) = if win_needs_win7_ulw() {
            win7_layered::get_rect()
                .map(|(_, _, w, h)| (w, h))
                .unwrap_or((size.width as i32, size.height as i32))
        } else {
            (size.width as i32, size.height as i32)
        };
        #[cfg(not(windows))]
        let (w_px, h_px) = (size.width as i32, size.height as i32);

        let (target_x, target_y) = default_bottom_right_position(w_px, h_px, sf);
        #[cfg(windows)]
        if win_needs_win7_ulw() {
            win7_layered::set_position(target_x, target_y);
            if win7_layered::is_overlay_active() {
                let _ = win.set_position(PhysicalPosition::new(target_x, target_y));
            }
        } else {
            let _ = win.set_position(PhysicalPosition::new(target_x, target_y));
        }
        #[cfg(not(windows))]
        {
            let _ = win.set_position(PhysicalPosition::new(target_x, target_y));
        }

        let state = app.state::<AppState>();
        let mut s = state.settings.lock().unwrap();
        s.x = Some(target_x);
        s.y = Some(target_y);
        save_settings(&s);
    }
}

#[cfg(windows)]
fn default_bottom_right_position(win_w: i32, win_h: i32, _scale_factor: f64) -> (i32, i32) {
    use windows_sys::Win32::UI::WindowsAndMessaging::{GetSystemMetrics, SM_CXSCREEN, SM_CYSCREEN};
    unsafe {
        let sw = GetSystemMetrics(SM_CXSCREEN);
        let sh = GetSystemMetrics(SM_CYSCREEN);
        ((sw - win_w - 28).max(20), (sh - win_h - 68).max(20))
    }
}

#[cfg(target_os = "linux")]
fn default_bottom_right_position(win_w: i32, win_h: i32, _scale_factor: f64) -> (i32, i32) {
    let (sw, sh) = input_hook::linux_hook::primary_screen_size();
    ((sw - win_w - 28).max(20), (sh - win_h - 68).max(20))
}

#[cfg(all(not(windows), not(target_os = "macos"), not(target_os = "linux")))]
fn default_bottom_right_position(_win_w: i32, _win_h: i32, _scale_factor: f64) -> (i32, i32) {
    (900, 500)
}

#[cfg(windows)]
fn get_cursor_pos(_scale_factor: f64) -> Option<(i32, i32)> {
    use windows_sys::Win32::Foundation::POINT;
    use windows_sys::Win32::UI::WindowsAndMessaging::GetCursorPos;
    unsafe {
        let mut pt = POINT { x: 0, y: 0 };
        if GetCursorPos(&mut pt) != 0 {
            Some((pt.x, pt.y))
        } else {
            None
        }
    }
}

#[cfg(target_os = "macos")]
fn get_cursor_pos(scale_factor: f64) -> Option<(i32, i32)> {
    input_hook::macos_hook::cursor_pos_points().map(|(x, y)| {
        (
            (x * scale_factor).round() as i32,
            (y * scale_factor).round() as i32,
        )
    })
}

#[cfg(target_os = "linux")]
fn get_cursor_pos(_scale_factor: f64) -> Option<(i32, i32)> {
    input_hook::linux_hook::cursor_pos()
}

#[cfg(all(not(windows), not(target_os = "macos"), not(target_os = "linux")))]
fn get_cursor_pos(_scale_factor: f64) -> Option<(i32, i32)> {
    None
}

#[cfg(windows)]
fn win_is_click_through(win: &tauri::WebviewWindow) -> Option<bool> {
    use windows_sys::Win32::UI::WindowsAndMessaging::{
        GetWindowLongPtrW, GWL_EXSTYLE, WS_EX_TRANSPARENT,
    };
    let hwnd = win.hwnd().ok()?.0 as windows_sys::Win32::Foundation::HWND;
    let ex = unsafe { GetWindowLongPtrW(hwnd, GWL_EXSTYLE) };
    Some((ex & (WS_EX_TRANSPARENT as isize)) != 0)
}

#[cfg(windows)]
fn win_force_click_through(win: &tauri::WebviewWindow, ignore: bool) {
    use windows_sys::Win32::UI::WindowsAndMessaging::{
        GetWindowLongPtrW, SetWindowLongPtrW, SetWindowPos, GWL_EXSTYLE, SWP_FRAMECHANGED,
        SWP_NOACTIVATE, SWP_NOMOVE, SWP_NOSIZE, SWP_NOZORDER, WS_EX_LAYERED, WS_EX_TRANSPARENT,
    };
    let Ok(raw_hwnd) = win.hwnd() else {
        return;
    };
    let hwnd = raw_hwnd.0 as windows_sys::Win32::Foundation::HWND;
    let is_win7 = win_needs_win7_ulw();
    unsafe {
        let ex = GetWindowLongPtrW(hwnd, GWL_EXSTYLE);
        let new_ex = if ignore {
            ex | (WS_EX_TRANSPARENT as isize) | (WS_EX_LAYERED as isize)
        } else if is_win7 {
            ex & !(WS_EX_TRANSPARENT as isize) & !(WS_EX_LAYERED as isize)
        } else {
            ex & !(WS_EX_TRANSPARENT as isize)
        };
        if new_ex != ex {
            SetWindowLongPtrW(hwnd, GWL_EXSTYLE, new_ex);
            let _ = SetWindowPos(
                hwnd,
                std::ptr::null_mut(),
                0,
                0,
                0,
                0,
                SWP_NOMOVE | SWP_NOSIZE | SWP_NOZORDER | SWP_NOACTIVATE | SWP_FRAMECHANGED,
            );
        }
    }
}

#[cfg(windows)]
fn win_foreground_hwnd() -> windows_sys::Win32::Foundation::HWND {
    use windows_sys::Win32::UI::WindowsAndMessaging::GetForegroundWindow;
    unsafe { GetForegroundWindow() }
}

#[cfg(windows)]
fn win_is_topmost(hwnd: windows_sys::Win32::Foundation::HWND) -> bool {
    use windows_sys::Win32::UI::WindowsAndMessaging::{
        GetWindowLongPtrW, GWL_EXSTYLE, WS_EX_TOPMOST,
    };
    if hwnd.is_null() {
        return false;
    }
    let ex = unsafe { GetWindowLongPtrW(hwnd, GWL_EXSTYLE) };
    (ex & (WS_EX_TOPMOST as isize)) != 0
}

#[cfg(windows)]
fn win_is_iconic(hwnd: windows_sys::Win32::Foundation::HWND) -> bool {
    use windows_sys::Win32::UI::WindowsAndMessaging::IsIconic;
    if hwnd.is_null() {
        return false;
    }
    unsafe { IsIconic(hwnd) != 0 }
}

#[cfg(windows)]
fn win_is_ignored_shell_window(hwnd: windows_sys::Win32::Foundation::HWND) -> bool {
    use windows_sys::Win32::UI::WindowsAndMessaging::GetClassNameW;
    let mut buf = [0u16; 64];
    let len = unsafe { GetClassNameW(hwnd, buf.as_mut_ptr(), buf.len() as i32) };
    if len <= 0 {
        return false;
    }
    let class_name = String::from_utf16_lossy(&buf[..len as usize]);
    matches!(
        class_name.as_str(),
        "Shell_TrayWnd"
            | "Shell_SecondaryTrayWnd"
            | "Progman"
            | "WorkerW"
            | "Windows.UI.Core.CoreWindow"
            | "XamlExplorerHostIslandWindow"
            | "MultitaskingViewFrame"
            | "TaskListThumbnailWnd"
    )
}

#[cfg(windows)]
fn win_rects_overlap(
    a: windows_sys::Win32::Foundation::HWND,
    b: windows_sys::Win32::Foundation::HWND,
) -> bool {
    use windows_sys::Win32::Foundation::RECT;
    use windows_sys::Win32::UI::WindowsAndMessaging::GetWindowRect;
    let mut ra = RECT {
        left: 0,
        top: 0,
        right: 0,
        bottom: 0,
    };
    let mut rb = RECT {
        left: 0,
        top: 0,
        right: 0,
        bottom: 0,
    };
    unsafe {
        if GetWindowRect(a, &mut ra) == 0 || GetWindowRect(b, &mut rb) == 0 {
            return true;
        }
    }
    ra.left < rb.right && ra.right > rb.left && ra.top < rb.bottom && ra.bottom > rb.top
}

#[cfg(windows)]
fn win_window_is_above(
    candidate: windows_sys::Win32::Foundation::HWND,
    model: windows_sys::Win32::Foundation::HWND,
) -> bool {
    use windows_sys::Win32::Foundation::{BOOL, HWND, LPARAM};
    use windows_sys::Win32::UI::WindowsAndMessaging::EnumWindows;

    if candidate.is_null() || model.is_null() || candidate == model {
        return false;
    }
    if win_is_ignored_shell_window(candidate) || !win_rects_overlap(candidate, model) {
        return false;
    }

    #[repr(C)]
    struct OrderCtx {
        candidate: HWND,
        model: HWND,
        candidate_above: bool,
    }

    unsafe extern "system" fn enum_proc(hwnd: HWND, lparam: LPARAM) -> BOOL {
        let ctx = &mut *(lparam as *mut OrderCtx);
        if hwnd == ctx.candidate {
            ctx.candidate_above = true;
            0
        } else if hwnd == ctx.model {
            0
        } else {
            1
        }
    }

    let mut ctx = OrderCtx {
        candidate,
        model,
        candidate_above: false,
    };
    unsafe {
        let _ = EnumWindows(Some(enum_proc), (&mut ctx as *mut OrderCtx) as LPARAM);
    }
    ctx.candidate_above
}

#[cfg(windows)]
pub fn win_gentle_reassert_topmost(win: &tauri::WebviewWindow) {
    use windows_sys::Win32::UI::WindowsAndMessaging::{
        SetWindowPos, HWND_TOPMOST, SWP_NOACTIVATE, SWP_NOMOVE, SWP_NOSIZE,
    };
    let Ok(raw_hwnd) = win.hwnd() else {
        return;
    };
    let hwnd = raw_hwnd.0 as windows_sys::Win32::Foundation::HWND;
    unsafe {
        let _ = SetWindowPos(
            hwnd,
            HWND_TOPMOST,
            0,
            0,
            0,
            0,
            SWP_NOMOVE | SWP_NOSIZE | SWP_NOACTIVATE,
        );
    }
}

#[cfg(windows)]
pub fn win_is_elevated() -> bool {
    use std::ffi::c_void;
    use windows_sys::Win32::Foundation::{BOOL, CloseHandle, HANDLE};
    use windows_sys::Win32::System::Threading::GetCurrentProcess;

    #[link(name = "advapi32")]
    extern "system" {
        fn OpenProcessToken(
            process_handle: HANDLE,
            desired_access: u32,
            token_handle: *mut HANDLE,
        ) -> BOOL;
        fn GetTokenInformation(
            token_handle: HANDLE,
            token_information_class: u32,
            token_information: *mut c_void,
            token_information_length: u32,
            return_length: *mut u32,
        ) -> BOOL;
    }

    const TOKEN_QUERY: u32 = 0x0008;
    const TOKEN_ELEVATION_CLASS: u32 = 20;

    #[repr(C)]
    struct TokenElevation {
        token_is_elevated: u32,
    }

    unsafe {
        let mut token: HANDLE = std::ptr::null_mut();
        if OpenProcessToken(GetCurrentProcess(), TOKEN_QUERY, &mut token) == 0 || token.is_null() {
            return false;
        }
        let mut elevation = TokenElevation {
            token_is_elevated: 0,
        };
        let mut ret_len: u32 = 0;
        let ok = GetTokenInformation(
            token,
            TOKEN_ELEVATION_CLASS,
            (&mut elevation as *mut TokenElevation).cast(),
            std::mem::size_of::<TokenElevation>() as u32,
            &mut ret_len,
        );
        let _ = CloseHandle(token);
        ok != 0 && elevation.token_is_elevated != 0
    }
}

#[cfg(windows)]
pub fn win_restart_as_admin(app: AppHandle) {
    use std::os::windows::ffi::OsStrExt;
    use windows_sys::Win32::Foundation::HWND;
    use windows_sys::Win32::UI::WindowsAndMessaging::SW_SHOWNORMAL;

    #[link(name = "shell32")]
    extern "system" {
        fn ShellExecuteW(
            hwnd: HWND,
            lp_operation: *const u16,
            lp_file: *const u16,
            lp_parameters: *const u16,
            lp_directory: *const u16,
            n_show_cmd: i32,
        ) -> isize;
    }

    let Ok(exe) = std::env::current_exe() else {
        return;
    };
    let current_pid = std::process::id();

    std::thread::spawn(move || {
        let to_wide = |s: &std::ffi::OsStr| -> Vec<u16> {
            s.encode_wide().chain(std::iter::once(0)).collect()
        };
        let verb = to_wide(std::ffi::OsStr::new("runas"));
        let file = to_wide(exe.as_os_str());
        let params_str = format!("--wait-pid {}", current_pid);
        let params = to_wide(std::ffi::OsStr::new(&params_str));
        let dir = exe.parent().map(|p| to_wide(p.as_os_str()));
        let dir_ptr = dir.as_ref().map_or(std::ptr::null(), |v| v.as_ptr());

        let result = unsafe {
            ShellExecuteW(
                std::ptr::null_mut(),
                verb.as_ptr(),
                file.as_ptr(),
                params.as_ptr(),
                dir_ptr,
                SW_SHOWNORMAL,
            )
        };
        if result > 32 {
            crate::input_hook::set_hooks_paused(true);
            app.exit(0);
        }
    });
}

#[cfg(windows)]
fn win_wait_for_previous_pid_if_requested() {
    use windows_sys::Win32::Foundation::CloseHandle;
    use windows_sys::Win32::System::Threading::{OpenProcess, WaitForSingleObject};

    const PROCESS_SYNCHRONIZE: u32 = 0x0010_0000;
    let mut wait_pid: Option<u32> = None;
    let mut cleanup_old_exe: Option<String> = None;

    let mut args = std::env::args().skip(1);
    while let Some(arg) = args.next() {
        if arg == "--wait-pid" {
            if let Some(pid_str) = args.next() {
                wait_pid = pid_str.parse::<u32>().ok();
            }
        } else if arg == "--cleanup-old-exe" {
            cleanup_old_exe = args.next();
        }
    }

    if let Some(pid) = wait_pid {
        if pid != 0 && pid != std::process::id() {
            unsafe {
                let handle = OpenProcess(PROCESS_SYNCHRONIZE, 0, pid);
                if !handle.is_null() {
                    let _ = WaitForSingleObject(handle, 5000);
                    let _ = CloseHandle(handle);
                }
            }
            std::thread::sleep(Duration::from_millis(150));
        }
    }

    if let Some(old_path) = cleanup_old_exe {
        let path = std::path::PathBuf::from(old_path);
        for _ in 0..10 {
            if !path.exists() || std::fs::remove_file(&path).is_ok() {
                break;
            }
            std::thread::sleep(Duration::from_millis(200));
        }
    }
}

fn is_over_interactive_silhouette(rx: f64, ry: f64, is_108: bool) -> (bool, bool) {
    let (cat_cx, cat_rx) = if is_108 { (0.51, 0.21) } else { (0.48, 0.25) };
    let dx_cat = (rx - cat_cx) / cat_rx;
    let dy_cat = (ry - 0.49) / 0.27;
    let over_cat = (dx_cat * dx_cat + dy_cat * dy_cat) <= 1.0;

    let over_desk = if is_108 {
        rx >= 0.04 && rx <= 0.94 && ry >= 0.65 && ry <= 0.94
    } else {
        rx >= 0.06 && rx <= 0.92 && ry >= 0.65 && ry <= 0.91
    };

    (over_cat || over_desk, over_cat)
}

fn tail_picker_captures_cursor(
    bounds: Option<TailPickerBounds>,
    rx: f64,
    ry: f64,
    allow_keyboard: bool,
) -> bool {
    let Some(bounds) = bounds else {
        return false;
    };
    let contains = |[left, top, right, bottom]: [f64; 4]| {
        (left..=right).contains(&rx) && (top..=bottom).contains(&ry)
    };
    if contains(bounds.toolbar) || (allow_keyboard && contains(bounds.keyboard)) {
        return true;
    }

    let [left, top, right, bottom] = bounds.close_button;
    let radius_x = (right - left) * 0.5;
    let radius_y = (bottom - top) * 0.5;
    radius_x > 0.0
        && radius_y > 0.0
        && ((rx - left - radius_x) / radius_x).powi(2)
            + ((ry - top - radius_y) / radius_y).powi(2)
            <= 1.0
}

fn perf_overlay_captures_cursor(bounds: Option<PerfOverlayBounds>, rx: f64, ry: f64) -> bool {
    let Some(bounds) = bounds else {
        return false;
    };
    let [left, top, right, bottom] = bounds.controls;
    (left..=right).contains(&rx) && (top..=bottom).contains(&ry)
}

fn chat_overlay_captures_cursor(bounds: Option<ChatOverlayBounds>, rx: f64, ry: f64) -> bool {
    let Some(bounds) = bounds else {
        return false;
    };
    let [left, top, right, bottom] = bounds.panel;
    (left..=right).contains(&rx) && (top..=bottom).contains(&ry)
}

fn snack_overlay_captures_cursor(bounds: Option<SnackOverlayBounds>, rx: f64, ry: f64) -> bool {
    let Some(bounds) = bounds else {
        return false;
    };
    let [left, top, right, bottom] = bounds.area;
    (left..=right).contains(&rx) && (top..=bottom).contains(&ry)
}

#[cfg(test)]
mod tail_picker_hit_tests {
    use super::{tail_picker_captures_cursor, TailPickerBounds};

    #[test]
    fn captures_picker_controls_and_keyboard_only_while_open() {
        let bounds = Some(TailPickerBounds {
            toolbar: [0.05, 0.02, 0.95, 0.16],
            keyboard: [0.13, 0.65, 0.95, 0.91],
            close_button: [0.96, 0.08, 0.995, 0.16],
        });
        assert!(tail_picker_captures_cursor(bounds, 0.87, 0.05, false));
        assert!(tail_picker_captures_cursor(bounds, 0.5, 0.8, true));
        assert!(tail_picker_captures_cursor(bounds, 0.9775, 0.12, true));
        assert!(tail_picker_captures_cursor(bounds, 0.9775, 0.12, false));
        assert!(tail_picker_captures_cursor(bounds, 0.9775, 0.152, false));
        assert!(!tail_picker_captures_cursor(bounds, 0.961, 0.081, true));
        assert!(!tail_picker_captures_cursor(bounds, 0.955, 0.12, true));
        assert!(!tail_picker_captures_cursor(bounds, 0.5, 0.8, false));
        assert!(!tail_picker_captures_cursor(bounds, 0.99, 0.05, true));
        assert!(!tail_picker_captures_cursor(bounds, 0.10, 0.89, true));
        assert!(!tail_picker_captures_cursor(bounds, 0.5, 0.45, true));
        assert!(!tail_picker_captures_cursor(None, 0.87, 0.05, false));
        assert!(!tail_picker_captures_cursor(None, 0.5, 0.8, true));
        assert!(!tail_picker_captures_cursor(None, 0.9775, 0.12, false));
    }
}

pub(crate) fn banner_hit_ry_limit(win_log_h: f64) -> f64 {
    (54.0 / win_log_h.max(1.0)).clamp(0.19, 0.55)
}

fn start_hit_test_loop(
    app: AppHandle,
    settings: Arc<Mutex<AppSettings>>,
    menu_open: Arc<AtomicBool>,
    dragging: Arc<AtomicBool>,
    update_banner_open: Arc<AtomicBool>,
    paused_guard: Arc<AtomicBool>,
) {
    let tail_picker_bounds = app.state::<AppState>().tail_picker_bounds.clone();
    let perf_overlay_bounds = app.state::<AppState>().perf_overlay_bounds.clone();
    let chat_overlay_bounds = app.state::<AppState>().chat_overlay_bounds.clone();
    let snack_overlay_bounds = app.state::<AppState>().snack_overlay_bounds.clone();
    std::thread::spawn(move || {
        let mut last_ignore: Option<bool> = None;
        let mut last_cursor: (i32, i32) = (i32::MIN, i32::MIN);
        let mut last_over_cat = false;
        let mut last_inside_pet = false;
        let mut last_alt_override = false;
        let mut last_effective_locked = false;
        let mut last_cursor_emit = Instant::now() - Duration::from_secs(1);
        let mut sleep_ms: u64 = 25;
        #[cfg(windows)]
        let mut drift_ticks: u8 = 0;
        #[cfg(windows)]
        let mut last_drift_check = Instant::now() - Duration::from_secs(1);
        #[cfg(windows)]
        let mut last_fg_hwnd: isize = 0;
        #[cfg(windows)]
        let mut last_topmost_check = Instant::now() - Duration::from_secs(1);
        #[cfg(windows)]
        let mut last_enum_check = Instant::now() - Duration::from_secs(2);
        #[cfg(windows)]
        let mut fg_just_changed = false;
        #[cfg(windows)]
        let mut fg_above_attempts: u8 = 0;
        #[cfg(windows)]
        let mut last_topmost_reassert = Instant::now() - Duration::from_secs(5);

        loop {
            std::thread::sleep(Duration::from_millis(sleep_ms));

            if paused_guard.load(Ordering::Relaxed) {
                sleep_ms = 120;
                continue;
            }
            let Some(win) = app.get_webview_window("main") else {
                sleep_ms = 120;
                continue;
            };
            #[cfg(windows)]
            let is_win7_ulw = win_needs_win7_ulw();
            #[cfg(not(windows))]
            let is_win7_ulw = false;

            if is_win7_ulw {
                #[cfg(windows)]
                if !win7_layered::is_visible() {
                    sleep_ms = 120;
                    continue;
                }
            } else if !win.is_visible().unwrap_or(false) {
                sleep_ms = 120;
                continue;
            }
            let sf = win.scale_factor().unwrap_or(1.0);
            let Some((cx, cy)) = get_cursor_pos(sf) else {
                continue;
            };

            let (win_x, win_y, w, h) = if is_win7_ulw {
                #[cfg(windows)]
                {
                    let Some((ux, uy, uw, uh)) = win7_layered::get_rect() else {
                        continue;
                    };
                    (ux, uy, uw.max(1) as f64, uh.max(1) as f64)
                }
                #[cfg(not(windows))]
                unreachable!()
            } else {
                let Ok(pos) = win.outer_position() else {
                    continue;
                };
                let Ok(size) = win.outer_size() else {
                    continue;
                };
                (pos.x, pos.y, size.width.max(1) as f64, size.height.max(1) as f64)
            };
            let rx = (cx - win_x) as f64 / w;
            let ry = (cy - win_y) as f64 / h;
            let inside = rx >= 0.0 && rx <= 1.0 && ry >= 0.0 && ry <= 1.0;
            let (locked, always_on_top, is_108, cur_scale) = {
                let s = settings.lock().unwrap();
                (
                    s.click_through_locked,
                    s.always_on_top,
                    s.keyboard_layout == "108",
                    s.scale.clamp(0.20, 1.50),
                )
            };
            let layout_str = if is_108 { "108" } else { "65" };

            let is_menu = menu_open.load(Ordering::Relaxed);
            let picker_bounds = *tail_picker_bounds.lock().unwrap();
            let perf_bounds = *perf_overlay_bounds.lock().unwrap();
            let chat_bounds = *chat_overlay_bounds.lock().unwrap();
            let snack_bounds = *snack_overlay_bounds.lock().unwrap();
            let is_drag = dragging.load(Ordering::Relaxed);
            let is_banner = update_banner_open.load(Ordering::Relaxed);

            #[cfg(windows)]
            if always_on_top && !is_menu && picker_bounds.is_none() && !is_drag {
                let fg_raw = win_foreground_hwnd();
                let fg_id = fg_raw as isize;
                if fg_id != last_fg_hwnd {
                    last_fg_hwnd = fg_id;
                    fg_above_attempts = 0;
                    fg_just_changed = true;
                }
                let need_check =
                    fg_just_changed || last_topmost_check.elapsed() >= Duration::from_millis(200);
                if need_check {
                    let run_enum = fg_just_changed
                        || fg_above_attempts > 0
                        || last_enum_check.elapsed() >= Duration::from_millis(900);
                    fg_just_changed = false;
                    last_topmost_check = Instant::now();
                    let our_hwnd_opt = if is_win7_ulw {
                        win7_layered::hwnd()
                    } else {
                        win.hwnd()
                            .ok()
                            .map(|h| h.0 as windows_sys::Win32::Foundation::HWND)
                    };
                    if let Some(our_hwnd) = our_hwnd_opt {
                        if !win_is_iconic(our_hwnd) {
                            let lost_topmost = !win_is_topmost(our_hwnd);
                            let fg_above = if !lost_topmost
                                && run_enum
                                && !fg_raw.is_null()
                                && fg_raw != our_hwnd
                            {
                                last_enum_check = Instant::now();
                                win_window_is_above(fg_raw, our_hwnd)
                            } else {
                                false
                            };

                            if !lost_topmost && !fg_above {
                                if run_enum {
                                    fg_above_attempts = 0;
                                }
                            } else if lost_topmost {
                                if last_topmost_reassert.elapsed() >= Duration::from_millis(250) {
                                    if is_win7_ulw {
                                        win7_layered::reassert_topmost();
                                    } else {
                                        let app_for_top = app.clone();
                                        let _ = app.run_on_main_thread(move || {
                                            if let Some(w) = app_for_top.get_webview_window("main") {
                                                if w.is_visible().unwrap_or(false) {
                                                    win_gentle_reassert_topmost(&w);
                                                }
                                            }
                                        });
                                    }
                                    last_topmost_reassert = Instant::now();
                                }
                            } else if fg_above_attempts < 3 {
                                let cooldown = match fg_above_attempts {
                                    0 => Duration::from_millis(0),
                                    1 => Duration::from_millis(350),
                                    _ => Duration::from_millis(900),
                                };
                                if last_topmost_reassert.elapsed() >= cooldown {
                                    if is_win7_ulw {
                                        win7_layered::reassert_topmost();
                                    } else {
                                        let app_for_top = app.clone();
                                        let _ = app.run_on_main_thread(move || {
                                            if let Some(w) = app_for_top.get_webview_window("main") {
                                                if w.is_visible().unwrap_or(false) {
                                                    win_gentle_reassert_topmost(&w);
                                                }
                                            }
                                        });
                                    }
                                    last_topmost_reassert = Instant::now();
                                    fg_above_attempts = fg_above_attempts.saturating_add(1);
                                }
                            }
                        }
                    }
                }
            } else {
                fg_just_changed = false;
                fg_above_attempts = 0;
            }
            let alt_override = input_hook::is_alt_pressed();
            let effective_locked = locked && !alt_override;

            let (bw, bh) = base_dimensions(layout_str);
            let win_log_w = (w / sf).max(1.0);
            let win_log_h = (h / sf).max(1.0);
            let pet_w_frac = ((bw * cur_scale) / win_log_w).clamp(0.05, 1.0);
            let pet_h_frac = ((bh * cur_scale) / win_log_h).clamp(0.05, 1.0);
            let pet_x0 = 1.0 - pet_w_frac;
            let pet_y0 = 1.0 - pet_h_frac;
            let pet_rx = (rx - pet_x0) / pet_w_frac;
            let pet_ry = (ry - pet_y0) / pet_h_frac;
            let inside_pet = pet_rx >= 0.0 && pet_rx <= 1.0 && pet_ry >= 0.0 && pet_ry <= 1.0;

            let (over_interactive, raw_over_cat) = if inside_pet {
                is_over_interactive_silhouette(pet_rx, pet_ry, is_108)
            } else {
                (false, false)
            };
            let over_cat = if effective_locked { false } else { raw_over_cat };

            #[cfg(windows)]
            if is_win7_ulw {
                win7_layered::set_over_cat(over_cat);
            }

            let over_banner = is_banner && inside && ry <= banner_hit_ry_limit(win_log_h);
            let over_tail_picker =
                inside && tail_picker_captures_cursor(picker_bounds, rx, ry, !is_win7_ulw);
            let over_perf_overlay = inside && perf_overlay_captures_cursor(perf_bounds, rx, ry);
            let over_chat_overlay = inside && chat_overlay_captures_cursor(chat_bounds, rx, ry);
            let over_snack_overlay = inside && snack_overlay_captures_cursor(snack_bounds, rx, ry);

            let should_ignore = if is_drag || over_banner || over_tail_picker || over_perf_overlay || over_chat_overlay || over_snack_overlay {
                false
            } else if effective_locked {
                true
            } else if is_win7_ulw {
                false
            } else {
                !over_interactive
            };

            if last_ignore != Some(should_ignore) {
                #[cfg(windows)]
                if is_win7_ulw {
                    win7_layered::set_click_through(should_ignore);
                } else {
                    let _ = win.set_ignore_cursor_events(should_ignore);
                }
                #[cfg(not(windows))]
                {
                    let _ = win.set_ignore_cursor_events(should_ignore);
                }
                last_ignore = Some(should_ignore);
                #[cfg(windows)]
                {
                    drift_ticks = 0;
                }
            } else {
                #[cfg(windows)]
                if inside || last_drift_check.elapsed() >= Duration::from_millis(250) {
                    last_drift_check = Instant::now();
                    let actual_opt = if is_win7_ulw {
                        win7_layered::is_click_through()
                    } else {
                        win_is_click_through(&win)
                    };
                    if let Some(actual_transparent) = actual_opt {
                        if actual_transparent != should_ignore {
                            drift_ticks = drift_ticks.saturating_add(1);
                            if drift_ticks >= 3 {
                                if is_win7_ulw {
                                    win7_layered::set_click_through(should_ignore);
                                } else {
                                    win_force_click_through(&win, should_ignore);
                                    let _ = win.set_ignore_cursor_events(should_ignore);
                                }
                                drift_ticks = 0;
                            }
                        } else {
                            drift_ticks = 0;
                        }
                    }
                }
            }

            let state_changed = over_cat != last_over_cat
                || inside_pet != last_inside_pet
                || alt_override != last_alt_override
                || effective_locked != last_effective_locked;
            let cursor_moved = last_cursor.0 == i32::MIN
                || (cx - last_cursor.0).abs() > 1
                || (cy - last_cursor.1).abs() > 1;
            let game_now = game_detect::is_game_active();
            let min_emit_gap = if inside_pet {
                Duration::from_millis(30)
            } else if game_now {
                Duration::from_millis(65)
            } else {
                Duration::from_millis(45)
            };

            if state_changed || (cursor_moved && last_cursor_emit.elapsed() >= min_emit_gap) {
                last_cursor = (cx, cy);
                last_over_cat = over_cat;
                last_inside_pet = inside_pet;
                last_alt_override = alt_override;
                last_effective_locked = effective_locked;
                last_cursor_emit = Instant::now();
                let _ = app.emit(
                    "okm-cursor",
                    WindowCursorInfo {
                        rel_x: pet_rx,
                        rel_y: pet_ry,
                        inside_window: inside_pet,
                        over_cat,
                        alt_override,
                    },
                );
            }

            let near_window = rx >= -0.15 && rx <= 1.15 && ry >= -0.15 && ry <= 1.15;
            sleep_ms = if near_window || is_drag || is_menu || picker_bounds.is_some() || alt_override {
                25
            } else if game_now {
                65
            } else {
                50
            };
        }
    });
}

#[cfg(windows)]
fn win_needs_win7_ulw() -> bool {
    use std::sync::OnceLock;
    static NEEDS_ULW: OnceLock<bool> = OnceLock::new();
    *NEEDS_ULW.get_or_init(|| {
        for var in ["OKMCAT_WIN7_ULW", "OKMCAT_WIN7_MASK"] {
            if let Ok(v) = std::env::var(var) {
                let t = v.trim();
                if t == "1" || t.eq_ignore_ascii_case("true") {
                    return true;
                }
                if t == "0" || t.eq_ignore_ascii_case("false") {
                    return false;
                }
            }
        }
        #[repr(C)]
        struct RtlOsVersionInfoW {
            dw_os_version_info_size: u32,
            dw_major_version: u32,
            dw_minor_version: u32,
            dw_build_number: u32,
            dw_platform_id: u32,
            sz_csd_version: [u16; 128],
        }
        #[link(name = "ntdll")]
        extern "system" {
            fn RtlGetVersion(lpVersionInformation: *mut RtlOsVersionInfoW) -> i32;
        }
        unsafe {
            let mut info: RtlOsVersionInfoW = std::mem::zeroed();
            info.dw_os_version_info_size = std::mem::size_of::<RtlOsVersionInfoW>() as u32;
            if RtlGetVersion(&mut info) == 0 {
                return info.dw_major_version < 10;
            }
        }
        false
    })
}

#[cfg(windows)]
fn build_rounded_overlay_hrgn(rects: &[i32]) -> windows_sys::Win32::Graphics::Gdi::HRGN {
    use windows_sys::Win32::Graphics::Gdi::{
        CombineRgn, CreateRoundRectRgn, DeleteObject, HRGN, RGN_OR,
    };

    let mut final_rgn: HRGN = std::ptr::null_mut();
    for chunk in rects.chunks_exact(5) {
        let (l, t, r, b, radius) = (chunk[0], chunk[1], chunk[2], chunk[3], chunk[4]);
        if r <= l || b <= t {
            continue;
        }
        let w = r - l;
        let h = b - t;
        let diam = (radius.max(0) * 2).min(w).min(h);
        unsafe {
            let ov = CreateRoundRectRgn(l, t, r + 1, b + 1, diam, diam);
            if ov.is_null() {
                continue;
            }
            if final_rgn.is_null() {
                final_rgn = ov;
            } else {
                CombineRgn(final_rgn, final_rgn, ov, RGN_OR);
                DeleteObject(ov as _);
            }
        }
    }
    final_rgn
}

#[tauri::command]
fn is_win7_ulw_mode() -> bool {
    #[cfg(windows)]
    {
        return win_needs_win7_ulw();
    }
    #[cfg(not(windows))]
    {
        false
    }
}

#[tauri::command]
fn win7_present_frame(request: tauri::ipc::Request<'_>) {
    #[cfg(windows)]
    {
        if !win_needs_win7_ulw() {
            return;
        }
        let w = request
            .headers()
            .get("x-w")
            .and_then(|v| v.to_str().ok())
            .and_then(|s| s.parse::<u32>().ok())
            .unwrap_or(0);
        let h = request
            .headers()
            .get("x-h")
            .and_then(|v| v.to_str().ok())
            .and_then(|s| s.parse::<u32>().ok())
            .unwrap_or(0);
        if w == 0 || h == 0 || w > 4096 || h > 4096 {
            return;
        }
        if let tauri::ipc::InvokeBody::Raw(bytes) = request.body() {
            win7_layered::submit_rgba_frame(w, h, bytes);
        }
    }
    #[cfg(not(windows))]
    {
        let _ = request;
    }
}

#[tauri::command]
fn win7_sync_overlay(window: tauri::WebviewWindow, rects: Vec<i32>, focus_menu: bool) {
    #[cfg(windows)]
    {
        use windows_sys::Win32::Graphics::Gdi::{DeleteObject, SetWindowRgn};
        use windows_sys::Win32::UI::WindowsAndMessaging::{
            SetForegroundWindow, SetWindowPos, HWND_TOPMOST, SWP_NOACTIVATE, SWP_NOSIZE,
            SWP_NOZORDER,
        };
        if !win_needs_win7_ulw() {
            return;
        }
        let Ok(raw_hwnd) = window.hwnd() else {
            return;
        };
        let main_hwnd = raw_hwnd.0 as windows_sys::Win32::Foundation::HWND;

        let rgn = build_rounded_overlay_hrgn(&rects);
        if rgn.is_null() {
            win7_layered::set_overlay_active(false);
            unsafe {
                let _ = SetWindowRgn(main_hwnd, std::ptr::null_mut(), 0);
                let _ = SetWindowPos(
                    main_hwnd,
                    std::ptr::null_mut(),
                    WIN7_OFFSCREEN_PARK_POS,
                    WIN7_OFFSCREEN_PARK_POS,
                    0,
                    0,
                    SWP_NOSIZE | SWP_NOZORDER | SWP_NOACTIVATE,
                );
            }
            return;
        }

        win_force_click_through(&window, false);
        let Some((ux, uy, _, _)) = win7_layered::get_rect() else {
            unsafe {
                DeleteObject(rgn as _);
            }
            return;
        };
        win7_layered::set_overlay_active(true);
        unsafe {
            if SetWindowRgn(main_hwnd, rgn, 1) == 0 {
                DeleteObject(rgn as _);
            }
            let flags = if focus_menu {
                SWP_NOSIZE
            } else {
                SWP_NOSIZE | SWP_NOACTIVATE
            };
            let _ = SetWindowPos(main_hwnd, HWND_TOPMOST, ux, uy, 0, 0, flags);
            if focus_menu {
                let _ = SetForegroundWindow(main_hwnd);
            }
        }
    }
    #[cfg(not(windows))]
    {
        let _ = (window, rects, focus_menu);
    }
}

#[cfg(windows)]
fn win_configure_local_webview2_runtime() {
    let Ok(exe) = std::env::current_exe() else {
        return;
    };
    let Some(dir) = exe.parent() else {
        return;
    };
    let mut found_local_rt = false;
    if std::env::var_os("WEBVIEW2_BROWSER_EXECUTABLE_FOLDER").is_none() {
        for candidate in ["WebView2Runtime", "WebView2"] {
            let rt = dir.join(candidate);
            if rt.join("msedgewebview2.exe").is_file() {
                std::env::set_var("WEBVIEW2_BROWSER_EXECUTABLE_FOLDER", &rt);
                found_local_rt = true;
                break;
            }
        }
    }
    if (found_local_rt || cfg!(feature = "win7"))
        && std::env::var_os("WEBVIEW2_USER_DATA_FOLDER").is_none()
    {
        let udf = std::env::var_os("LOCALAPPDATA")
            .map(std::path::PathBuf::from)
            .map(|base| base.join("OkmCat").join("EBWebView-Win7"))
            .unwrap_or_else(|| dir.join("WebView2Data"));
        let _ = std::fs::create_dir_all(&udf);
        std::env::set_var("WEBVIEW2_USER_DATA_FOLDER", &udf);
    }
    if win_needs_win7_ulw() {
        if std::env::var_os("WEBVIEW2_DEFAULT_BACKGROUND_COLOR").is_none() {
            std::env::set_var("WEBVIEW2_DEFAULT_BACKGROUND_COLOR", "FF18191E");
        }
        let existing = std::env::var("WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS").unwrap_or_default();
        let mut merged = existing.trim().to_string();
        for flag in [
            "--autoplay-policy=no-user-gesture-required",
            "--disable-backgrounding-occluded-windows",
            "--disable-renderer-backgrounding",
        ] {
            if !merged.contains(flag) {
                if !merged.is_empty() {
                    merged.push(' ');
                }
                merged.push_str(flag);
            }
        }
        std::env::set_var("WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS", merged);
    }
}

#[cfg(target_os = "linux")]
fn linux_configure_display_env() {
    if std::env::var_os("WEBKIT_DISABLE_DMABUF_RENDERER").is_none() {
        std::env::set_var("WEBKIT_DISABLE_DMABUF_RENDERER", "1");
    }
    if std::env::var_os("WAYLAND_DISPLAY").is_some()
        && std::env::var_os("DISPLAY").map(|v| !v.is_empty()).unwrap_or(false)
        && std::env::var_os("GDK_BACKEND").is_none()
        && std::env::var_os("OKMCAT_WAYLAND").is_none()
    {
        std::env::set_var("GDK_BACKEND", "x11");
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    #[cfg(windows)]
    {
        win_wait_for_previous_pid_if_requested();
        win_configure_local_webview2_runtime();
    }
    #[cfg(target_os = "linux")]
    {
        linux_configure_display_env();
    }

    let mut initial_settings = load_settings();
    if std::env::args().any(|a| a == "--unlock") && initial_settings.click_through_locked {
        initial_settings.click_through_locked = false;
        save_settings(&initial_settings);
    }
    let settings_arc = Arc::new(Mutex::new(initial_settings.clone()));
    let menu_open = Arc::new(AtomicBool::new(false));
    let menu_creating = Arc::new(AtomicBool::new(false));
    let menu_opened_at = Arc::new(Mutex::new(Instant::now() - Duration::from_secs(10)));
    let dragging = Arc::new(AtomicBool::new(false));
    let mcp_enabled = Arc::new(AtomicBool::new(initial_settings.mcp_enabled));
    let update_banner_open = Arc::new(AtomicBool::new(false));
    let paused_guard = Arc::new(AtomicBool::new(false));

    let settings_for_setup = settings_arc.clone();
    let menu_for_setup = menu_open.clone();
    let drag_for_setup = dragging.clone();
    let mcp_for_setup = mcp_enabled.clone();
    let banner_for_setup = update_banner_open.clone();
    let paused_for_setup = paused_guard.clone();

    tauri::Builder::default()
        .manage(AppState {
            settings: settings_arc,
            menu_open,
            tail_picker_bounds: Arc::new(Mutex::new(None)),
            perf_overlay_bounds: Arc::new(Mutex::new(None)),
            chat_overlay_bounds: Arc::new(Mutex::new(None)),
            snack_overlay_bounds: Arc::new(Mutex::new(None)),
            menu_creating,
            menu_opened_at,
            dragging,
            mcp_enabled,
            update_banner_open,
            paused_guard,
        })
        .setup(move |app| {
            let handle = app.handle().clone();
            let s = settings_for_setup.lock().unwrap().clone();

            #[cfg(target_os = "macos")]
            {
                let _ = app.set_activation_policy(tauri::ActivationPolicy::Accessory);

                // 更新后自动检测键盘监听权限:应用被替换后签名变化,macOS 会静默撤销
                // 「输入监控/辅助功能」授权,导致演奏模式与打字联动失效。
                // 启动 5 秒后检查一次,若输入通道未生效则每版本弹一次诊断引导。
                let nag_handle = handle.clone();
                std::thread::spawn(move || {
                    std::thread::sleep(Duration::from_secs(5));
                    let st = crate::input_hook::macos_hook::get_macos_input_status();
                    if st.input_monitoring && (st.tap_active || st.hid_active) {
                        return;
                    }
                    let dir = nag_handle
                        .path()
                        .app_data_dir()
                        .unwrap_or_else(|_| std::path::PathBuf::from("."));
                    let _ = std::fs::create_dir_all(&dir);
                    let marker = dir.join(format!("perm-nag-v{}", env!("CARGO_PKG_VERSION")));
                    if marker.exists() {
                        return;
                    }
                    let _ = std::fs::write(&marker, "1");
                    crate::input_hook::macos_hook::trigger_macos_reconnect();
                    std::thread::sleep(Duration::from_millis(800));
                    crate::input_hook::macos_hook::show_macos_diagnostics_dialog();
                });
            }

            if let Some(win) = app.get_webview_window("main") {
                let (win_w, win_h) = window_dimensions(&s.keyboard_layout, s.scale);
                let _ = win.set_size(Size::Logical(LogicalSize::new(win_w, win_h)));
                #[cfg(not(target_os = "macos"))]
                let (target_x, target_y, sz) = {
                    let sz = win.outer_size().unwrap_or(tauri::PhysicalSize::new(420, 440));
                    let sf = win.scale_factor().unwrap_or(1.0);
                    let (x, y) = if let (Some(x), Some(y)) = (s.x, s.y) {
                        (x, y)
                    } else {
                        default_bottom_right_position(sz.width as i32, sz.height as i32, sf)
                    };
                    (x, y, sz)
                };
                #[cfg(all(not(windows), not(target_os = "macos")))]
                let _ = sz;

                #[cfg(windows)]
                let (target_x, target_y, sz, anchored) = {
                    match windows_display::initial_placement(&win, &s) {
                        Some(target) => (target.position.x, target.position.y, target.size, true),
                        None => (target_x, target_y, sz, false),
                    }
                };

                #[cfg(windows)]
                if win_needs_win7_ulw() {
                    win_force_click_through(&win, false);
                    let _ = win.set_always_on_top(s.always_on_top);
                    let _ = win.set_position(PhysicalPosition::new(
                        WIN7_OFFSCREEN_PARK_POS,
                        WIN7_OFFSCREEN_PARK_POS,
                    ));
                    if anchored {
                        let _ = win.set_size(sz);
                    }
                    win7_layered::init(
                        handle.clone(),
                        target_x,
                        target_y,
                        sz.width,
                        sz.height,
                        s.always_on_top,
                    );
                    win7_layered::set_click_through(s.click_through_locked);
                } else {
                    let _ = win.set_always_on_top(s.always_on_top);
                    let _ = win.set_position(PhysicalPosition::new(target_x, target_y));
                    if anchored {
                        let _ = win.set_size(sz);
                    }
                }

                #[cfg(all(not(windows), not(target_os = "macos")))]
                {
                    let _ = win.set_always_on_top(s.always_on_top);
                    #[cfg(target_os = "linux")]
                    {
                        let _ = win.set_visible_on_all_workspaces(true);
                        let _ = win.set_skip_taskbar(true);
                    }
                    let _ = win.set_position(PhysicalPosition::new(target_x, target_y));
                }

                #[cfg(target_os = "macos")]
                {
                    macos_window::configure_fullscreen(&win, s.always_on_top);
                    match (s.display_id.as_deref(), s.x, s.y) {
                        (None, Some(x), Some(y)) => {
                            let _ = win.set_position(PhysicalPosition::new(x, y));
                        }
                        (preferred, _, _) => {
                            macos_window::place(&win, preferred);
                        }
                    }
                }
            }

            tray::setup_tray(&handle, &s)?;
            input_hook::start_global_hooks(handle.clone());
            privacy::start_password_privacy_watcher(
                handle.clone(),
                settings_for_setup.clone(),
                paused_for_setup.clone(),
            );
            game_detect::start_game_detection_watcher(
                handle.clone(),
                settings_for_setup.clone(),
                paused_for_setup.clone(),
            );
            start_hit_test_loop(
                handle.clone(),
                settings_for_setup,
                menu_for_setup,
                drag_for_setup,
                banner_for_setup,
                paused_for_setup,
            );
            start_storage_watcher(handle.clone());
            updater::start_background_update_checker(handle.clone());

            let http_handle = handle.clone();
            let mcp_port = if s.mcp_port == 0 { 27420 } else { s.mcp_port };
            mcp::start_http_mcp_server(mcp_port, mcp_for_setup, move || {
                reload_and_emit_all(&http_handle);
            });

            handle.listen("okm-settings", |ev| {
                obs::broadcast_raw("settings", ev.payload());
            });
            handle.listen("okm-cats", |ev| {
                obs::broadcast_raw("cats", ev.payload());
            });
            handle.listen("okm-privacy", |ev| {
                let active = ev.payload().trim() == "true";
                obs::set_privacy_active(active);
            });
            handle.listen("okm-game-active", |ev| {
                let raw = ev.payload();
                let active = serde_json::from_str::<serde_json::Value>(raw)
                    .ok()
                    .and_then(|v| v.get("active").and_then(|a| a.as_bool()))
                    .unwrap_or(false);
                obs::set_game_active(active, raw);
            });
            obs::sync_obs_server(&handle, s.obs_enabled, s.obs_port);
            if s.obs_enabled && s.obs_hide_pet {
                set_pet_visible(&handle, false);
            }

            if std::env::args().any(|a| a == "--demo") {
                let demo_handle = handle.clone();
                std::thread::spawn(move || {
                    std::thread::sleep(Duration::from_millis(1200));
                    let keys: &[u32] = &[0x46, 0x53, 0x41, 0x45, 0x20, 0xA0, 0x4B];
                    for &vk in keys {
                        let _ = demo_handle.emit(
                            "okm-input",
                            serde_json::json!({ "kind": "keyDown", "vk": vk, "scan": 0, "repeat": false }),
                        );
                        std::thread::sleep(Duration::from_millis(100));
                        let _ = demo_handle.emit(
                            "okm-input",
                            serde_json::json!({ "kind": "keyUp", "vk": vk, "scan": 0 }),
                        );
                    }
                    let _ = demo_handle.emit(
                        "okm-input",
                        serde_json::json!({ "kind": "mouseMove", "x": 400, "y": 400, "nx": 0.25, "ny": 0.4 }),
                    );
                    let _ = demo_handle.emit(
                        "okm-input",
                        serde_json::json!({ "kind": "mouseDown", "button": "left" }),
                    );
                    let _ = demo_handle.emit(
                        "okm-input",
                        serde_json::json!({ "kind": "keyDown", "vk": 0x4B, "scan": 0, "repeat": false }),
                    );
                });
            }

            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            get_settings,
            get_cats,
            get_game_active,
            get_mcp_config,
            get_obs_url,
            get_app_version,
            update_settings,
            open_context_menu,
            close_context_menu,
            open_tail_picker_from_menu,
            preview_scale,
            set_menu_open,
            set_tail_picker_bounds,
            set_perf_overlay_bounds,
            set_chat_overlay_bounds,
            set_snack_overlay_bounds,
            auth_status,
            auth_register,
            auth_login,
            auth_logout,
            server_login,
            report_stats,
            sync_shop_skins,
            report_pet_sync,
            fetch_pet_sync,
            server_send_sms,
            server_register,
            server_mobile_login,
            save_tail_picker_selection,
            set_dragging,
            start_pet_drag,
            set_update_banner_open,
            is_win7_ulw_mode,
            win7_present_frame,
            win7_sync_overlay,
            save_window_pos,
            reset_position,
            create_desktop_shortcut,
            get_cached_update_info,
            check_for_update,
            install_update,
            open_release_page,
            quit_app,
        ])
        .run(tauri::generate_context!())
        .expect("error while running OkmCat");
}

#[cfg(all(test, windows))]
mod windows_zorder_tests {
    use super::*;
    use windows_sys::Win32::System::LibraryLoader::GetModuleHandleW;
    use windows_sys::Win32::UI::WindowsAndMessaging::{
        CreateWindowExW, DestroyWindow, SetWindowPos, HWND_TOPMOST, SWP_NOACTIVATE, SWP_NOMOVE,
        SWP_NOSIZE, WS_EX_NOACTIVATE, WS_EX_TOOLWINDOW, WS_EX_TOPMOST, WS_POPUP,
    };

    #[test]
    fn detects_and_recovers_topmost_zorder_without_stealing_focus() {
        let class_name: Vec<u16> = "STATIC\0".encode_utf16().collect();
        let title: Vec<u16> = "OkmCatZOrderTest\0".encode_utf16().collect();
        unsafe {
            let hinst = GetModuleHandleW(std::ptr::null());
            let ex = WS_EX_TOPMOST | WS_EX_TOOLWINDOW | WS_EX_NOACTIVATE;
            let model = CreateWindowExW(
                ex,
                class_name.as_ptr(),
                title.as_ptr(),
                WS_POPUP,
                100,
                100,
                200,
                200,
                std::ptr::null_mut(),
                std::ptr::null_mut(),
                hinst,
                std::ptr::null(),
            );
            let fg = CreateWindowExW(
                ex,
                class_name.as_ptr(),
                title.as_ptr(),
                WS_POPUP,
                120,
                120,
                200,
                200,
                std::ptr::null_mut(),
                std::ptr::null_mut(),
                hinst,
                std::ptr::null(),
            );
            assert!(!model.is_null() && !fg.is_null());
            assert!(win_is_topmost(model));
            assert!(win_is_topmost(fg));

            SetWindowPos(
                fg,
                HWND_TOPMOST,
                0,
                0,
                0,
                0,
                SWP_NOMOVE | SWP_NOSIZE | SWP_NOACTIVATE,
            );
            assert!(
                win_window_is_above(fg, model),
                "expected fg topmost window to be detected above model"
            );

            SetWindowPos(
                model,
                HWND_TOPMOST,
                0,
                0,
                0,
                0,
                SWP_NOMOVE | SWP_NOSIZE | SWP_NOACTIVATE,
            );
            assert!(
                !win_window_is_above(fg, model),
                "expected model to sit above fg after HWND_TOPMOST reassert"
            );

            SetWindowPos(fg, HWND_TOPMOST, 2000, 2000, 200, 200, SWP_NOACTIVATE);
            assert!(
                !win_window_is_above(fg, model),
                "non-overlapping fg window should never trigger topmost reorder"
            );

            SetWindowPos(
                model,
                std::ptr::null_mut(),
                300,
                -70,
                0,
                0,
                SWP_NOSIZE
                    | windows_sys::Win32::UI::WindowsAndMessaging::SWP_NOZORDER
                    | SWP_NOACTIVATE,
            );
            let mut rc = windows_sys::Win32::Foundation::RECT {
                left: 0,
                top: 0,
                right: 0,
                bottom: 0,
            };
            assert_ne!(
                windows_sys::Win32::UI::WindowsAndMessaging::GetWindowRect(model, &mut rc),
                0
            );
            assert_eq!(rc.top, -70, "SetWindowPos should place pet window cleanly at y=-70 without top-edge clamp");

            let _ = DestroyWindow(fg);
            let _ = DestroyWindow(model);
        }

        let _ = win_is_elevated();
    }

    #[test]
    fn win7_rounded_overlay_region_clips_menu_and_toast_cleanly() {
        use windows_sys::Win32::Graphics::Gdi::{DeleteObject, PtInRegion};
        let rects = vec![
            10, 10, 224, 310, 12,
            60, 8, 340, 42, 20,
        ];
        unsafe {
            let rgn = build_rounded_overlay_hrgn(&rects);
            assert!(!rgn.is_null(), "CreateRoundRectRgn + CombineRgn should produce valid HRGN");
            assert_ne!(PtInRegion(rgn, 100, 150), 0, "inside context menu");
            assert_ne!(PtInRegion(rgn, 200, 24), 0, "inside update toast");
            assert_eq!(PtInRegion(rgn, 10, 10), 0, "sharp 12px corner tip should be rounded off");
        assert_eq!(PtInRegion(rgn, 350, 200), 0, "empty area outside overlays must be clipped away");
        DeleteObject(rgn as _);
    }
}
}

#[cfg(test)]
mod side_menu_layout_tests {
    use super::compute_side_menu_pos;

    #[test]
    fn places_menu_to_left_of_bottom_right_cat_with_zero_overlap() {
        let pet = (1580, 620, 315, 410);
        let work = (0, 0, 1920, 1040);
        let menu = (266, 620);
        let (mx, my) = compute_side_menu_pos(pet, work, menu, 10, 10);
        assert_eq!(mx, 1580 - 266 - 10, "should open cleanly to the left of the cat");
        assert!(mx + menu.0 <= pet.0, "menu must NOT overlap the cat horizontally");
        assert_eq!(my, 620 + 410 - 620, "should align cleanly to cat bottom edge");
    }

    #[test]
    fn flips_menu_to_right_when_cat_sits_near_left_edge() {
        let pet = (16, 620, 315, 410);
        let work = (0, 0, 1920, 1040);
        let menu = (266, 620);
        let (mx, _my) = compute_side_menu_pos(pet, work, menu, 10, 10);
        assert_eq!(mx, 16 + 315 + 10, "should flip cleanly to the right of the cat");
        assert!(mx >= pet.0 + pet.2, "menu must NOT overlap the cat horizontally");
    }

    #[test]
    fn places_menu_above_cat_when_horizontal_space_is_tight() {
        let pet = (100, 560, 300, 300);
        let work = (0, 0, 520, 900);
        let menu = (266, 400);
        let (_mx, my) = compute_side_menu_pos(pet, work, menu, 10, 10);
        assert!(my + menu.1 <= pet.1, "should open cleanly above the cat");
    }

    #[test]
    fn drag_clamp_allows_cat_ears_to_reach_top_of_screen_without_losing_window() {
        let (x, y) = super::clamp_pet_drag_position(500, -140, 420, 440, 0, 0, 1920, 1080);
        assert_eq!(x, 500);
        assert_eq!(y, -75, "cat window should smoothly slide up by ~17% headroom so ears touch y=0");

        let (lx, by) = super::clamp_pet_drag_position(-500, 2000, 420, 440, 0, 0, 1920, 1080);
        assert_eq!(lx, -42);
        assert!(by <= 1080 - 290 && by >= 700, "pet body stays safely visible at bottom edge");
    }

    #[test]
    fn banner_hit_limit_covers_toast_at_mini_scales() {
        assert!((super::banner_hit_ry_limit(440.0) - 0.19).abs() < 1e-6);
        let lim36 = super::banner_hit_ry_limit(160.0);
        assert!(lim36 * 160.0 >= 53.9 && lim36 <= 0.55);
        let lim20 = super::banner_hit_ry_limit(95.0);
        assert!((lim20 - 0.55).abs() < 1e-6);
    }

    #[test]
    fn click_through_lock_persists_in_settings_json() {
        let mut s = crate::config::AppSettings::default();
        s.click_through_locked = true;
        let json = serde_json::to_string(&s).expect("serialize settings");
        let parsed: crate::config::AppSettings = serde_json::from_str(&json).expect("deserialize settings");
        assert!(parsed.click_through_locked, "clickThroughLocked must round-trip as true");
    }
}
