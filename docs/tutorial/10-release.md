# 第 10 章：打包、发布与自动更新

> 对应真实文件：`src-tauri/src/updater.rs`、`.github/workflows/release.yml`、`scripts/build-brand-assets.py`、`scripts/macos-codesign.sh`

## 目标

产出 Win/mac/Linux 三平台安装包，带一套完整图标，并且老用户能自动收到更新。

## 1. 图标：一次母图，全套派生

Tauri 需要这些尺寸：

```
icons/32x32.png
icons/128x128.png
icons/128x128@2x.png
icons/icon.icns        (macOS)
icons/icon.ico         (Windows)
```

手动画 8 个尺寸会疯。OkmCat 的做法：**一张母图 + 脚本批量超采样**。

```python
# scripts/build-brand-assets.py（精简）
from PIL import Image, ImageDraw

MASTER = Image.open('src-tauri/icons/source-artwork.png').convert('RGBA')

def squircle_mask(size, radius_ratio=0.2237):
    """iOS/macOS 风格的圆角方形遮罩（超采样抗锯齿）"""
    s = size * 4
    m = Image.new('L', (s, s), 0)
    d = ImageDraw.Draw(m)
    r = int(s * radius_ratio)
    d.rounded_rectangle([0, 0, s - 1, s - 1], radius=r, fill=255)
    return m.resize((size, size), Image.LANCZOS)

for size in [32, 64, 128, 256, 512, 1024]:
    icon = MASTER.resize((size, size), Image.LANCZOS)
    bg = Image.new('RGBA', (size, size), (0, 0, 0, 0))
    bg.paste(icon, (0, 0), squircle_mask(size))
    bg.save(f'src-tauri/icons/{size}x{size}.png')
```

`radius_ratio = 0.2237` 不是随便写的——这是 Apple 官方图标的圆角比例（圆角半径 = 边长的 22.37%）。

超采样（先画 4 倍再缩）是必须的，否则 32px 的圆角会有锯齿。

## 2. 安装包配置

```json
{
  "bundle": {
    "active": true,
    "targets": "all",
    "windows": {
      "nsis": {
        "installMode": "currentUser",
        "installerIcon": "icons/icon.ico",
        "installerHooks": "windows/hooks.nsh"
      }
    },
    "macOS": { "minimumSystemVersion": "10.15" },
    "linux": {
      "deb": {
        "depends": [
          "libwebkit2gtk-4.1-0",
          "libgtk-3-0",
          "libayatana-appindicator3-1 | libappindicator3-1"
        ]
      }
    }
  }
}
```

`installMode: "currentUser"` 很重要：桌面宠物不需要管理员权限，装到用户目录，避免 UAC 弹窗吓人。

`installerHooks` 让你在安装前后跑自定义 NSIS 脚本（比如关掉正在运行的旧版本）。

## 3. 三平台 CI

```yaml
# .github/workflows/release.yml（结构）
on:
  push:
    tags: ['v*']

jobs:
  build:
    strategy:
      matrix:
        include:
          - os: windows-latest
            target: x86_64-pc-windows-msvc
          - os: macos-latest
            target: universal-apple-darwin
          - os: ubuntu-22.04
            target: x86_64-unknown-linux-gnu
    runs-on: ${{ matrix.os }}
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with: { node-version: 22 }
      - uses: dtolnay/rust-toolchain@stable
      - run: npm ci
      - run: npm run tauri:build -- --target ${{ matrix.target }}
```

三个容易翻车的点：

1. **Linux 要装系统依赖**：`libwebkit2gtk-4.1-dev libappindicator3-dev librsvg2-dev patchelf`，少一个就编不过。
2. **macOS 通用二进制**：`universal-apple-darwin` 会自动编两遍再合并，时间翻倍，但用户不用选芯片。
3. **签名**：macOS 不签名 + 不公证，用户下载会被 Gatekeeper 拦。要么买证书，要么在 README 里教用户右键打开。

## 4. 自动更新：别用现成库

Tauri 自带 updater 插件，但 OkmCat 自己写了一套 `updater.rs`。原因：

- 需要**按安装形态选资产**（NSIS / 便携版 / Win7 版 / dmg / deb-amd64 / deb-arm64）；
- 需要**不引入第三方 crate** 做 SHA-256（减小体积、减少供应链风险）；
- 需要区分 **108 键构建**。

### ① 版本源

```rust
// 优先自建静态 JSON（可缓存、可灰度），失败回退 GitHub API
const PRIMARY: &str = "https://xcm-huanyou.github.io/OkmCat/releases/latest.json";
const FALLBACK: &str = "https://api.github.com/repos/XCM-huanyou/OkmCat/releases/latest";
```

### ② 自己实现 SHA-256

```rust
struct Sha256 { /* 状态、缓冲区、长度 */ }

impl Sha256 {
    fn update(&mut self, data: &[u8]) { /* 分块压缩 */ }
    fn finish(self) -> [u8; 32] { /* 填充 + 输出 */ }
}
```

大约 120 行。好处：不引入 `sha2` crate（它的依赖树不小），并且可以在校验失败时给出精确的「下载损坏」提示。

### ③ 资产匹配

```rust
fn install_kind() -> InstallKind {
    if cfg!(windows) {
        if is_portable() { InstallKind::WindowsPortable }
        else if is_win7() { InstallKind::WindowsWin7 }
        else { InstallKind::WindowsNsis }
    } else if cfg!(target_os = "macos") { InstallKind::MacosApp }
    else if arch_is_arm() { InstallKind::LinuxDebArm64 }
    else { InstallKind::LinuxDebAmd64 }
}
```

然后按 `install_kind` + `is_108_key_build()` 在 release 资产列表里找**唯一匹配**的文件名。找不到就退化成「打开下载页」，让用户手动下。

> ⚠️ **真实翻车**：仓库曾出现版本号漂移——`tauri.conf.json` 写 `2.0.0`，但 `target/release/bundle/` 里残留 `OkmCat_5.1.0` 的安装包。如果发布时资产命名和 `updater.rs` 的匹配规则不一致，老用户会**静默更新到错误的包**（比如 108 键用户拿到 65 键版）。
>
> 防线：CI 里加一步「构建产物文件名必须匹配 updater 的期望列表」，不匹配就 fail。

### ④ 进度事件

```rust
app.emit("kuro-update-status", UpdateStatus {
    stage: "downloading",
    message: format!("已下载 {:.1}%", pct),
    info: None,
})?;
```

前端用一个 Toast 显示，下载完提示「重启生效」。

## 5. 版本号的一致性

一个项目的版本号可能出现 4 处：

```
package.json
src-tauri/Cargo.toml
src-tauri/tauri.conf.json
git tag
```

**必须由脚本统一**，否则迟早对不上。OkmCat 的 `chore(release)` 提交就是干这个的。建议写一个 `scripts/bump-version.mjs`，一次改完 4 处。

## 6. 发布检查清单

- [ ] 版本号 4 处一致
- [ ] `npm run build` 通过（tsc 无错）
- [ ] `cargo test` 通过
- [ ] 图标全套重新生成
- [ ] 三平台产物文件名与 updater 期望一致
- [ ] 老版本能检测到新版本并成功安装
- [ ] 卸载后残留文件清理干净

## 验收

- [ ] `npm run tauri:build` 产出安装包
- [ ] 装完任务栏没有图标、开机自启正常
- [ ] 手动改 `latest.json` 版本号，旧版能提示更新
- [ ] 断开网络，更新检查不卡界面

## 本章踩坑

| 现象 | 原因 | 解决 |
|---|---|---|
| 图标 32px 有锯齿 | 没超采样 | 4× 下采样 |
| Linux CI 编译失败 | 缺系统依赖 | 装 webkit2gtk 等 |
| mac 用户打不开 | 未签名/公证 | 买证书或教用户右键 |
| 更新到错包 | 资产命名不一致 | CI 校验文件名 |
| 版本对不上 | 手工改多处 | 脚本统一 bump |

下一章：[踩坑集 →](appendix-pitfalls.md)