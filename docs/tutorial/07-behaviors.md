# 第 07 章：行为状态机

> 对应真实文件：`src/catEngine.ts`（`update` 内的状态分支、`recordPointerSpeed`、`pokeAnnoy`、`wakeCat`）

## 目标

让猫会「摸头呼噜」「快速晃鼠标变好奇」「被戳多了生气」「久不动睡着」，而且这些行为**互不打架**。

## 1. 先列清楚有哪些行为

| 行为 | 触发条件 | 退出条件 | 优先级 |
|---|---|---|---|
| 打字反应 | 收到按键 | 300ms 无输入 | 3 |
| 摸头 | 光标在猫身上停留/划动 | 光标离开 600ms | 3 |
| 好奇 | 鼠标速度 > 阈值 | 2.2s 后 | 2 |
| 生气 | 短时间内被戳 ≥ 3 次 | 4s 后衰减 | 2 |
| 睡眠 | 90s 无任何输入 | 任意输入 | 0（最低，可被任意打断） |
| 眨眼 | 计时器 | 瞬时 | —（正交，随时） |

## 2. 为什么不用「状态机类」

很多人会写一个 `StateMachine` 类 + 状态枚举。OkmCat 用的是**一堆 `boolean` + 一个 `priority()` 函数**。原因：

- 行为是**可叠加**的，不是互斥的。猫可以一边打盹一边被摸头（然后半睁眼）；
- 状态机类会逼你处理 `prevState → nextState` 的所有组合，最后变成一团 `match`；
- 时间驱动的行为，本质上就是「倒计时 + 标志位」。

## 3. 核心：每帧重新仲裁

```ts
private update(dt: number, now: number): void {
  // 1. 所有倒计时先走
  if (this.asleep) this.sleepTimer += dt;
  if (this.curiousUntil && now > this.curiousUntil) this.curiousUntil = 0;
  this.annoy = Math.max(0, this.annoy - dt * 0.25);   // 生气每秒衰减 0.25

  // 2. 计算当前有效行为
  const p = this.activePriority(now);
  this.isCurious = p >= 2 && this.curiousUntil > now;
  this.isCross   = p >= 2 && this.annoy > 0.55;

  // 3. 把行为翻译成弹簧目标
  this.curiousSpring.step(this.isCurious ? 1 : 0, dt);
  this.crossSpring.step(this.isCross ? 1 : 0, dt);

  // 4. 睡眠是最低优先级，只在没有任何输入时成立
  if (this.asleep && this.anyActivityRecently(now)) this.wakeCat(now);
}
```

关键点：**先算「谁在生效」，再翻译成数值**。不要在每个行为里直接改绘制参数，否则两个行为同时生效时会互相覆盖。

## 4. 摸头

摸头不是「鼠标在猫身上」，而是**在猫身上划动**。判断依据是累积的划动距离：

```ts
private petStrokes = 0;
private lastPetSampleAt = 0;

onWindowCursor(relX: number, relY: number, overCat: boolean): void {
  this.cursorRelX = relX;
  this.cursorRelY = relY;
  this.cursorOverCat = overCat;

  const now = performance.now();
  if (overCat) {
    const dt = (now - this.lastPetSampleAt) / 1000;
    if (dt > 0 && dt < 0.2) {
      const dist = Math.hypot(relX - this.lastPetX, relY - this.lastPetY);
      this.petStrokes += dist * 6;          // 划动距离累积
    }
    this.lastPetAt = now;
  }
  this.lastPetSampleAt = now;
  this.lastPetX = relX;
  this.lastPetY = relY;
}
```

`petStrokes` 决定呼噜强度，超过阈值就说「爱你」：

```ts
if (this.petStrokes > 3.2 && now - this.lastPurrAt > 4200) {
  this.lastPurrAt = now;
  this.petStrokes = 0;
  catAudio.startPurr();          // 呼噜
  this.speakLove();              // 语音「爱你」
  this.heartFx();                // 飘心
}
```

为什么是「划动距离」而不是「停留时间」？因为**摸头是来回蹭**，静止悬停不该触发。这个细节决定了它像猫还是像按钮。

## 5. 好奇：快速晃鼠标

```ts
private recordPointerSpeed(nx: number, ny: number, now: number): void {
  const dt = (now - this.lastPointerSampleAt) / 1000;
  if (dt <= 0) return;
  const speed = Math.hypot(nx - this.lastNx, ny - this.lastNy) / dt;

  if (speed > 2.4 && now - this.lastCuriousAt > 5200) {
    this.lastCuriousAt = now;
    this.curiousUntil = now + 2200;
    this.eyeXSpring.kick(-30);
    this.earPerkSpring.kick(4);
  }
  this.lastNx = nx; this.lastNy = ny;
  this.lastPointerSampleAt = now;
}
```

阈值 `2.4` 是「每秒划过 2.4 个屏幕宽度」。太低会导致正常用鼠标就触发，太高要甩很久。

## 6. 生气：戳

```ts
private pokeAnnoy(amount: number, now: number): void {
  this.annoy = Math.min(1, this.annoy + amount);
  this.lastPokeAt = now;
  this.squashSpring.kick(6);
  this.earPerkSpring.kick(-3);
  this.headTiltSpring.kick(4);
  this.wakeCat(now);

  if (this.annoy > 0.85 && now - this.lastHissAt > 3000) {
    this.lastHissAt = now;
    this.speakHiss();
  }
}
```

注意**衰减必须存在**，否则猫会永远生气。`annoy -= dt * 0.25`，4 秒清空。

## 7. 睡眠

```ts
private idleSeconds = 0;

private updateSleep(dt: number): void {
  if (this.anyInputRecently()) {
    this.idleSeconds = 0;
    if (this.asleep) this.wakeCat(performance.now());
    return;
  }
  this.idleSeconds += dt;
  if (!this.asleep && this.idleSeconds > 90) {
    this.asleep = true;
    this.sleepStartedAt = performance.now();
  }
}
```

睡着后要做三件事：

1. 呼吸频率降到 0.09Hz（画 `breath` 时改频率）；
2. 生成 `z` 粒子，每 1.4 秒一个，向上飘并渐隐；
3. 眼睛完全闭合（`blinkProgress = 1`）。

## 8. 优先级函数

```ts
private activePriority(now: number): number {
  if (now - this.lastKeyAt < 300) return 3;          // 打字
  if (now - this.lastPetAt < 600) return 3;          // 摸头
  if (this.annoy > 0.55) return 2;                    // 生气
  if (this.curiousUntil > now) return 2;              // 好奇
  return this.asleep ? 0 : 1;                         // 睡眠 / 空闲
}
```

返回值不是给外面用的，而是**决定哪些行为可以「抢占」**：高优先级会压制低优先级的视觉表现（比如睡着时被摸头，会半睁眼而不是继续睡）。

## 9. 互斥 vs 叠加

不是所有行为都能叠加。OkmCat 的规则：

- **睡眠 vs 一切**：任何输入立刻唤醒，但唤醒是**渐变**的（`wakeSpring` 0→1 用 0.5s），不是瞬切；
- **生气 vs 好奇**：互斥，生气优先（`isCross` 时 `isCurious` 强制 false）；
- **摸头 vs 打字**：叠加，摸头时打字反应减半（免得抽搐）。

写成一个函数，比散落各处的 `if` 好维护：

```ts
private resolveConflicts(): void {
  if (this.isCross) this.isCurious = false;
  if (this.isPetted && this.recentTyping) this.typingIntensity *= 0.5;
}
```

## 验收

- [ ] 在猫身上来回划，会呼噜 + 说「爱你」
- [ ] 快速甩鼠标，猫睁大蓝眼
- [ ] 连戳 5 下，猫交叉眼、炸毛，4 秒后恢复
- [ ] 90 秒不动，猫睡着飘 z
- [ ] 睡着时打字，猫先醒再反应

## 本章踩坑

| 现象 | 原因 | 解决 |
|---|---|---|
| 猫永远生气 | 忘了衰减 | 每帧 `annoy -= dt*k` |
| 悬停就呼噜 | 用停留时间判断 | 改用划动距离 |
| 正常用鼠标就好奇 | 阈值太低 | 提到 2.4+ |
| 睡醒像瞬移 | 唤醒没渐变 | 加 wake 弹簧 |

下一章：[点击穿透与命中测试 →](08-click-through.md)