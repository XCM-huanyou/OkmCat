# 第 01 章：架构——谁来感知，谁来表现

> 对应真实文件：`src/main.ts`（前端总控）、`src-tauri/src/lib.rs`（后端编排）、`src-tauri/src/input_hook.rs`（感知层）

## 为什么先讲架构

桌面宠物最容易写崩的地方，是**把系统级的事和画面的事混在一坨**。一旦混了，你会遇到这些无法解释的现象：

- 打字快了猫就掉帧，因为钩子回调里在做绘制；
- 关掉窗口进程还在后台吃 CPU；
- 想加一个「游戏时自动戴耳机」，结果要改五个文件。

OkmCat 用一条很硬的边界避开了这些：**Rust 只负责「感知 + 窗口 + 对外协议」，前端只负责「表现」。** 两边通过 Tauri 的**事件**（Rust→前端）和**命令**（前端→Rust）通信。

## 一张图

```
        ┌─────────────── Rust 进程 ───────────────┐
        │                                         │
系统输入 → input_hook 线程（Win32 钩子）            │
        │      │ 去重 / 归一化 VK                   │
        │      ▼                                    │
        │   emit "kuro-input"  ─────────────────┐   │
        │                                       │   │
        │  privacy 线程（140ms 轮询密码框）      │   │
        │  game_detect 线程（前台进程识别）      │   │
        │  storage_watcher（配置文件 mtime）      │   │
        │  updater（后台检查更新）                │   │
        │  OBS HTTP/SSE 服务 :27421              │   │
        │  MCP HTTP/stdio 服务 :27420            │   │
        │                                         │   │
        └─────────────────────────────────────────┼──┘
                                                  ▼
                              ┌──────────── WebView ────────────┐
                              │  2D 引擎（Canvas，常驻）         │
                              │  3D 引擎（Three.js，按需加载）    │
                              └─────────────────────────────────┘
```

## 为什么是「多线程」而不是「多进程」

Rust 侧开了 5–6 个 `std::thread`，全部在一个进程内：

| 线程 | 职责 | 为什么必须独立 |
|---|---|---|
| 钩子线程 | 装 `SetWindowsHookEx` 消息泵 | 钩子必须有消息循环，且**回调不能阻塞**，否则整个系统输入变卡 |
| 隐私线程 | 140ms 轮询焦点元素 | 独立节奏，不能和绘制抢时间 |
| 游戏检测 | 1s 级轮询前台进程 | 同上 |
| 存储监听 | 监听配置文件变化 | 被 MCP / 外部编辑器改动后热重载 |
| 更新检查 | 启动后延迟查一次 | 网络请求，绝不能卡 UI |
| OBS/MCP 服务 | TCP 监听 | accept 阻塞，必须独立 |

关键点：**钩子回调里不能做任何重活**。Win32 低级钩子给每个回调的预算只有几毫秒，超时会被系统直接摘掉钩子（表现为「用一会儿就不响应了」）。所以 OkmCat 的回调里只做一件事——把事件塞进 `mpsc::Sender`，真正的处理在工作线程。

## 前端的两个引擎为什么要共存

- **2D（Canvas）**：常驻、极省电、启动快，是老机器和 Win7 的保底方案。
- **3D（Three.js）**：手办质感，但首次要下载 Three.js、要建 WebGL 上下文。所以**动态 `import()`**，用到才加载；WebGL 创建失败自动回落 2D。

两个引擎的方法签名刻意做成**一一对应**：

```ts
// 两者都实现这套接口
interface EngineLike {
  setRenderScale(scale: number): void;
  resize(): void;
  start(): void;
  stop(): void;
  onKeyDown(vk: number, repeat: boolean): void;
  onKeyUp(vk: number): void;
  onGlobalMouseMove(nx: number, ny: number): void;
  onWindowCursor(relX: number, relY: number, overCat: boolean): void;
  onMouseDown(button: string): void;
  onMouseUp(button: string): void;
  onMouseWheel(): void;
}
```

这样 `main.ts` 里只有一行判断，不用到处写 `if (is3d)`：

```ts
function dispatchInput(p: InputEvent): void {
  const e = active3d ? engine3d : engine;
  switch (p.kind) {
    case 'keyDown': e.onKeyDown(p.vk, p.repeat); break;
    case 'keyUp':   e.onKeyUp(p.vk); break;
    // ...
  }
}
```

> 这是全书最值钱的一条设计经验：**先定接口，再写实现**。两个渲染后端共享同一个接口，你才能在半年后加第三个（比如 2.5D 伪立体）而不动调度层。

## 事件与命令清单

### Rust → 前端（事件）

| 事件 | 载荷 | 用途 |
|---|---|---|
| `kuro-input` | `InputEvent` | 键鼠原始事件 |
| `kuro-settings` | `AppSettings` | 设置全量下发 |
| `okm-cats` | `CatSkinConfig[]` | 皮肤列表变更 |
| `kuro-privacy` | `bool` | 是否在密码框 |
| `kuro-game-active` | `{active,name}` | 是否在游戏 |
| `kuro-update-status` | `{stage,message,info}` | 更新进度 |

### 前端 → Rust（命令）

读写设置、取皮肤、开菜单、拖拽、缩放、检查更新、退出……共 30 多个，第 08、10 章会用到其中一部分。

## 目录约定

```
src/                 前端
  catEngine.ts       2D 引擎（最核心）
  catEngine3d.ts     3D 引擎
  keyboardLayout.ts  键盘数据模型（纯数据，无依赖）
  catSkins.ts        皮肤类型 + 缺省推导
  main.ts            桌面端总控
src-tauri/src/       Rust
  lib.rs             编排层：窗口、命令、线程启动
  input_hook.rs      全局钩子
  config.rs          设置持久化
  cats.rs            内置皮肤（由脚本生成）
```

一条铁律：**`keyboardLayout.ts` 和 `catSkins.ts` 不许 import 任何引擎代码**。它们是纯数据 + 纯函数，被 2D、3D、官网、MCP 同时引用。一旦它们依赖了 `catEngine`，整个依赖图就会成环。

## 验收

此刻你只需要能回答三个问题：

1. 钩子回调里能不能画图？——**不能**，只入队。
2. 2D 和 3D 谁常驻？——2D 常驻，3D 按需。
3. 皮肤定义放在哪？——`catSkins.ts`，且不依赖引擎。

下一章：[透明置顶窗口 →](02-transparent-window.md)