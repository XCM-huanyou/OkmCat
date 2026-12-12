# 第 02 章：透明置顶窗口

> 对应真实文件：`src-tauri/tauri.conf.json`、`src-tauri/src/lib.rs`（`BASE_WIDTH` 等常量）

## 目标

把第 00 章那个白窗口，变成一个**无边框、无阴影、背景全透明、始终置顶、不进任务栏、启动时抢焦点**的「悬浮层」。

## 1. 窗口配置

Tauri 的窗口属性写在 `tauri.conf.json` 的 `app.windows[0]` 里：

```json
{
  "app": {
    "windows": [
      {
        "label": "main",
        "title": "OkmCat",
        "width": 420,
        "height": 440,
        "resizable": false,
        "decorations": false,
        "transparent": true,
        "shadow": false,
        "alwaysOnTop": true,
        "skipTaskbar": true,
        "focus": false,
        "additionalBrowserArgs": "--autoplay-policy=no-user-gesture-required"
      }
    ]
  }
}
```

逐条解释，每条都踩过坑：

| 属性 | 值 | 为什么 |
|---|---|---|
| `decorations: false` | 关 | 去掉标题栏和边框，否则透明也白搭 |
| `transparent: true` | 开 | 允许窗口 alpha 通道 |
| `shadow: false` | 关 | Windows 11 会给无边框窗口加投影，透明背景下会看到一圈灰雾 |
| `alwaysOnTop: true` | 开 | 桌面宠物必须在最前 |
| `skipTaskbar: true` | 开 | 不能出现在任务栏，它不是「应用窗口」 |
| `focus: false` | 关 | **启动时不抢焦点**，否则你正打字会被打断 |
| `resizable: false` | 关 | 缩放由程序按比例算，不允许用户拖动边框 |
| `additionalBrowserArgs` | 自动播放 | 呼噜声/语音需要，否则 WebView 会拦下无手势的音频 |

## 2. 逻辑尺寸与缩放

OkmCat 定死了一套基准尺寸，Rust 和前端共用：

```rust
// src-tauri/src/lib.rs
pub const BASE_WIDTH: f64 = 420.0;
pub const BASE_HEIGHT: f64 = 440.0;
pub const BASE_WIDTH_108: f64 = 540.0;   // 108 键配列更宽
pub const BASE_HEIGHT_108: f64 = 456.0;
pub const MIN_WINDOW_WIDTH: f64 = 100.0;
pub const MIN_WINDOW_HEIGHT: f64 = 100.0;

pub fn window_dimensions(layout: &str, scale: f64) -> (f64, f64) {
    let (bw, bh) = if layout == "108" {
        (BASE_WIDTH_108, BASE_HEIGHT_108)
    } else {
        (BASE_WIDTH, BASE_HEIGHT)
    };
    let s = scale.clamp(0.20, 1.50);
    ((bw * s).round().max(MIN_WINDOW_WIDTH),
     (bh * s).round().max(MIN_WINDOW_HEIGHT))
}
```

两个细节值得学：

1. **`clamp(0.20, 1.50)`**：缩放范围写死。小于 20% 猫会糊成一团，大于 150% 会占半个屏。
2. **`max(MIN_WINDOW_*)`**：Windows 对极小的分层窗口有怪异行为，设个下限保平安。

## 3. 让画布真正透明

窗口透明 ≠ 页面透明。你的 `<body>` 和 `<html>` 默认是白色，必须一起改：

```css
html, body {
  margin: 0;
  padding: 0;
  background: transparent !important;
  overflow: hidden;
  user-select: none;
  -webkit-user-select: none;
  cursor: default;
}
canvas {
  display: block;
  background: transparent;
}
```

`overflow: hidden` 防止出现滚动条——在透明窗口里，滚动条会渲染成一个诡异的灰色方块。

`user-select: none` 防止拖动时选中文字。

## 4. 启动位置：贴右下角

第一次启动要落在屏幕右下角，且要记住用户拖到哪了。核心逻辑：

```rust
fn default_bottom_right_position(win_w: i32, win_h: i32, _scale: f64) -> (i32, i32) {
    // 用 winit / GetSystemMetrics 拿工作区
    // x = work_area.right - win_w - margin
    // y = work_area.bottom - win_h - margin
}
```

真实实现要处理**多显示器**：得用「鼠标所在的那块屏」还是「主屏」？OkmCat 的做法是——如果上次保存了 `x/y` 且在某个显示器范围内，就还原；否则落到**主显示器工作区右下角**（注意是 `working area` 不是 `bounds`，否则会被任务栏盖住）。

> Win11 有个坑：`GetSystemMetrics(SM_CYSCREEN)` 返回的是含任务栏的完整高度，用它会算到任务栏下面去。要用 `SystemParametersInfo(SPI_GETWORKAREA)`。

## 5. Windows 的透明依赖 DWM

`transparent: true` 在 Win8+ 上用的是 DWM 合成的分层窗口，正常。

但 **Windows 7 没有 DWM 的逐像素 alpha**（`WS_EX_LAYERED` + `UpdateLayeredWindow` 才行）。OkmCat 因此专门写了 `win7_layered.rs`：把窗口挪到屏幕外，自己用 GDI 画一张 DIB，再通过 `UpdateLayeredWindow` 贴上去。

第 10 章才会碰它。现在你只要知道：**透明功能要按系统版本分支**。

## 6. 一个常见错觉：`alwaysOnTop` 不够

用户切到全屏游戏、或者别的置顶软件一启动，你的猫就被盖住了。真正的置顶需要周期性「re-assert」：

```rust
// 每 450ms 检查一次，如果发现自己不在最上层，就重新 SetWindowPos
fn win_gentle_reassert_topmost(win: &WebviewWindow) { /* ... */ }
```

注意是**gentle**：不能每次都 `SetWindowPos(HWND_TOPMOST)`，那会把用户当前窗口的焦点抢走。正确做法是先判断自己是否已经被盖住（`GetWindow(hwnd, GW_HWNDPREV)` 系列），盖住了才动。

## 验收

- [ ] 窗口没有任何边框、标题栏、阴影
- [ ] 窗口背后的桌面/浏览器能透过透明区看见
- [ ] 任务栏里没有它的图标
- [ ] 启动时不抢你正在打字的焦点
- [ ] 拖到别处，重启后回到原位

## 本章踩坑

| 现象 | 原因 | 解决 |
|---|---|---|
| 透明区是白色 | `html/body` 没设透明 | `background: transparent !important` |
| 周围一圈灰雾 | 系统阴影 | `shadow: false` |
| 出现滚动条灰块 | 内容溢出 | `overflow: hidden` |
| 全屏游戏里被盖住 | 只在启动时置顶 | 周期性 re-assert |
| 位置压到任务栏 | 用了 `SM_CYSCREEN` | 改用工作区矩形 |

下一章：[用 Canvas 画一只猫 →](03-canvas-cat.md)