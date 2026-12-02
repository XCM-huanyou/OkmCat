# OkmCat（OK猫）项目全景学习笔记

> 仓库：`github.com/XCM-huanyou/OkmCat`，当前声明版本 **2.0.0**，MIT 许可。

---

## 1. 一句话定位

一只住在屏幕右下角的 **OK蓝猫桌面打字宠物**：你敲键盘它挥爪拍键，你动鼠标它转头盯梢，空闲闭眼微笑，快速晃鼠标会睁大蓝眼睛。本质是 **Tauri v2（Rust 原生全局键鼠钩子）+ Three.js 3D / Canvas 2D 双渲染引擎** 的透明置顶轻量桌面应用，覆盖 Windows / macOS / Linux / Android。

---

## 2. 技术栈与目录地图

| 目录 | 职责 |
|---|---|
| `src/` | 前端渲染与交互（2D 引擎、3D 引擎、键盘布局、皮肤系统、音频、演奏、夸夸机器人） |
| `src-tauri/` | Rust 后端（全局输入钩子、隐私守卫、游戏检测、窗口/托盘、OBS 服务、MCP 服务、更新器、Win7 逐像素透明） |
| `android/` | 安卓原生外壳（无障碍服务 + 悬浮窗 WebView，复用同一套前端） |
| `website/` | 产品官网（在线试玩、下载、MCP 介绍、下载统计服务） |
| `scripts/` | 品牌图标生成、macOS 签名辅助 |
| `.github/workflows/release.yml` | 三平台自动发布流水线 |
| `index.html` / `menu.html` / `obs.html` / `android-web.html` / `icon-render.html` | 五个入口页面 |

技术栈：TypeScript + Vite 6 + Three.js 0.187、Tauri 2、`windows-sys`/`windows` crate（Win32）、`objc2`（macOS）、Python(PIL) 生成图标、Kotlin/AndroidX 安卓端。

---

## 3. 总体架构与数据流

```
系统键鼠
  │  Rust 全局钩子（WH_KEYBOARD_LL / CGEventTap / evdev）
  ▼
input_hook：去重（KeyDeduplicator）→ 统一 VK 码
  │  emit "okm-input"
  ▼
前端 main.ts：dispatchInputEvent
  ├─ 2D  OkmCatEngine（Canvas 2D，主引擎）
  └─ 3D  OkmCatEngine3D（Three.js，按需动态 import）
        │
        ├─ 键盘按键下沉/高亮、尾巴拍键、气泡、摸头呼噜+“爱你”
        └─ 状态回流：invoke 命令 / listen 事件

旁路线程（Rust）：
  privacy（140ms 轮询密码框）→ "okm-privacy"
  game_detect（前台进程识别） → "okm-game-active"
  storage_watcher（settings.json/cats.json mtime）→ 热重载
  updater（后台检查）→ "okm-update-status"
  obs HTTP+SSE 服务 → OBS 浏览器源
  mcp HTTP/stdio 服务 → AI 捏猫、改设置
```

关键设计：**前端只负责「表现」，Rust 负责「感知 + 窗口 + 外部协议」**；两者通过 Tauri 事件与命令双向通信。2D 是常驻默认引擎，3D 首次切换时才动态加载，WebGL 失败自动回落 2D。

---

## 4. 前端：2D 引擎（`src/catEngine.ts`，约 5000 行，绝对核心）

### 4.1 坐标系与尺寸
- 逻辑画布 `LOGICAL_W=420 × LOGICAL_H=440`；108 配列基础窗口为 `540 × 456`（Rust 端同一组常量）。
- 键盘以「单位 u」建模：65% 为 `15u × 5 行`，108 为 `22.7u × 6.25 行`（导航区 x=15.35，小键盘 x=18.7）。
- 渲染缩放由 Rust 窗口尺寸 + `devicePixelRatio` 决定，缩放范围 20%–150%（OBS 可到 200%）。

### 4.2 弹簧驱动的「活体感」
所有姿态量都走自研 `Spring`（频率 + 阻尼 + 冲量）而非线性插值，这是「手办活了」的关键：

| 弹簧 | 作用 |
|---|---|
| `eyeXSpring / eyeYSpring` | 眼珠跟随鼠标、键盘落点 |
| `earPerkSpring` | 耳朵竖立/警觉 |
| `headTiltSpring / faceTurnSpring` | 歪头、转头盯梢 |
| `spineLeanSpring / hunchSpring` | 打字前倾、弓背 |
| `squashSpring` | 按压/落地挤压回弹 |
| `curiousSpring / crossSpring` | 好奇、生气（炸毛） |
| `deskHopSpring` | 桌面小跳 |
| `headsetSpring` | 戴/摘耳机过渡 |

### 4.3 行为状态机
- **打字**：`onKeyDown(vk, repeat)` 解析出 `KeySpec`，分配左/右爪拍键，键帽下沉 + 蓝色高亮 + 冒气泡（可关）；打字越猛，`typingHunch / typingSway / bodyBob` 越明显。
- **摸头**：窗口内光标在猫身上停留/移动积累 `petStrokes` → 呼噜强度上升 → 语音说「爱你」，呼噜声与语音并行。
- **好奇**：`recordPointerSpeed` 检测快速晃鼠标 → `triggerCuriousDemo`，睁大「眼白 + 蓝瞳」。
- **生气**：短时间内反复戳 → `annoy` 累加 → 交叉眼 `isCross`、尾巴拍桌 `onTailDeskSlam`。
- **睡眠**：长时间无输入进入 `asleep`，呼吸幅度缓入，飘 `z` 粒子。
- **眨眼**：`nextBlinkAt` 随机调度 + `blinkProgress`。
- **鼠标**：移动让眼睛/头追光标；左/右/中键有按压弹簧 + 颜色徽标；滚轮有闪光。
- **演示**：`triggerCuriousDemo / triggerCrossDemo / triggerSleepDemo` 供官网试玩与调试。

### 4.4 绘制管线（分层顺序）
尾巴 → 身体（呼吸/挤压/倾斜）→ 耳机（后层）→ 头 → 眼睛（闭眼∩笑 / 睁眼白+蓝瞳 / 生气交叉）→ 耳机（前层）→ 桌面小鼠标 → 键盘 → 手臂（胖臂/弯爪两套姿态）→ 爪子 → 键帽气泡 → 鼠标徽标 → 特效粒子。
另有 `drawCustomCatBody / drawCustomEyes / drawCustomPlumpArm / drawCustomBentArm` 一套**完全由皮肤 JSON 数据驱动**的通用绘制分支，即「MCP 捏猫」能实时生效的原因。

### 4.5 尾巴拍键（`TailKeyMode`）
- `smart` 智能第三只手：双手忙不过来 / 刚敲完回车时自动出尾；
- `custom`：只拍用户勾选的键（`setTailKeyConfig` + `shouldUseTailForKey`）；
- `edge`：近尾外侧边缘区（不拆 WASD）；
- `off`：只摆动。
- 选键器：`hitTestKeyAtClientPoint` 把屏幕坐标反算到键帽，支持在键盘上直接点选；`TAIL_KEY_PRESETS` 有三套预设（回车空格 / 方向小键盘 / 外侧功能键）。

### 4.6 密码防偷窥（前端侧）
`setPrivacyMode(true)`：立刻闭眼、隐藏全部键帽与气泡、停止拍键；`onPrivacyTyping()` 在隐私态下只做「被按住」的微动，不泄露输入内容。

---

## 5. 前端：3D 引擎（`catEngine3d.ts` + `furShader3d.ts` + `keyboard3d.ts`）

- **体型**：`LatheGeometry` 车削出身体（`BODY_H=1.98`，头心 `HEAD_CY=1.56`），按脊柱权重做弯曲/下沉变形；表面点 `surfaceZ(x,y)` 让五官贴合成曲面（`makeCurvedFacePatchGeo`）。
- **毛发材质**：`FurShaderSystem` 自研 ShaderMaterial 体系，`resolveFurPalette3D` 把 2D 皮肤配置映射成 3D 调色板（含描边、渐变、光泽），非单纯换贴图。
- **五官**：耳朵可独立 tilt，眼睛为 ShaderMaterial + 闭眼弧 + 生气竖瞳 + 腮红 + 眉毛；胡须、鼻、嘴用 `polygonOffset` 防 z-fighting。
- **配件**：项圈 + 金铃铛（`collarY=1.32`）、电竞耳机（`buildGamingHeadset`，环形 LED + 麦克风 LED，颜色随猫的 accent）。
- **键盘鼠标**：`KeyboardAndMouse3D` + `Spring1D/Spring3D`，每个键是独立弹簧体，按压下沉并回弹；`TaperTube3D` 生成锥形管（尾巴/线缆）。
- **相机**：透视相机 + 轨道增量 `addOrbitDelta` / `resetOrbit`；`setRenderStyle` 可切 3D 立体/平面化风格。
- **特效**：`spawnFx('bang'|'dust'|'z')`、`spawnSlamFx`、`spawnKeyPopup`。
- **接口与 2D 对齐**：方法名几乎一一对应（`onKeyDown/onKeyUp/onGlobalMouseMove/onWindowCursor/onMouseDown/...`），所以 `main.ts` 与 `obsMain.ts` 可以用同一套输入分发逻辑切换引擎。

---

## 6. 其他前端模块

| 文件 | 内容 |
|---|---|
| `keyboardLayout.ts` | 65/108 两套 `KeySpec` 全量定义（id、标签、气泡文案、行/列单位、`vkCodes` 多码映射），`resolveKeyByVk` 做 VK→键帽反查，兼容左手/右手修饰键、小键盘回车 `0x10d` |
| `catSkins.ts` | `CatSkinConfig`（可序列化皮肤）+ `resolveCustomSkin` 做缺省推导（深色底不描边、虎斑自动条纹、三花自动补丁、暹罗自动重点色、浅色爪自动描边） |
| `audio.ts` | WebAudio 合成呼噜：三段带通噪声（190Hz 低频体感 + 520Hz 呼吸）+ 24.5Hz 颤音 LFO + 0.68Hz 呼吸 LFO + 低通整形；`speechSynthesis` 挑中文童声，pitch 1.5、rate 0.65 说「爱你」 |
| `pianoAudio.ts` | 钢琴音合成（演奏模式用） |
| `performanceMode.ts` | 演奏模式：VK→MIDI 映射（Z 排白键 / S 排黑键 / Q 排高八度 / 数字排黑键），滚动乐谱、录制回放（最多 300 音符）、顶部控制条 |
| `praiseBot.ts` | 「夸夸」规则引擎：15 个主题（求夸/生日/考试/工作/失恋/难过/运动/做饭/作息/游戏/钱/孤独/生病/好消息/问候/感谢）+ 二元组模糊匹配（80% gram 命中即算），随机选句，气泡展示 4.6s |
| `main.ts` | 桌面端总控：设置同步、菜单/选键器/更新 Toast、缩放滑杆、事件监听、浏览器预览下的键盘兜底 `registerBrowserInputFallback` |
| `menuMain.ts` | 独立 `menu.html` 设置窗口逻辑（双 Tab：外观互动 / 键盘·OBS·系统） |
| `obsMain.ts` | OBS 源：解析 URL 参数（`mode/breed/layout/orient/scale/collar/headphones/bubbles`），SSE 订阅 `state/settings/cats/privacy/gameActive/input` 六类事件 |
| `style.css` | 玻璃拟态深蓝 UI、菜单/气泡/滑杆样式 |

---

## 7. Rust 后端模块逐个

### `input_hook.rs`（约 2400 行，最大模块之一）
- Windows：低级键鼠钩子线程 + 消息泵，暂停用私有消息 `WM_OKM_PAUSE_TOGGLE`；
- macOS：CGEventTap；Linux：evdev；
- `KeyDeduplicator` 合并「原始 HID（按 scan code）+ 虚拟键」双源事件，避免一次按键触发两次动画；
- `hid_usage_to_vk` / `linux_evdev_to_vk` 统一映射；
- 维护 `ALT_HELD`（Alt 临时解锁穿透）、`HOOKS_PAUSED`、`PASSWORD_PRIVACY_ACTIVE`；
- 节流鼠标移动（`LAST_HOOK_MOUSE_MS/X/Y`），输出统一 `InputEvent` 枚举 → `okm-input`。

### `privacy.rs`
140ms 轮询焦点元素：
- Windows 双保险：先经典 Win32（`GetGUIThreadInfo` 取焦点 hwnd → 类名 `Edit/RichEdit*` → `ES_PASSWORD` 且非多行），再 UIA（`IUIAutomation` 取焦点元素，`CurrentIsPassword` + `Edit` 控件类型 + 高度 8–140px 合理框）；
- macOS：`IsSecureEventInputEnabled()` 或 AX `AXSecureTextField`；
- 连续 2 次判定为非密码才解除（防抖）；结果 `okm-privacy`。

### `game_detect.rs`
前台窗口识别游戏：已知 exe 白名单（LOL/CS/原神/星铁/Minecraft 等）、`*-win64-shipping.exe` 等 UE 命名启发、游戏库路径标记、独占全屏兜底；macOS 用 bundle id 关键词 + 排除浏览器/IDE/聊天/推流软件；输出 `{active, name}`，驱动「游戏自动戴耳机」与 OBS。

### `obs.rs`
本地 HTTP 服务（默认 `127.0.0.1:27421`）：提供 `obs.html` 页面、SSE `/obs/events`、JSON `/obs/state`；把 `settings / cats / privacy / gameActive / input` 广播给所有订阅端；`ClientGuard` 管理连接数，设置变更可热重启服务。

### `mcp.rs`
标准 MCP（JSON-RPC 2.0）双通道：**stdio（`--mcp`）+ 本地 HTTP（默认 27420，带 CORS）**，协议版本兼容 2024-11-05 / 2025-03-26 / 2025-06-18。7 个工具：

1. `list_cats` 列出全部皮肤与当前激活项、存储路径
2. `get_cat_schema` 返回完整皮肤 JSON schema、六种花纹枚举、斑点坐标指南
3. `upsert_cat` 新建/修改皮肤（可 `activate` 立即生效）
4. `switch_cat` 切换当前猫
5. `delete_cat` 删除自定义猫（内置猫则恢复默认）
6. `get_settings` 读设置
7. `update_settings` 实时改缩放/气泡/音效/置顶/穿透/配列/朝向/尾巴模式/自启等

任何写操作后回调 `reload_and_emit_all`，实现「AI 改完桌面立刻热重载」。

### `updater.rs`
- 版本源：`xcm-huanyou.github.io/OkmCat/releases/latest.json` → 回退 `api.github.com/.../releases/latest`；
- 自实现 **SHA-256**（`impl Sha256`，不引第三方 crate）+ semver 比较 + 资产选择（按安装形态匹配 `-setup.exe` / `-windows-x64.exe` / dmg / deb、并区分 108 键构建）；
- 安装形态：`windows-nsis / windows-portable / windows-win7 / macos-app / linux-deb-amd64|arm64 / manual`；
- 进度事件 `okm-update-status`（stage/message/info）；Win7 形态特殊处理（跳转发布页）。

### `config.rs`
`settings.json` 存于 `%APPDATA%\okm-cat-pet`（mac `~/Library/Application Support/okm-cat-pet`，Linux `~/.config/okm-cat-pet`）；原子写（临时文件 + rename + 自增序号）；读取时统一 clamp/normalize；开机自启（Windows 注册表 Run、mac LaunchAgent）；创建桌面快捷方式。

### `cats.rs`
内置 5 只猫：`okcat`（OK蓝猫）、`orange-tabby`（大橘/虎斑）、`calico`（三花）、`tuxedo`（奶牛）、`siamese`（暹罗）；自定义皮肤存 `cats.json`，`sanitize_cat_id` 规范化 id，`cat_schema_guide()` 给 AI 用的设计说明书。

### `tray.rs` / `windows_display.rs` / `win7_layered.rs` / `macos_window.rs`
- 托盘菜单：显示隐藏、暂停密码守卫、以管理员重启、鼠标穿透、气泡、密码守卫、音效、置顶、自启、MCP 开关、OBS 开关/隐藏本体/打开源、五只猫、六档缩放（25–150%）、65/108 配列、双朝向、四种尾巴模式、尾巴选键、重置位置、桌面快捷方式、mac 权限修复入口、检查更新、退出。
- `windows_display`：多屏定位、贴角记忆、菜单在猫左侧/右侧翻转与上方避让。
- `win7_layered`：Win7 无 DWM 逐像素透明时，用 DIB + 分层窗口（`ULW_ALPHA`）自行呈现 RGBA 帧，窗口本体挪到屏幕外停靠；用圆角 `HRGN` 裁剪菜单/Toast 区域；提供置顶重assert、穿透、显示/隐藏等 API。
- `macos_window`：Accessory 激活策略（不进 Dock）、贴角放置、全屏空间行为、显示菜单。

### `lib.rs`（约 2600 行，编排层）
窗口常量与尺寸计算、`AppState`（settings/menu_open/dragging/各种 bounds/守卫暂停）、30+ 个 `#[tauri::command]`、点击穿透命中测试主循环（只在猫的剪影上拦截鼠标，菜单打开时才接管菜单区）、密码/游戏/存储/更新四类后台线程启动、MCP 与 OBS 服务启动、事件桥接，以及 `--demo`（自动演示打字/鼠标）与 `--unlock`（启动即解除穿透）两个调试入口。

---

## 8. Android 端

- `OkmAccessibilityService`：读 `TYPE_VIEW_TEXT_CHANGED` 得到打字节奏（新增≥4 字算 3 连击、删除算 backspace）；`isPassword` / `inputType` 识别密码框 → 隐私闭眼；`TYPE_VIEW_CLICKED` 取控件屏幕坐标归一化后传给猫当「点哪里看哪里」；`onKeyEvent` 把 Android KeyCode 映射成 Windows VK（A–Z、0–9、Enter、Space、Del、方向键、F1–F12、小键盘等）。
- `OkmOverlayService`：前台服务 + 通知渠道 + `WindowManager` 悬浮窗内嵌 WebView（`WebViewAssetLoader` 加载打包好的 `android-web.html` 前端），支持触摸穿透切换、换肤、显隐、锁定等 Action。
- `MainActivity`：原生设置页（悬浮窗/无障碍权限状态、缩放滑条、触摸穿透/隐私/气泡/音效开关）+ 预览 WebView。
- `OkmEventBus / OkmPrefs`：进程内事件总线与偏好存储，把无障碍事件、悬浮窗、Activity 串起来。

---

## 9. 官网（`website/`）

- 单页结构：Hero 在线试玩（`#playground`，内嵌真实引擎）→ 演奏专区（`#perform`）→ 免费下载（`#download`，本地镜像 v1.0.0 / v2.0.0 的 msi / setup.exe / portable.exe）→ 特性（`#features`）→ MCP 专区（`#mcp`，主打「发张猫照片，AI 0.4 秒捏进桌面」）。
- `i18n.ts`（约 62KB）：中英双语全站文案；`initLanguageSwitcher` 持久化语言。
- `main.ts`：GitHub Release 元数据同步（6 小时 localStorage 缓存）、下载量实时统计与平滑曲线图、MCP 代码 Tab、滚动 reveal 动画。
- `server/okmcat_dl_tracker.py`：独立下载统计服务（默认端口 28460，SQLite `downloads.db`），解析 UA 判平台/设备、GitHub 下载数同步线程、看板 HTML + CSV 导出、防刷计数。

---

## 10. 构建、发布与品牌资产

- 三条 Vite 配置：`vite.config.ts`（桌面，端口 1420）、`vite.web.config.ts`（官网）、`vite.android.config.ts`（安卓 WebView 包）。
- Tauri 打包：Windows NSIS（currentUser 安装 + 自定义 hooks.nsh）、macOS 10.15+ Universal、Linux deb（依赖 webkit2gtk-4.1）+ AppImage。
- `release.yml`：tag 触发，Windows x64 / macOS Universal（含可选证书签名与产物校验）/ Linux amd64+arm64（跑 `cargo test` + 二进制与 MCP stdio 冒烟测试），自动发 Release 草稿。
- 图标：`src-tauri/icons/source-artwork.png` 为母图（由 `icon-render.html` 调应用自身引擎渲染）；`scripts/build-brand-assets.py` 用 PIL 生成超采样 squircle 圆角全套图标（桌面/官网/安卓 mipmap）。
- `scripts/macos-codesign.sh`：创建证书、签名、生成 requirement、校验 dmg/tar.gz，保证升级后不必重新授予辅助功能权限。

### 品牌一致性提醒（重要）
- 应用内 OK猫默认形象是 **∩ 形闭眼笑 + 弧线眉毛 + 额头斑纹与双圆点**，好奇/生气时才睁眼，睁眼时是「白眼白 + 蓝瞳（`#1f86e0`）」。
- 因此做对外物料时，如果要「蓝眼睛、睁眼」的 OK猫，应取**睁眼态**（3D 模型或好奇态）作为参考，不要误用默认闭眼笑态。
- 代码署名 `authors = ["Kevin Hao"]`；IP 归属按你的口径为 **苏玉环**，对外表述时以你的口径为准。

---

## 11. 事件与命令清单（对接速查）

**Rust → 前端事件**
`okm-input`（键鼠原始事件）、`okm-settings`（设置全量）、`okm-cats`（皮肤列表）、`okm-privacy`（bool）、`okm-game-active`（{active,name}）、`okm-update-status`（更新进度）、`okm-praise-me`、`okm-open-tail-picker`、`okm-scale-preview`。

**前端 → Rust 主要命令**
`get_settings`、`update_settings`、`get_cats`、`get_game_active`、`get_app_version`、`open_context_menu` / `close_context_menu`、`open_tail_picker_from_menu`、`save_tail_picker_selection`、`preview_scale`、`set_dragging`、`start_pet_drag`、`save_window_pos`、`reset_position`、`get_obs_url`、`get_mcp_config`、`check_for_update` / `install_update` / `open_release_page`、`create_desktop_shortcut`、`quit_app`、`is_win7_ulw_mode` / `win7_present_frame` / `win7_sync_overlay`。

**端口**：MCP `27420`、OBS `27421`、下载统计 `28460`、开发服务器 `1420`。

---

## 12. 默认设置一览（`AppSettings`）

| 键 | 默认 |
|---|---|
| scale | 1.0（0.20–1.50） |
| alwaysOnTop / clickThroughLocked | true / false |
| showKeyBubbles / soundEnabled / autostart | true / true / false |
| catBreed | `okcat` |
| mcpEnabled / mcpPort | true / 27420 |
| obsEnabled / obsPort / obsHidePet | false / 27421 / false |
| keyboardLayout / orientation | `65` / `cat` |
| privacyPasswordGuard | true |
| tailKeyMode / tailKeyIds | `smart` / `[enter, space, bs, esc]` |
| renderMode / collarColor / headphoneMode | `3d` / `red` / `on` |
| performanceMode | false |

---

## 13. 设计亮点（值得复用的思路）

1. **弹簧而非缓动**：所有姿态用带阻尼的弹簧，输入即冲量，天然有「重量感 + 惯性」，比 CSS transition 更像生物。
2. **数据驱动皮肤**：`CatSkinConfig` 一个 JSON 同时驱动 2D 与 3D，配合 MCP 做到「AI 捏猫」实时热重载，是产品差异化的核心。
3. **点击穿透 + 剪影命中测试**：整个窗口透明，但按猫的轮廓/键盘/菜单区域动态切换 `WS_EX_TRANSPARENT`，既不挡桌面操作，又能摸猫。
4. **双源按键去重**：原始 HID + 虚拟键双通道，解决「一次按键两次动画」的老问题。
5. **渐进降级**：3D→2D→Win7 分层窗口三层兜底，老系统也能跑。
6. **旁路感知线程池**：密码、游戏、存储、更新各自独立线程，互不阻塞 UI，用原子量做开关。

## 14. 已知待确认点 / 风险

- 仓库声明 `2.0.0`，但 `src-tauri/target/release/bundle/` 中残留 `OkmCat_5.1.0` 的 msi/nsis 与 `build/` 旧产物，说明版本号曾到 5.1.0；发布资产命名与 `updater.rs` 的匹配规则需保证一致，否则自动更新会选错包。
- `Cargo.toml` 的 `layout-108` 只是一个 feature 占位，实际 65/108 靠设置切换；若未来做双安装包，需同步 updater 的 `108key` 资产命名。
- 代码内部大量沿用旧品牌前缀 `okm-*` 与「小黑猫」文案（托盘、事件名），对外文案已改为 OK蓝猫，属于历史命名残留，不影响功能。
- `dist` / `dist-web` / `build` 为构建产物，不入版本管理，改动源码后需重新 `npm run build` 才生效。

---

## 15. 快速上手

```powershell
cd H:\OkmCat
npm install
npm run dev            # 浏览器预览 http://localhost:1420
npm run tauri:dev      # 桌面端（全局钩子 / 透明置顶 / 托盘）
npm run tauri:build    # 打包安装包
python scripts/build-brand-assets.py   # 重生成全套图标
```

入口页：`index.html`（桌面主界面）、`menu.html`（独立设置窗）、`obs.html?mode=3d&breed=okcat&layout=108&orient=viewer&scale=1.4`（OBS 透明源）、`icon-render.html`（图标母图渲染）、`android-web.html`（安卓 WebView 壳）。
