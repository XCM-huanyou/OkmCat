# 第 00 章：环境与骨架

> 对应真实文件：`package.json`、`vite.config.ts`、`src-tauri/Cargo.toml`、`src-tauri/tauri.conf.json`、`index.html`

## 目标

10 分钟内跑起一个「空壳桌面应用」：一个什么都没有的窗口，但已经是 Tauri 工程，后面每一章都往里填内容。

## 1. 建工程

官方脚手架最省事：

```powershell
npm create tauri-app@latest my-pet -- --template vanilla-ts
cd my-pet
npm install
```

四个选项里选：

- 语言：**TypeScript / JavaScript**
- 包管理：npm
- UI 模板：**Vanilla**
- 样式：无

为什么不用 React？桌宠的界面是**一块 canvas + 一个右键菜单**，没有列表、没有路由、没有复杂状态树。上框架只会给你多一层 `useEffect` 的心智负担。OkmCat 全程手写 DOM，`src/main.ts` 一个文件管完。

## 2. 认识四份配置

### `package.json`

```json
{
  "type": "module",
  "scripts": {
    "dev": "vite",
    "build": "tsc && vite build",
    "tauri": "tauri",
    "tauri:dev": "tauri dev",
    "tauri:build": "tauri build"
  }
}
```

`type: module` 必须加，否则 Vite 配置里的 `export default` 会报错。

### `vite.config.ts`

```ts
import { defineConfig } from 'vite';

export default defineConfig({
  clearScreen: false,
  server: {
    port: 1420,
    strictPort: true,
    watch: { ignored: ['**/src-tauri/**'] },
  },
});
```

三个关键点：

- `strictPort`：端口被占就直接失败，而不是偷偷换成 1421——否则 Tauri 会连到错误地址，白屏，你还以为是 Rust 的问题。
- `watch.ignored`：**必须忽略 `src-tauri`**，否则 Rust 编译产物会触发 Vite 重载，形成无限循环。
- `clearScreen: false`：保留 Rust 的编译输出。

### `src-tauri/Cargo.toml`

```toml
[package]
name = "my-pet"
version = "0.1.0"
edition = "2021"          # 注意：只能是 2021 / 2024

[lib]
name = "my_pet_lib"
crate-type = ["staticlib", "cdylib", "rlib"]

[build-dependencies]
tauri-build = { version = "2", features = [] }

[dependencies]
tauri = { version = "2", features = ["tray-icon", "image-png"] }
serde = { version = "1", features = ["derive"] }
serde_json = "1"
```

> ⚠️ **真实翻车**：OkmCat 曾经把 `edition` 误改成 `2026`，`cargo` 直接解析失败，整条构建流水线中断，只能回滚（提交 `279d779`）。Rust 的 edition 只有 `2015 / 2018 / 2021 / 2024`，不是年份，别随手改。

`crate-type` 里那三个是 Tauri 的硬性要求：`staticlib`（iOS）、`cdylib`（Android）、`rlib`（桌面）。少一个，移动端就编不出来。

## 3. 最小入口

`index.html` 里只留一块画布：

```html
<!doctype html>
<html lang="zh-CN">
  <body style="margin:0;background:transparent;overflow:hidden">
    <canvas id="pet-canvas"></canvas>
    <script type="module" src="/src/main.ts"></script>
  </body>
</html>
```

`src/main.ts` 先只做一件事——把画布铺满并画个圆，证明渲染链路是通的：

```ts
const canvas = document.getElementById('pet-canvas') as HTMLCanvasElement;
const ctx = canvas.getContext('2d')!;

function resize() {
  const dpr = window.devicePixelRatio || 1;
  canvas.width = window.innerWidth * dpr;
  canvas.height = window.innerHeight * dpr;
  canvas.style.width = `${window.innerWidth}px`;
  canvas.style.height = `${window.innerHeight}px`;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
resize();
window.addEventListener('resize', resize);

function frame() {
  ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
  ctx.beginPath();
  ctx.arc(window.innerWidth / 2, window.innerHeight / 2, 80, 0, Math.PI * 2);
  ctx.fillStyle = '#42a4f4';
  ctx.fill();
  requestAnimationFrame(frame);
}
frame();
```

`setTransform(dpr,...)` 这一行是全书的伏笔：后面所有绘制都工作在**逻辑像素**里，不用到处乘 `dpr`。

## 4. Rust 侧骨架

`src-tauri/src/main.rs` 只转调 lib：

```rust
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

fn main() {
    my_pet_lib::run()
}
```

`windows_subsystem = "windows"` 这句在 release 下**必须加**，否则会带着一个黑色控制台窗口，丑且会被用户当成病毒。

`src-tauri/src/lib.rs`：

```rust
pub fn run() {
    tauri::Builder::default()
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
```

## 5. 跑起来

```powershell
npm run tauri:dev
```

第一次会编译 Rust，1–3 分钟（后面增量是秒级）。成功的话你会看到一个**白色空白窗口**——这正是第 02 章要消灭的东西。

## 验收

- [ ] `npm run tauri:dev` 能起窗口
- [ ] 窗口中央有个蓝圆
- [ ] 没有黑色控制台窗口
- [ ] 改 `main.ts` 的颜色能热更新

## 本章踩坑

| 现象 | 原因 | 解决 |
|---|---|---|
| 白屏 + 控制台 `ERR_CONNECTION_REFUSED` | Vite 端口变了 | `strictPort: true` |
| 无限重载 | 没忽略 `src-tauri` | `watch.ignored` |
| `error: failed to parse manifest` | edition 写错 | 改回 `2021` |
| 编译卡在 `link.exe` 报错 | 缺 MSVC 生成工具 | 重装 Rust，勾选 VS Build Tools |

下一章：[架构：谁来感知，谁来表现 →](01-architecture.md)