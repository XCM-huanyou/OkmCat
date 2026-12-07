// 创作者: SUYUHUAN
// 创作灵感: 一次孤独时光的理解
// 联系方式: 18928465260@163.com

use std::ptr::NonNull;

use block2::RcBlock;
use objc2::MainThreadMarker;
use objc2_app_kit::{
    NSApplicationDidChangeScreenParametersNotification, NSNormalWindowLevel, NSScreen,
    NSStatusWindowLevel, NSWindow, NSWindowCollectionBehavior as Behavior,
};
use objc2_core_foundation::{CFRetained, CFUUID};
use objc2_foundation::{
    NSNotification, NSNotificationCenter, NSNumber, NSOperationQueue, NSPoint, NSRect, NSSize,
    NSString,
};
use tauri::menu::{CheckMenuItem, Submenu};
use tauri::{AppHandle, Emitter, Manager, WebviewWindow};

use crate::config::save_settings;
use crate::AppState;

const DISPLAY_ITEM_PREFIX: &str = "mac_display:";
const FREE_PLACEMENT_ITEM: &str = "mac_display_free";

#[link(name = "ColorSync", kind = "framework")]
extern "C" {
    fn CGDisplayCreateUUIDFromDisplayID(display: u32) -> Option<NonNull<CFUUID>>;
}

struct Display {
    id: String,
    name: String,
    visible_frame: NSRect,
}

struct DisplayMenu(Submenu<tauri::Wry>);

// 枚举 macOS 显示器
fn displays(mtm: MainThreadMarker) -> Vec<Display> {
    NSScreen::screens(mtm)
        .iter()
        .filter_map(|screen| {
            let number = screen
                .deviceDescription()
                .objectForKey(&NSString::from_str("NSScreenNumber"))?
                .downcast::<NSNumber>()
                .ok()?
                .unsignedIntValue();
            let id = unsafe { CGDisplayCreateUUIDFromDisplayID(number) }
                .map(|uuid| unsafe { CFRetained::from_raw(uuid) })
                .and_then(|uuid| CFUUID::new_string(None, Some(&uuid)))
                .map(|uuid| uuid.to_string())
                .unwrap_or_else(|| number.to_string());
            Some(Display {
                id,
                name: screen.localizedName().to_string(),
                visible_frame: screen.visibleFrame(),
            })
        })
        .collect()
}

// 选择目标显示器
fn target_display<'a>(displays: &'a [Display], preferred: Option<&str>) -> Option<&'a Display> {
    preferred
        .and_then(|id| displays.iter().find(|display| display.id == id))
        .or_else(|| displays.first())
}

// 获取原生 NSWindow 并执行闭包
fn with_native_window<T>(
    window: &WebviewWindow,
    action: impl FnOnce(MainThreadMarker, &NSWindow) -> T,
) -> Option<T> {
    let mtm = MainThreadMarker::new()?;
    let native = window.ns_window().ok()?.cast::<NSWindow>();
    let native = unsafe { native.as_ref()? };
    Some(action(mtm, native))
}

// 计算右下角窗口 frame
fn bottom_right_frame(visible: NSRect, size: NSSize) -> NSRect {
    const RIGHT_MARGIN: f64 = 28.0;
    const BOTTOM_MARGIN: f64 = 16.0;
    NSRect::new(
        NSPoint::new(
            (visible.origin.x + visible.size.width - size.width - RIGHT_MARGIN)
                .max(visible.origin.x),
            visible.origin.y + BOTTOM_MARGIN,
        ),
        size,
    )
}

// 摆放窗口到指定显示器右下角
pub fn place(window: &WebviewWindow, preferred: Option<&str>) -> bool {
    with_native_window(window, |mtm, native| {
        let connected = displays(mtm);
        let Some(display) = target_display(&connected, preferred) else {
            return false;
        };
        native
            .setFrameOrigin(bottom_right_frame(display.visible_frame, native.frame().size).origin);
        true
    })
    .unwrap_or(false)
}

// 保持锚点调整尺寸
pub fn resize_pinned(window: &WebviewWindow, width: f64, height: f64) {
    let window = window.clone();
    let _ = window.clone().run_on_main_thread(move || {
        let preferred = window
            .state::<AppState>()
            .settings
            .lock()
            .unwrap()
            .display_id
            .clone();
        let _ = with_native_window(&window, |mtm, native| {
            let size = NSSize::new(width, height);
            let mut frame = native.frame();
            let connected = displays(mtm);
            if let Some(display) = preferred
                .as_deref()
                .and_then(|id| target_display(&connected, Some(id)))
            {
                frame = bottom_right_frame(display.visible_frame, size);
            } else {
                frame.origin.x += frame.size.width - size.width;
                frame.size = size;
            }
            native.setFrame_display(frame, true);
        });
    });
}

// 判断窗口是否在某显示器角落
pub fn is_at_display_corner(window: &WebviewWindow, preferred: &str) -> bool {
    with_native_window(window, |mtm, native| {
        let connected = displays(mtm);
        let Some(display) = target_display(&connected, Some(preferred)) else {
            return true;
        };
        let frame = native.frame();
        let expected = bottom_right_frame(display.visible_frame, frame.size).origin;
        (frame.origin.x - expected.x).abs() <= 1.0 && (frame.origin.y - expected.y).abs() <= 1.0
    })
    .unwrap_or(true)
}

// 配置全屏空间行为与置顶
pub fn configure_fullscreen(window: &WebviewWindow, always_on_top: bool) {
    let window = window.clone();
    let _ = window.clone().run_on_main_thread(move || {
        let _ = with_native_window(&window, |_, native| {
            let mut behavior = native.collectionBehavior();
            behavior.remove(Behavior::MoveToActiveSpace | Behavior::Managed | Behavior::Transient);
            behavior.insert(Behavior::CanJoinAllSpaces | Behavior::Stationary);
            behavior.remove(
                Behavior::FullScreenPrimary
                    | Behavior::FullScreenAuxiliary
                    | Behavior::FullScreenNone,
            );

            if objc2::available!(macos = 13.0) {
                behavior.remove(Behavior::Primary | Behavior::Auxiliary);
                behavior.insert(Behavior::CanJoinAllApplications);
            } else {
                behavior.insert(Behavior::FullScreenAuxiliary);
            }

            native.setCollectionBehavior(behavior);
            native.setLevel(if always_on_top {
                NSStatusWindowLevel
            } else {
                NSNormalWindowLevel
            });
        });
    });
}

// 创建显示器选择菜单
pub fn create_display_menu(app: &AppHandle) -> tauri::Result<Submenu<tauri::Wry>> {
    let menu = Submenu::with_id(app, "mac_display_menu", "选择显示器", true)?;
    app.manage(DisplayMenu(menu.clone()));
    refresh_menu(app)?;

    let handle = app.clone();
    let observer = RcBlock::new(move |_: NonNull<NSNotification>| {
        restore_pinned_position(&handle);
        let _ = refresh_menu(&handle);
    });
    unsafe {
        NSNotificationCenter::defaultCenter().addObserverForName_object_queue_usingBlock(
            Some(NSApplicationDidChangeScreenParametersNotification),
            None,
            Some(&NSOperationQueue::mainQueue()),
            &observer,
        );
    }
    Ok(menu)
}

// 刷新显示器菜单
pub fn refresh_menu(app: &AppHandle) -> tauri::Result<()> {
    let Some(menu) = app.try_state::<DisplayMenu>() else {
        return Ok(());
    };
    let Some(mtm) = MainThreadMarker::new() else {
        return Ok(());
    };
    let preferred = app
        .state::<AppState>()
        .settings
        .lock()
        .unwrap()
        .display_id
        .clone();
    let connected = displays(mtm);
    let selected = preferred
        .as_deref()
        .and_then(|id| target_display(&connected, Some(id)));

    for index in (0..menu.0.items()?.len()).rev() {
        menu.0.remove_at(index)?;
    }
    for (index, display) in connected.iter().enumerate() {
        let label = if index == 0 {
            format!("{}（主显示器）", display.name)
        } else {
            format!("{}（显示器 {}）", display.name, index + 1)
        };
        let item = CheckMenuItem::with_id(
            app,
            format!("{DISPLAY_ITEM_PREFIX}{}", display.id),
            label,
            true,
            selected.is_some_and(|selected| selected.id == display.id),
            None::<&str>,
        )?;
        menu.0.append(&item)?;
    }
    let free = CheckMenuItem::with_id(
        app,
        FREE_PLACEMENT_ITEM,
        "自由摆放",
        true,
        preferred.is_none(),
        None::<&str>,
    )?;
    menu.0.append(&free)
}

// 恢复记忆中的窗口位置
pub fn restore_pinned_position(app: &AppHandle) {
    let preferred = app
        .state::<AppState>()
        .settings
        .lock()
        .unwrap()
        .display_id
        .clone();
    if let Some(id) = preferred.as_deref() {
        if let Some(window) = app.get_webview_window("main") {
            place(&window, Some(id));
        }
    }
}

// 处理显示器菜单点击
pub fn handle_display_menu(app: &AppHandle, item_id: &str) {
    let preferred = match item_id.strip_prefix(DISPLAY_ITEM_PREFIX) {
        Some(id) => Some(id.to_owned()),
        None if item_id == FREE_PLACEMENT_ITEM => None,
        None => return,
    };
    let Some(window) = app.get_webview_window("main") else {
        return;
    };
    if let Some(id) = preferred.as_deref() {
        if !place(&window, Some(id)) {
            return;
        }
    }
    let position = window.outer_position().ok();
    let state = app.state::<AppState>();
    let updated = {
        let mut settings = state.settings.lock().unwrap();
        settings.display_id = preferred;
        if let Some(position) = position {
            settings.x = Some(position.x);
            settings.y = Some(position.y);
        }
        save_settings(&settings);
        settings.clone()
    };
    let _ = refresh_menu(app);
    let _ = app.emit("okm-settings", updated);
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    // 测试:角落坐标计算
    fn corners_use_global_appkit_coordinates() {
        let visible = NSRect::new(NSPoint::new(-2304.0, 120.0), NSSize::new(2304.0, 1250.0));
        let frame = bottom_right_frame(visible, NSSize::new(260.0, 410.0));
        assert_eq!(frame.origin, NSPoint::new(-288.0, 136.0));
    }

    #[test]
    // 测试:显示器断开回退
    fn disconnected_preference_falls_back_to_primary() {
        let screen = |id: &str| Display {
            id: id.to_owned(),
            name: id.to_owned(),
            visible_frame: NSRect::default(),
        };
        let connected = [screen("main"), screen("external")];
        assert_eq!(
            target_display(&connected, Some("external")).unwrap().id,
            "external"
        );
        assert_eq!(
            target_display(&connected, Some("absent")).unwrap().id,
            "main"
        );
    }
}
