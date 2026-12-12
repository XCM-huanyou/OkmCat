# 第 06 章：键盘与拍键动画

> 对应真实文件：`src/keyboardLayout.ts`（21KB，纯数据）、`src/catEngine.ts` 的 `onKeyDown` / `drawKeyboard` / `drawPaw`

## 目标

用户敲哪个键，猫的哪只爪就拍下去，那个键帽下沉、亮蓝，并冒一个气泡。

## 1. 按键用「单位」描述

绝对像素会让 65% 和 108 键彻底变成两套代码。用 `u`（1u = 一个标准键宽）：

```ts
export interface KeySpec {
  id: string;          // "a", "enter", "kp1"
  label: string;       // 显示文字
  row: number;         // 第几行（0 起）
  uStart: number;      // 左边缘位置，单位 u
  uWidth: number;      // 宽度，单位 u
  vkCodes: number[];   // 对应的虚拟键码（可能多个）
  accent?: 'mod' | 'accent' | 'kp';
  bubble?: string;     // 按下时冒的气泡文案
}
```

这样描述一行：

```ts
// 65% 的第 2 行（ASDF...）
{ id: 'a', label: 'A', row: 2, uStart: 1.75, uWidth: 1, vkCodes: [0x41], bubble: 'a' },
{ id: 's', label: 'S', row: 2, uStart: 2.75, uWidth: 1, vkCodes: [0x53], bubble: 's' },
```

`uStart: 1.75` 是因为前面有 Tab 键占 1.75u。

## 2. 为什么要 `vkCodes` 是数组

一个键位可能对应多个虚拟键码：

```ts
{ id: 'enter', label: 'Enter', row: 1, uStart: 13.75, uWidth: 2.25,
  vkCodes: [0x0D, 0x0A, 0x10D], bubble: '↵' },
```

- `0x0D`：主键盘回车
- `0x0A`：某些键盘/输入法报的是 LF
- `0x10D`：小键盘回车（`VK_RETURN` 的扩展版）

还有左右修饰键的区分（`VK_LSHIFT=0xA0` / `VK_RSHIFT=0xA1`），必须都列上。少一个，那半边键盘就没反应。

## 3. 反查：VK → 键帽

钩子只给 `vkCode`，得映射回具体键帽：

```ts
const VK_TO_KEY = new Map<number, KeySpec>();

export function buildVkIndex(keys: KeySpec[]): void {
  for (const key of keys) {
    for (const vk of key.vkCodes) {
      VK_TO_KEY.set(vk, key);
    }
  }
}

export function resolveKeyByVk(vk: number, layout: '65' | '108'): KeySpec | null {
  return VK_TO_KEY.get(vk) ?? null;
}
```

`buildVkIndex` 在切换配列时调用一次即可，不要在每帧里做。

## 4. 左右爪怎么分工

朴素想法：左半键盘用左爪，右半用右爪。但真实情况要更聪明：

```ts
private assignPaw(key: KeySpec): 'left' | 'right' {
  const centerU = key.uStart + key.uWidth / 2;
  const mid = this.totalUnits / 2;

  // 空格用「离上次拍键远的那只」，避免连拍同一只爪
  if (key.id === 'space') {
    return this.lastPaw === 'left' ? 'right' : 'left';
  }
  return centerU < mid ? 'left' : 'right';
}
```

再加一条规则：**同一个键连按，换爪**。否则 `aaaaa` 看起来像一只爪在抽搐。

```ts
if (this.lastKeyId === key.id && this.lastPaw) {
  return this.lastPaw === 'left' ? 'right' : 'left';
}
```

## 5. 按压动画：两层弹簧

键帽下沉不要线性插值，用弹簧（第 04 章那套）：

```ts
interface KeyAnim {
  pressed: boolean;
  pressAmount: number;  // 0..1
  lastHitAt: number;
}
```

每帧：

```ts
const target = anim.pressed ? 1 : 0;
anim.pressAmount = this.lerp(anim.pressAmount, target, 1 - Math.pow(0.001, dt));
```

或者更高阶——给每个键一个 `Spring(0, 26, 0.55)`。26Hz 很快，适合「啪」一下的手感。

绘制时位移和颜色一起变：

```ts
const press = anim.pressAmount;
ctx.save();
ctx.translate(0, press * 3);                 // 下沉 3px
ctx.fillStyle = press > 0.3 ? '#3b8fe0' : baseColor; // 亮蓝
// 加一层高光，press 越大越亮
```

## 6. 气泡

按下的键旁边弹一个小气泡，显示内容（字母、`↵`、`Space` 等）：

```ts
private spawnKeyBubble(key: KeySpec, x: number, y: number, now: number): void {
  if (!this.showKeyBubbles) return;
  this.keyBubbles.push({
    text: key.bubble ?? key.label,
    x, y,
    bornAt: now,
    lifetime: 900,      // ms
  });
}
```

只在 `showKeyBubbles` 打开时生成。两个红线：

- **密码模式下绝对不生成**（否则等于把密码打在屏幕上）；
- 气泡数量要限流（比如最多 8 个），否则快速打字会糊成一团。

## 7. 键盘绘制：先算布局再画

```ts
private drawKeyboard(ctx: CanvasRenderingContext2D): void {
  const U = this.unitPx;                    // 由配列和窗口宽度算出
  const originX = 214 - (this.totalUnits * U) / 2;
  const originY = 316;

  for (const key of this.keys) {
    const x = originX + key.uStart * U;
    const y = originY + key.row * 44;
    const w = key.uWidth * U - 3;           // 留 3px 缝
    const anim = this.keyAnims.get(key.id)!;

    this.roundRect(ctx, x, y + anim.pressAmount * 3, w, 40, 6);
    ctx.fillStyle = this.keyColor(key, anim);
    ctx.fill();
  }
}
```

`unitPx` 的计算：

```ts
// 65%: 15u 宽；108: 22.7u
const usable = this.width - 2 * sideMargin;
this.unitPx = usable / this.totalUnits;
```

## 8. 尾巴当第三只手

双手忙不过来时，尾巴也能拍键。三种模式：

| 模式 | 行为 |
|---|---|
| `smart` | 智能判断：双手都刚用过 / 刚敲完回车 → 用尾巴 |
| `custom` | 只拍用户勾选的那几个键 |
| `edge` | 只拍键盘最外侧边缘区（不拆 WASD） |
| `off` | 只摆动，不拍 |

`smart` 的核心判断：

```ts
private shouldUseTail(key: KeySpec, now: number): boolean {
  if (this.tailKeyMode === 'off') return false;
  if (this.tailKeyMode === 'custom') {
    return this.tailKeyIds.has(key.id);
  }
  // smart：距上次左/右爪拍键都 < 180ms，说明两只手都在忙
  const busy = now - this.lastLeftPawAt < 180 && now - this.lastRightPawAt < 180;
  // 或者刚敲完回车，一个换行间隔
  const afterEnter = now - this.lastEnterAt < 260;
  return busy || afterEnter || key.id === 'space';
}
```

尾巴拍键的动画：尾巴末端做一条贝塞尔曲线，控制点朝目标键方向弯过去，`onTailDeskSlam()` 时加一次桌面震动。

## 9. 选键器（进阶）

「custom」模式需要用户点选键盘上的键。做法是把屏幕坐标反算回键帽：

```ts
export function hitTestKeyAtClientPoint(
  clientX: number, clientY: number,
  keys: KeySpec[], unitPx: number, originX: number, originY: number,
): KeySpec | null {
  for (const key of keys) {
    const x = originX + key.uStart * unitPx;
    const y = originY + key.row * 44;
    if (clientX >= x && clientX <= x + key.uWidth * unitPx &&
        clientY >= y && clientY <= y + 40) {
      return key;
    }
  }
  return null;
}
```

这个函数第 08 章还会用到（命中测试）。

## 验收

- [ ] 任意键按下，对应键帽下沉 + 变蓝
- [ ] 同一个键连按，左右爪交替
- [ ] 气泡内容正确，最多 8 个
- [ ] 切到 108 配列，键盘自动变成 22.7u 宽
- [ ] 密码模式下无任何气泡

## 本章踩坑

| 现象 | 原因 | 解决 |
|---|---|---|
| 小键盘回车没反应 | `vkCodes` 少了 `0x10D` | 补全多码 |
| Shift 半边失效 | 没区分 L/R | 加 `0xA0/0xA1` |
| 气泡糊一片 | 没限流 | 最多 8 个 |
| 键帽位置错乱 | 用像素硬编码 | 全部改 `u` 单位 |

下一章：[行为状态机 →](07-behaviors.md)