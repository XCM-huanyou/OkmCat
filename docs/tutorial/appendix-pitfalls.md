# 附录：踩坑集

> 这 10 个坑全部来自 OkmCat 仓库的真实事故（提交记录可查）。每一个都能让你卡半天。

---

## 1. 钩子回调里的整数溢出，直接 abort 进程

**现象**：`npm run tauri:dev` 编译通过，启动瞬间退出，退出码 `0xc0000409`；但安装版能正常跑。

**栈**：

```
thread '<unnamed>' panicked at src\input_hook.rs:689:25:
attempt to subtract with overflow
thread caused non-unwinding panic. aborting.
```

**原因**：

```rust
static LAST_HOOK_MOUSE_X: AtomicI32 = AtomicI32::new(i32::MIN); // 哨兵值
...
if ((px - lx).abs() > 1 || ...)   // px=500, lx=i32::MIN → 溢出
```

- debug 构建默认开 `overflow-checks`，`i32::MIN` 参与减法必 panic；
- release 构建溢出回绕，`500 - i32::MIN` 得到一个巨大的数，恰好 `abs()` 也是正数，逻辑「碰巧」正确，所以线上没暴露；
- `extern "system"` 的钩子回调**不允许 unwind**，panic 直接 abort。

**修法**：先转 i64。

```rust
let dx = (px as i64 - lx as i64).abs();
let dy = (py as i64 - ly as i64).abs();
if (dx > 1 || dy > 1) { ... }
```

**教训**：

- 任何 `extern "system"` / `extern "C"` 函数里都要 `catch_unwind` 或杜绝 panic；
- 用哨兵值时，先想「它会不会参与算术」；
- **release 能跑不等于没 bug**，CI 必须跑一次 debug 构建的冒烟测试。

---

## 2. Cargo edition 写成 2026，整条流水线崩

**现象**：`cargo` 报 `failed to parse manifest`，构建中断，只能回滚。

**原因**：有人把 `edition = "2021"` 改成了 `"2026"`。Rust 的 edition 只有 `2015 / 2018 / 2021 / 2024`，是**语言版本**不是年份。

**教训**：升级工具链时，别顺手改 edition。真要升，先读 release notes，再单独一个 PR。

---

## 3. 版本号四处不一致，自动更新装错包

**现象**：`tauri.conf.json` 写 `2.0.0`，但 `target/release/bundle/` 里残留 `OkmCat_5.1.0` 的安装包。

**后果**：如果发布时资产名和 `updater.rs` 的匹配规则不一致，108 键用户可能拿到 65 键版，或者 mac 用户拿到 exe。

**修法**：

- 版本号用脚本统一 bump（`package.json` / `Cargo.toml` / `tauri.conf.json` / tag）；
- CI 加校验：产物文件名必须在 updater 的期望列表里，否则 fail。

---

## 4. 前端和后端各存一份内置皮肤，逐渐不一致

**现象**：官网显示 7 只猫，桌面端还是 5 只旧配色。

**原因**：`builtinCats.ts` 和 `cats.rs` 是两份手写数据。

**修法**：`scripts/sync-cats-rs.py` 从 TS 生成 Rust，前端是唯一来源。改皮肤只改一处，跑一次脚本。

**教训**：**任何重复的配置都是定时炸弹**。要么单一来源 + 生成，要么运行时请求。

---

## 5. Vite 监听 `src-tauri`，无限重载

**现象**：改一行前端代码，页面刷新几十次。

**原因**：Vite 的 `watch` 默认监听全项目，Rust 编译产物一变化就触发 HMR。

**修法**：

```ts
server: { watch: { ignored: ['**/src-tauri/**'] } }
```

---

## 6. 透明窗口里的白底、灰雾、滚动条

三个独立问题，经常同时出现：

| 现象 | 原因 | 修法 |
|---|---|---|
| 透明区发白 | `html/body` 默认白色 | `background: transparent !important` |
| 窗口一圈灰雾 | Windows 11 系统阴影 | `shadow: false` |
| 右下角灰块 | 内容溢出出滚动条 | `overflow: hidden` |

---

## 7. 弹簧在低帧率下发散

**现象**：用户开省电模式，猫突然消失（坐标变成 `Infinity`）。

**原因**：显式欧拉积分，`dt` 大了数值不稳定。

**修法**：固定子步 `n = ceil(dt * 240)`，并且入口处 `dt = Math.min(0.05, dt)`。

---

## 8. 命中测试漏了「拖动中」

**现象**：快速拖动猫，拖到一半鼠标脱离。

**原因**：鼠标甩出猫身，命中测试判定「不在猫上」，于是 `ignore_cursor_events(true)`，拖动事件被切断。

**修法**：`is_dragging()` 时无条件接管。

同类问题还有：菜单打开、Alt 按下、窗口重建。**任何「临时交互态」都要在命中测试里特判。**

---

## 9. 密码框守卫误判 / 漏判

**现象**：在普通输入框打字，猫突然闭眼（误判）；在密码框打字，猫还在拍键（漏判）。

**原因**：只靠「控件类名包含 Edit」判断太粗；某些现代应用（Electron、Qt）根本不用原生 Edit 控件。

**修法**：双保险。

1. 经典 Win32：`GetGUIThreadInfo` 取焦点 hwnd → 类名 `Edit/RichEdit*` → 检查 `ES_PASSWORD` 且非多行；
2. UI Automation：取焦点元素的 `CurrentIsPassword` + 控件类型 `Edit` + 高度在 8–140px 的合理范围。

再加上**连续 2 次判定才生效**的去抖。

---

## 10. 3D 首屏同步加载 Three.js

**现象**：启动白屏 1 秒。

**原因**：`import { ... } from 'three'` 写在了入口文件顶部。

**修法**：

```ts
const { OkmCatEngine3D } = await import('./catEngine3d');
```

并且检测 WebGL，失败回落 2D。

---

## 附：调试小抄

| 需求 | 做法 |
|---|---|
| 看 Rust 日志 | `RUST_BACKTRACE=1 npm run tauri:dev`，输出在终端 |
| 看前端日志 | 右键猫 → 打开 DevTools（开发模式下 F12） |
| 模拟打字 | 启动参数 `--demo`，自动演示打字/鼠标 |
| 解除穿透 | 启动参数 `--unlock` |
| 端口被占 | MCP `27420`、OBS `27421`、下载统计 `28460`、Vite `1420` |
| 看设置文件 | `%APPDATA%\okm-cat-pet\settings.json` |
| 看皮肤文件 | 同目录 `cats.json` |
| 重生成图标 | `python scripts/build-brand-assets.py` |
| 同步皮肤到 Rust | `python scripts/sync-cats-rs.py` |

---

## 最后

写桌面宠物，80% 的难度在「系统层」：钩子、透明、穿透、权限。剩下 20% 才是画猫。

把这本书里的四根支柱吃透——

1. **Rust 感知，前端表现**（第 01 章）
2. **弹簧而不是补间**（第 04 章）
3. **动态命中测试**（第 08 章）
4. **皮肤即数据**（第 09 章）

——你就能做出任何形态的桌面伴侣：猫、狗、机器人、甚至一只会跟着你敲代码的像素外星人。

祝你的宠物早日爬上别人的屏幕。