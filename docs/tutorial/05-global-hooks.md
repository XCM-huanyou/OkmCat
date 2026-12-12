# 第 05 章：全局键鼠钩子

> 对应真实文件：`src-tauri/src/input_hook.rs`（约 2400 行，全书最"底层"的一章）

## 目标

不管焦点在浏览器、IDE 还是游戏里，只要用户敲键盘、动鼠标，你的猫都能感知到。

## 1. 网页 `keydown` 为什么不行

`document.addEventListener('keydown')` 只在**你的窗口有焦点**时触发。桌面宠物是一个 `focus: false`、`skipTaskbar` 的悬浮窗，用户 99% 的时间不在它身上打字。所以必须跳出 WebView，去系统层面监听。

Windows 的入口是 `SetWindowsHookEx(WH_KEYBOARD_LL, ...)`——低级键盘钩子，全局生效。

## 2. 最小可用的钩子

```rust
use std::sync::OnceLock;
use std::sync::mpsc::{channel, Sender};
use windows_sys::Win32::Foundation::{LPARAM, LRESULT, WPARAM};
use windows_sys::Win32::UI::WindowsAndMessaging::{
    CallNextHookEx, DispatchMessageW, GetMessageW, SetWindowsHookExW,
    TranslateMessage, KBDLLHOOKSTRUCT, MSG, WH_KEYBOARD_LL, WM_KEYDOWN, WM_KEYUP, WM_SYSKEYDOWN,
};

// 全局发送端：钩子回调里唯一允许做的事就是往这里塞事件
static TX: OnceLock<Sender<RawEvent>> = OnceLock::new();

pub enum RawEvent {
    KeyDown { vk: u32, repeat: bool },
    KeyUp { vk: u32 },
}

unsafe extern "system" fn keyboard_proc(code: i32, wparam: usize, lparam: isize) -> isize {
    if code >= 0 {
        let kb = &*(lparam as *const KBDLLHOOKSTRUCT);
        let msg = wparam as u32;
        if let Some(tx) = TX.get() {
            match msg {
                WM_KEYDOWN | WM_SYSKEYDOWN => {
                    let _ = tx.send(RawEvent::KeyDown { vk: kb.vkCode, repeat: false });
                }
                WM_KEYUP => {
                    let _ = tx.send(RawEvent::KeyUp { vk: kb.vkCode });
                }
                _ => {}
            }
        }
    }
    CallNextHookEx(std::ptr::null_mut(), code, wparam, lparam)
}

pub fn start(app: tauri::AppHandle) {
    let (tx, rx) = channel::<RawEvent>();
    let _ = TX.set(tx);

    // ① 工作线程：真正处理事件（emit 到前端）
    std::thread::spawn(move || {
        for ev in rx {
            match ev {
                RawEvent::KeyDown { vk, repeat } => {
                    emit(&app, "keyDown", vk, repeat);
                }
                RawEvent::KeyUp { vk } => emit(&app, "keyUp", vk, false),
            }
        }
    });

    // ② 钩子线程：装钩子 + 跑消息泵
    std::thread::spawn(|| unsafe {
        let hook = SetWindowsHookExW(WH_KEYBOARD_LL, Some(keyboard_proc), std::ptr::null_mut(), 0);
        if hook.is_null() {
            eprintln!("装钩子失败，可能被杀软拦了");
            return;
        }
        let mut msg: MSG = std::mem::zeroed();
        while GetMessageW(&mut msg, std::ptr::null_mut(), 0, 0) > 0 {
            TranslateMessage(&msg);
            DispatchMessageW(&msg);
        }
    });
}
```

## 3. 三个必须理解的约束

### ① 回调里不能做重活

微软文档明确写：低级钩子回调超时（默认 1 秒内累计超预算）会被系统**静默摘掉钩子**。表现是「用了十分钟突然不响应了」，且没有任何报错。

所以回调里只允许 `tx.send(...)`。连 `serde_json::to_string` 都不能在里面做——那是工作线程的事。

### ② 必须有消息循环

`SetWindowsHookEx` 的钩子靠**安装它的那个线程的消息队列**驱动。如果线程 `return` 了，钩子立刻失效。所以必须 `GetMessageW` 死循环。

### ③ 钩子必须在有消息泵的线程装

不能随便扔到 Tokio 的 async 任务里。`std::thread::spawn` + 阻塞消息泵，是最稳的写法。

## 4. 事件桥接到前端

```rust
#[derive(serde::Serialize, Clone)]
#[serde(tag = "kind", rename_all = "camelCase")]
enum InputEvent {
    KeyDown { vk: u32, repeat: bool },
    KeyUp { vk: u32, repeat: bool },
    MouseMove { x: i32, y: i32, nx: f64, ny: f64 },
    MouseDown { button: String },
    MouseUp { button: String },
    MouseWheel { delta: i32 },
}

fn emit(app: &tauri::AppHandle, kind: &str, vk: u32, repeat: bool) {
    use tauri::Emitter;
    let _ = app.emit("kuro-input", InputEvent::KeyDown { vk, repeat });
}
```

前端：

```ts
import { listen } from '@tauri-apps/api/event';

await listen<InputEvent>('kuro-input', (e) => dispatchInput(e.payload));
```

**注意 `nx/ny`**：鼠标坐标同时给绝对像素和归一化 0–1。前端算「猫在该看哪」时用归一化值，因为猫不知道屏幕多大。

## 5. 去重：一个真实需求

Windows 上，一次按键可能产生**两条**事件：

- 原始 HID 通道（按 scan code）
- 虚拟键通道（按 vkCode）

早期版本会出现「按一下键，猫拍两下」。OkmCat 写了 `KeyDeduplicator`：

```rust
struct KeyDeduplicator {
    last: HashMap<u32, Instant>,
}

impl KeyDeduplicator {
    fn accept(&mut self, vk: u32, now: Instant) -> bool {
        if let Some(t) = self.last.get(&vk) {
            if now.duration_since(*t) < Duration::from_millis(12) {
                return false; // 12ms 内的同一键视为重复
            }
        }
        self.last.insert(vk, now);
        true
    }
}
```

12ms 是经验值：人手最快连击约 30ms 一次，12ms 不会误杀。

## 6. 鼠标：节流而不是全量

鼠标移动每秒可达 1000 次。全发给前端会让 WebView 卡死。所以要做**空间 + 时间双重节流**：

```rust
if ((px - lx).abs() > 1 || (py - ly).abs() > 1)      // 位移超过 1px
    && (lx == i32::MIN || now_ms.wrapping_sub(prev_ms) >= 24)  // 且距上次 >24ms
{
    // 发送
}
```

游戏模式下把间隔放宽到 50ms，进一步省资源。

> ⚠️ **真实翻车（就是这段代码）**：`lx` 的初值是 `i32::MIN` 当「未初始化」哨兵。`px - lx` 在 debug 模式下会整数溢出 panic。而 `extern "system"` 的钩子回调**不能 unwind**，panic 直接 abort 整个进程，退出码 `0xc0000409`（STATUS_STACK_BUFFER_OVERRUN）。
>
> 这个 bug 被 release 版的「溢出回绕」掩盖了，只有在 `cargo run`（debug）时才炸，所以我们本地一启动就崩。
>
> 修法：先转 i64 再减。
>
> ```rust
> let dx = (px as i64 - lx as i64).abs();
> let dy = (py as i64 - ly as i64).abs();
> ```
>
> 教训：**钩子回调和 FFI 边界里，任何算术都要防溢出**；用哨兵值时尤其危险。

## 7. 跨平台

| 平台 | API | 坑 |
|---|---|---|
| Windows | `SetWindowsHookExW` | 需消息泵；被杀软拦；x86/x64 位数要一致 |
| macOS | `CGEventTap` | 必须申请「辅助功能」权限；权限失效要引导用户重开 |
| Linux | `/dev/input/event*`（evdev） | 需要 `input` 用户组或 root；Wayland 下受限 |

这三个分支在 `input_hook.rs` 里用 `#[cfg(target_os = ...)]` 隔开，接口层统一成 `InputEvent`。

## 8. 还要处理的三件事

1. **Alt 键临时解锁穿透**：按住 Alt 时猫要让路（第 08 章细讲）。
2. **暂停开关**：托盘菜单「暂停输入」用 `SendMessage(hook_thread, WM_KURO_PAUSE_TOGGLE, ...)`，跨线程改状态必须走消息，不能直接改 `static mut`。
3. **修饰键 reconcile**：Win 键松开的消息有时会丢（系统截走），每 450ms 主动查一次 `GetAsyncKeyState` 校正。

## 验收

- [ ] 焦点在记事本/浏览器里打字，猫仍有反应
- [ ] 一次性按下 20 个键，猫不卡
- [ ] 改 debug 模式运行，不再 panic
- [ ] 拔掉键盘重插，钩子仍有效

## 本章踩坑

| 现象 | 原因 | 解决 |
|---|---|---|
| 用一会儿就没反应 | 回调超时被摘钩 | 回调只入队 |
| 按一下拍两下 | 双源重复 | KeyDeduplicator |
| debug 启动即崩 | 整数溢出 panic | i64 运算 / 防溢出 |
| 鼠标一动就卡 | 事件洪水 | 双重节流 |

下一章：[键盘与拍键动画 →](06-keyboard-paws.md)