# 第 03 章：用 Canvas 画一只猫

> 对应真实文件：`src/catEngine.ts`（`drawCatBody` / `drawEyes` / `drawKeyboard` / `drawTail`）

## 目标

在 420×440 的逻辑坐标系里，画出一只**会呼吸、会眨眼**的 OK蓝猫，坐姿，面前一块小键盘。

## 1. 先定坐标系

这是全书最重要的一张图。所有坐标都以**逻辑像素**为单位，左上角 (0,0)：

```
(0,0) ───────────────────► x  420
  │        ┌─ 耳朵 ─┐
  │        │  头    │        ← 头部中心约 (210, 150)
  │        └────────┘
  │        ┌─ 身体 ─┐        ← 中心约 (210, 300)
  │        └────────┘
  │   ┌ 手臂 ┐                ← 左右爪在身体两侧
  │  ▭▭▭▭▭▭▭▭▭                ← 键盘：中心 (214,353) 宽 266 高 74
  ▼        └ 尾巴 ┘
 440
```

后端窗口尺寸和这个坐标系是**同一套比例**，所以 `scale` 变化时前端只要改 `setTransform` 即可，不用重算任何坐标。

## 2. 渲染循环骨架

```ts
private loop = (now: number) => {
  const dt = Math.min(0.05, (now - this.lastNow) / 1000); // 钳制，防止切后台回来跳帧
  this.lastNow = now;
  this.update(dt, now);   // 只算状态，不画
  this.render();          // 只画，不算
  this.raf = requestAnimationFrame(this.loop);
};
```

**update 和 render 分离**是硬要求。原因：

- 状态更新可以用固定步长做物理积分，和刷新率解耦；
- 60Hz 和 144Hz 屏上动作速度一致；
- 将来要加「暂停但继续显示」，只要停 update 就行。

`dt` 必须 `Math.min(0.05, ...)`：标签页切到后台，浏览器会停 rAF，回来时 `dt` 可能是 30 秒，直接把你所有弹簧炸飞。

## 3. 呼吸

呼吸不是缩放，而是**上身轻微起伏 + 肩膀上下**，用正弦：

```ts
const breath = Math.sin(now * 0.0016) * 0.5 + 0.5; // 0..1，周期约 3.9s
const breathY = breath * 1.6;                       // 最大位移 1.6px
```

然后画身体时 `ctx.translate(0, -breathY)`。为什么是 1.6px 而不是 10px？因为**微小的位移才像呼吸，大的位移像坐电梯**。这是审美参数，慢慢调。

呼吸频率也有讲究：静息 0.16Hz（约 6 秒一次），睡着时降到 0.09Hz，打字紧张时升到 0.3Hz。

## 4. 分层绘制顺序

顺序错了就穿模。OkmCat 的顺序（从后到前）：

```ts
private render(): void {
  ctx.clearRect(0, 0, LOGICAL_W, LOGICAL_H);

  this.drawTail(ctx);            // 1. 尾巴（在最底）
  this.drawCatBody(ctx, breath, 0); // 2. 身体
  this.drawHeadphonesBack(ctx);  // 3. 耳机后箍
  this.drawCatHead(ctx, breath); // 4. 头
  this.drawEyes(ctx, cx, eyeY);  // 5. 眼睛
  this.drawHeadphonesFront(ctx); // 6. 耳机罩
  this.drawMiniMouse(ctx);       // 7. 桌面小鼠标
  this.drawKeyboard(ctx);        // 8. 键盘
  this.drawPaw(ctx, left, breath);  // 9. 前爪（压在键盘上）
  this.drawPaw(ctx, right, breath); // 10.
  this.drawKeyBubbles(ctx);      // 11. 键帽气泡
  this.drawFx(ctx);              // 12. 粒子特效
}
```

一条经验：**遮挡关系 = 绘制顺序**。键盘要盖住身体下缘，所以键盘在身体之后画；爪子要盖住键帽，所以爪子在键盘之后。想改层级就调顺序，别去算 z-index（Canvas 没有）。

## 5. 画头：用贝塞尔而不是圆

猫头不是正圆，是「上宽下窄、两颊略鼓」的形状。OkmCat 用的是四段三次贝塞尔：

```ts
ctx.beginPath();
ctx.moveTo(cx - w, cy);                                  // 左脸颊
ctx.bezierCurveTo(cx - w, cy - h * 1.05, cx - w * .55, cy - h * 1.35, cx, cy - h * 1.35); // 左上→顶
ctx.bezierCurveTo(cx + w * .55, cy - h * 1.35, cx + w, cy - h * 1.05, cx + w, cy);        // 顶→右上
ctx.bezierCurveTo(cx + w, cy + h * .75, cx + w * .5, cy + h, cx, cy + h);                 // 右→下
ctx.bezierCurveTo(cx - w * .5, cy + h, cx - w, cy + h * .75, cx - w, cy);                 // 下→左
ctx.closePath();
```

耳朵是两个三角形，插在头顶两侧，稍微向外倾 12°。

## 6. 眼睛：两套形态

OK猫的眼睛是情绪的主要载体，只有两种状态：

**闭眼笑（默认）**——一个 `∩` 形弧线，加两条弧线眉毛：

```ts
ctx.beginPath();
ctx.arc(cx - 28, eyeY, 13, Math.PI * 1.15, Math.PI * 1.85); // 上凸弧
ctx.lineWidth = 4;
ctx.lineCap = 'round';
ctx.strokeStyle = skin.squintColor;
ctx.stroke();
```

**睁眼（好奇/生气）**——白色眼球 + 蓝色瞳孔 + 高光：

```ts
// 眼白
ctx.beginPath();
ctx.ellipse(ex, eyeY, 15, 17, 0, 0, Math.PI * 2);
ctx.fillStyle = '#ffffff';
ctx.fill();
// 瞳孔（随视线偏移）
ctx.beginPath();
ctx.arc(ex + lookX * 4, eyeY + lookY * 3, 8, 0, Math.PI * 2);
ctx.fillStyle = skin.pupilColor; // #1f86e0
ctx.fill();
// 高光
ctx.beginPath();
ctx.arc(ex + 3, eyeY - 4, 3, 0, Math.PI * 2);
ctx.fillStyle = 'rgba(255,255,255,.9)';
ctx.fill();
```

> 💙 **品牌细节别写错**：OK猫默认是「∩ 形闭眼笑 + 弧线眉毛 + 额头斑纹与双圆点」，睁眼时是「白眼白 + 蓝瞳」。做任何对外物料时如果要「蓝眼睛、睁眼」的形象，得取睁眼态，别用默认的闭眼笑。

## 7. 眨眼

眨眼不是「把眼睛画小」，而是**眼睑从上往下盖**。OkmCat 用一个状态机：

```ts
private nextBlinkAt = 2.8;     // 下次眨眼倒计时
private blinkProgress = 0;     // 0..1
private isBlinking = false;

private updateBlink(dt: number): void {
  this.nextBlinkAt -= dt;
  if (!this.isBlinking && this.nextBlinkAt <= 0) {
    this.isBlinking = true;
    this.blinkProgress = 0;
  }
  if (this.isBlinking) {
    this.blinkProgress += dt / 0.16;      // 160ms 一次眨眼
    if (this.blinkProgress >= 1) {
      this.isBlinking = false;
      this.blinkProgress = 0;
      this.nextBlinkAt = 2.4 + Math.random() * 4.2; // 随机间隔，别固定
    }
  }
}
```

绘制时用 `blinkProgress` 算一个「眼睑闭合曲线」，把眼睛上半部分用肤色盖掉。

**随机间隔**是灵魂。固定 3 秒眨眼会立刻被识别成「假」。

## 8. 键盘：先做静态的

第 06 章会讲数据模型，这里先硬编码一个 15u × 5 行的 65% 键盘，用「单位」而不是像素：

```ts
const U = 17.7;                 // 1u 的像素宽
const KEY_H = 40;
const KB_ORIGIN = { x: 214 - (15 * U) / 2, y: 316 };

for (const key of keys) {
  const x = KB_ORIGIN.x + key.uStart * U;
  const w = key.uWidth * U;
  this.roundRect(ctx, x, y, w - 3, KEY_H, 6);
  ctx.fillStyle = key.accent === 'mod' ? '#1b2a45' : '#22314d';
  ctx.fill();
  ctx.fillStyle = '#9db2d6';
  ctx.font = '11px sans-serif';
  ctx.fillText(key.label, x + 8, y + 26);
}
```

用单位 `u` 的好处：108 键配列复用同一套代码，只是 `totalUnits` 从 15 变 22.7。

## 验收

- [ ] 猫在 420×440 里居中，比例正常
- [ ] 呼吸是缓慢起伏，不是缩放
- [ ] 眨眼间隔随机，约 3–7 秒一次
- [ ] 键盘在猫身前，按键文字清晰
- [ ] 改变窗口大小，所有元素等比缩放

## 本章踩坑

| 现象 | 原因 | 解决 |
|---|---|---|
| 切后台回来猫飞天 | `dt` 太大 | `Math.min(0.05, dt)` |
| 高分屏上糊 | 没乘 dpr | `setTransform(dpr,...)` |
| 眨眼像闪光灯 | 时长太短/太长 | 160ms，加缓动 |
| 键盘盖住爪子 | 顺序反了 | 爪子最后画 |
| 呼吸像坐电梯 | 位移太大 | 控制在 1–2px |

下一章：[弹簧：让它像活的 →](04-spring-motion.md)