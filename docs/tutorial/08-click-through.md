# 第 08 章：点击穿透与命中测试

> 对应真实文件：`src-tauri/src/lib.rs`（命中测试主循环、`Alt` 解锁）、`src/catEngine.ts`（`hitTestKeyAtClientPoint`）

## 目标

猫所在的那块透明区域，**点空白处鼠标直接穿到桌面**，**点猫身上能摸、能戳、能右键**。

## 1. 问题在哪

一个 `transparent: true` 的窗口，视觉上透明，但**逻辑上仍然是一个矩形**。用户点击窗口范围内的任何位置，事件都被这个窗口接住，桌面图标点不到。

Windows 的开关是 `WS_EX_TRANSPARENT`：

```rust
use tauri::Manager;
window.set_ignore_cursor_events(true);   // 整个窗口对鼠标透明
```

问题：一旦全开，猫也摸不到了。

## 2. 解法：动态开关

思路很朴素——**每一帧判断鼠标在不在猫身上**：

- 不在 → `set_ignore_cursor_events(true)`，让路；
- 在   → `set_ignore_cursor_events(false)`，接住。

```rust
fn hit_test_loop(app: tauri::AppHandle) {
    let mut last_ignore = false;
    loop {
        std::thread::sleep(Duration::from_millis(16));   // 60Hz

        let Some(win) = app.get_webview_window("main") else { continue };
        let Ok(pos) = win.cursor_position() else { continue };
        let Ok(origin) = win.outer_position() else { continue };
        let Ok(size) = win.outer_size() else { continue };

        // 转成窗口内坐标
        let lx = pos.x - origin.x as f64;
        let ly = pos.y - origin.y as f64;

        let over = is_over_cat(&app, lx, ly, size.width as f64, size.height as f64);
        let ignore = !over;

        if ignore != last_ignore {
            let _ = win.set_ignore_cursor_events(ignore);
            last_ignore = ignore;
        }
    }
}
```

## 3. 怎么判断「在不在猫身上」

有两种做法，OkmCat 用的是第一种。

### 方案 A：形状集合（推荐，稳、快）

把猫分解成几个矩形/椭圆，任何一块命中就算命中：

```rust
fn is_over_cat(app: &AppHandle, lx: f64, ly: f64, w: f64, h: f64) -> bool {
    let scale = current_scale();
    let (bw, bh) = (420.0 * scale, 440.0 * scale);

    // 猫头（椭圆）
    let head_cx = w * 0.5;
    let head_cy = bh * 0.34;
    let (rx, ry) = (bw * 0.26, bh * 0.22);
    let in_head = ((lx - head_cx) / rx).powi(2) + ((ly - head_cy) / ry).powi(2) <= 1.0;

    // 身体（圆角矩形）
    let in_body = lx > w * 0.28 && lx < w * 0.72
               && ly > bh * 0.42 && ly < bh * 0.76;

    // 键盘（宽矩形）
    let in_kb = lx > w * 0.10 && lx < w * 0.90
             && ly > bh * 0.70 && ly < bh * 0.94;

    // 菜单打开时，整个菜单区域都要接管
    if menu_open() && in_menu(lx, ly) { return true; }

    in_head || in_body || in_kb
}
```

优点：极快（纯算术），不依赖任何前端状态，Rust 单方面就能算。

### 方案 B：像素掩码（更精确）

前端定期把 canvas 的 alpha 通道降采样成一张 `64×64` 的位图，通过命令传给 Rust。命中测试时查这张表。

```ts
// 前端每 200ms 上传一次
const small = ctx.getImageData(0, 0, w, h);
// 降采样 → Uint8Array(64*64) → invoke('set_hit_mask', { mask })
```

优点：猫的任何一根胡须都能精准命中。缺点：要传数据、要处理缩放、空闲时也要刷新。

OkmCat 选 A，因为「摸到猫耳朵尖」和「摸到耳朵旁边的空气」对体验没差别，而 B 会引入状态同步 bug。

## 4. 三个必须处理的边界

### ① 菜单打开时要整体接管

右键菜单弹出后，鼠标在菜单上要能点，但菜单是浮在猫旁边的。所以 `menu_open` 时命中区域要**临时扩大到菜单矩形**，且菜单关闭瞬间要把 `ignore` 恢复，否则菜单消失后那块区域还在挡鼠标。

```rust
if menu_open() {
    if in_menu(lx, ly) { return true; }
}
```

### ② 拖动中要全接管

用户按住猫拖动时，鼠标可能滑出猫的身体（快速甩），如果这时候 `ignore` 切成 true，拖动就断了。

```rust
if is_dragging() { return true; }
```

### ③ Alt 临时解锁

有些场景用户就是想操作猫背后的东西，但鼠标正好压在猫上。约定：**按住 Alt 时猫让路**。

```rust
// 由 input_hook 维护
if alt_held() { return false; }   // 强制穿透
```

Alt 键的按下/松开由钩子捕获（`VK_MENU = 0x12`），存一个 `AtomicBool`。

## 5. 右键菜单

`decorations: false` 之后没有系统标题栏，右键菜单要自己实现：

```ts
window.addEventListener('contextmenu', (e) => {
  e.preventDefault();
  invoke('open_context_menu', { x: e.clientX, y: e.clientY });
});
```

Rust 侧用 Tauri 的 `Menu` 构建，`popup` 到指定位置。注意菜单要**朝屏幕内翻转**：如果猫在屏幕右边缘，菜单得弹到左边去。

```rust
let menu_x = if cat_x + menu_w > screen_w { cat_x - menu_w } else { cat_x };
```

## 6. 一个隐蔽的坑：穿透状态和窗口重建

如果你做了「切换 3D/2D 时重建窗口」（不建议），重建后 `ignore_cursor_events` 会重置为 `false`，表现为「切完引擎后桌面点不到了」。要么不重建窗口，要么重建后立刻跑一次命中测试。

## 7. 性能

16ms 一次的循环，每次 3 次 Win32 调用（`GetCursorPos`、`GetWindowRect`、`SetWindowPos` 只在状态变化时）。开销约 0.05% CPU，可以忽略。

但如果你的命中形状很复杂（几百个多边形），要把循环降到 33ms，并加「鼠标没动就跳过」的短路：

```rust
if pos == last_pos { continue; }
```

## 验收

- [ ] 鼠标在猫旁边的透明区，能点击到桌面图标
- [ ] 鼠标移到猫头/身体/键盘上，能摸到、能右键
- [ ] 菜单打开时能正常点菜单项
- [ ] 按住 Alt，猫整体让路
- [ ] 快速拖动猫，不会中途断开

## 本章踩坑

| 现象 | 原因 | 解决 |
|---|---|---|
| 整块区域挡鼠标 | 没开 `ignore_cursor_events` | 动态开关 |
| 猫摸不到 | 一直 ignore | 命中时置 false |
| 菜单点不了 | 命中区没含菜单 | `menu_open` 分支 |
| 拖拽中断 | 甩出猫身 | `is_dragging` 全接管 |
| 切引擎后挡鼠标 | 窗口重建重置 | 重建后跑一次测试 |

下一章：[皮肤系统与 AI 捏猫 →](09-skin-system-mcp.md)