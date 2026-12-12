# 第 09 章：皮肤系统与 AI 捏猫

> 对应真实文件：`src/catSkins.ts`、`src-tauri/src/cats.rs`、`src-tauri/src/mcp.rs`、`scripts/sync-cats-rs.py`

## 目标

一只猫的所有外观都由一份 JSON 决定；改这份 JSON，2D 和 3D 同时变；并且让 AI 能通过 MCP 直接写这份 JSON，改完立刻在桌面上生效。

## 1. 皮肤就是一个大结构体

```ts
export interface CatSkinConfig {
  id: string;
  name: string;
  emoji?: string;
  builtin?: boolean;

  // 毛色
  furColor: string;
  furSecondaryColor?: string;
  outlineColor?: string;
  legLineColor?: string;

  // 花纹
  pattern?: 'solid' | 'bicolor' | 'tuxedo' | 'tabby' | 'calico' | 'siamese';
  maskColor?: string;
  flankColor?: string;
  stripeColor?: string;
  calicoPatchColor?: string;

  // 耳朵 / 尾巴
  earOuterColor?: string;
  earInnerColor?: string;
  tailColor?: string;
  tailTipColor?: string;
  tailFluffy?: boolean;

  // 五官
  eyeColorTop: string;
  eyeColorBottom?: string;
  pupilColor?: string;
  squintColor?: string;
  closedHappyEyes?: boolean;
  showBrows?: boolean;

  // 四肢 / 点缀
  armColor?: string;
  pawColor?: string;
  accentColor?: string;

  // 任意色斑（额头圆点、脸颊纹）
  spots?: CatSpot[];
}
```

两个设计要点：

1. **必填项极少**（`furColor`、`eyeColorTop`），其余全可选。这样 AI 只要给一个主色就能造出一只猫。
2. **颜色是字符串**（`#1f86e0`），不是数字。因为要能直接序列化进 JSON、被 AI 读写、在 CSS 里用。

## 2. 缺省推导：让「只给一个色」也好看

如果所有可选字段都留空，直接画会得到一只纯色块。所以要有一层 `resolveCustomSkin` 做智能补全：

```ts
export function resolveCustomSkin(cfg: CatSkinConfig): ResolvedSkin {
  const isDark = luminance(cfg.furColor) < 0.45;

  return {
    id: cfg.id,
    name: cfg.name,
    isDarkBase: isDark,
    furColor: cfg.furColor,
    furSecondaryColor: cfg.furSecondaryColor ?? shade(cfg.furColor, -0.08),
    // 深色底不描边（描了像贴纸），浅色底自动描边
    outlineColor: cfg.outlineColor ?? (isDark ? null : shade(cfg.furColor, -0.35)),
    pattern: cfg.pattern ?? 'solid',
    // 虎斑自动给条纹色，三花自动给补丁色，暹罗自动给重点色
    stripeColor: cfg.stripeColor ?? (cfg.pattern === 'tabby' ? shade(cfg.furColor, -0.3) : null),
    // 白猫/浅色底给爪子补描边，否则和背景糊在一起
    pawOutlineColor: cfg.pawOutlineColor ?? (isDark ? null : shade(cfg.pawColor ?? cfg.furColor, -0.3)),
    // ...
  };
}
```

推导规则清单（都是踩出来的）：

| 条件 | 自动行为 |
|---|---|
| 底色亮度 < 0.45 | 不描边 |
| `pattern: 'tabby'` | 自动生成条纹色 |
| `pattern: 'calico'` | 自动生成补丁色 |
| `pattern: 'siamese'` | 自动加深四肢/脸部重点色 |
| 浅色爪 | 自动补描边 |
| 未给 `squintColor` | 取 `pupilColor` 的深色版 |

**这一层是「AI 捏猫」能成立的关键**：AI 不懂「描边该多深」，但推导函数懂。

## 3. 2D 与 3D 共用同一份

- 2D：`drawCustomCatBody(ctx, skin)` 直接读字段
- 3D：`resolveFurPalette3D(skin)` 把同一份字段映射成材质调色板

因为两者读的是**同一个 `ResolvedSkin`**，所以换皮肤时不会出现「2D 变了 3D 没变」。

## 4. 内置猫：单一来源 + 脚本生成

问题：内置 7 只猫（`okcat` / `okwhite` / `okpanda` / `orange-tabby` / `calico` / `tuxedo` / `siamese`）的定义，前端要一份、Rust 后端也要一份。手工同步必然出错。

OkmCat 的解法：**前端是唯一来源，脚本生成 Rust**。

```
website/src/builtinCats.ts   （唯一手写的定义）
        │  python scripts/sync-cats-rs.py
        ▼
src-tauri/src/cats.rs        （自动生成的 builtin_cats()）
```

脚本核心逻辑：

```python
# 1. 从 TS 里抠出 BUILTIN_WEB_CATS 数组
m = re.search(r'export const BUILTIN_WEB_CATS: CatSkinConfig\[\] = (\[.*?\n\]);', src, re.S)
body = re.sub(r'//.*', '', m.group(1))
body = re.sub(r'([{,]\s*)(\w+):', r'\1"\2":', body)   # 键加引号
body = body.replace("'", '"')
body = re.sub(r',(\s*[}\]])', r'\1', body)              # 去尾逗号
cats = json.loads(body)

# 2. 按固定字段顺序生成 Rust 结构体字面量
```

> 这条经验值得单独记：**任何「前端和后端各存一份配置」的项目，迟早会不一致**。要么单一来源 + 生成，要么后端就是唯一来源、前端去请求。OkmCat 中途出现过「桌面端皮肤还是旧样式」的 bug（提交 `d066ddd`），就是因为两边不同步。

## 5. MCP：让 AI 直接改

MCP 就是一套 JSON-RPC 2.0 协议，AI 客户端（Claude Desktop、Cursor 等）通过它调用你暴露的工具。

OkmCat 同时支持两种传输：

- **stdio**：`OkmCat.exe --mcp`，AI 客户端把它当子进程
- **HTTP**：`127.0.0.1:27420`，带 CORS

暴露 7 个工具：

| 工具 | 作用 |
|---|---|
| `list_cats` | 列出全部皮肤 + 当前激活项 + 存储路径 |
| `get_cat_schema` | 返回完整 JSON schema、6 种花纹枚举、斑点坐标指南 |
| `upsert_cat` | 新建/修改皮肤，可 `activate` 立即生效 |
| `switch_cat` | 切换当前猫 |
| `delete_cat` | 删除自定义猫（内置猫则恢复默认） |
| `get_settings` | 读设置 |
| `update_settings` | 实时改缩放/气泡/音效/配列等 |

一次 `tools/call` 的请求长这样：

```json
{
  "jsonrpc": "2.0",
  "id": 1,
  "method": "tools/call",
  "params": {
    "name": "upsert_cat",
    "arguments": {
      "cat": {
        "id": "my-blue",
        "name": "我的蓝猫",
        "furColor": "#4a7fd4",
        "eyeColorTop": "#9ad8ff",
        "pupilColor": "#1f86e0",
        "pattern": "tabby",
        "spots": [
          { "part": "head", "x": 0.33, "y": 0.18, "rx": 0.05, "ry": 0.05, "color": "#2f5fa8" }
        ]
      },
      "activate": true
    }
  }
}
```

## 6. 热重载：改完立刻看到

`upsert_cat` 写完后，Rust 做三件事：

```rust
fn reload_and_emit_all(app: &AppHandle) {
    let cats = load_all_cats();                       // 重读 cats.json
    let settings = load_settings();
    app.emit("okm-cats", &cats).ok();                 // 前端收到新列表
    app.emit("kuro-settings", &settings).ok();
    // 若激活项变了，窗口尺寸/配列可能也要重算
}
```

前端监听：

```ts
await listen<CatSkinConfig[]>('okm-cats', (e) => {
  this.cats = e.payload.map(resolveCustomSkin);
  if (!this.cats.find(c => c.id === this.currentId)) {
    this.currentId = this.cats[0].id;
  }
  this.skin = resolveCustomSkin(this.cats.find(c => c.id === this.currentId)!);
});
```

**不需要重启、不需要重开窗口**。这就是「AI 捏完 0.4 秒就出现在桌面」的实现。

## 7. 安全边界

MCP 是本地服务，但仍要：

- 只监听 `127.0.0.1`，不要 `0.0.0.0`；
- `cat.id` 必须过一遍 `sanitize_cat_id`（只允许 `[a-z0-9-]`），防止路径穿越（`../`）；
- 设置项全部 clamp（比如 `scale` 限制在 0.2–1.5）；
- HTTP 版要校验 `Origin`，只允许本地来源。

## 验收

- [ ] 手写一份只有 `furColor` 的 JSON，`upsert_cat` 后能出现一只合理的猫
- [ ] 改 `pattern: 'tabby'`，2D 和 3D 都出现条纹
- [ ] 改完皮肤，桌面上的猫 1 秒内更新
- [ ] 跑 `python scripts/sync-cats-rs.py`，`cats.rs` 与前端一致

## 本章踩坑

| 现象 | 原因 | 解决 |
|---|---|---|
| 2D 变了 3D 没变 | 各自读原始配置 | 统一走 `resolveCustomSkin` |
| 深色猫像贴纸 | 自动描边 | 按亮度关闭描边 |
| 桌面端皮肤旧 | 前后端不同步 | 生成脚本 |
| 改完要重启 | 没广播事件 | `emit("okm-cats")` |

下一章：[打包、发布与自动更新 →](10-release.md)