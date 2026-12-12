# 第 04 章：弹簧——让它像活的

> 对应真实文件：`src/catEngine.ts`（`class Spring` 与全部 `xxxSpring` 成员）

## 目标

把第 03 章那只「会呼吸的图」升级成「有重量的生物」：眼睛追鼠标会甩过头再回来，被打一下会抖三下，转头有惯性。

## 为什么不用缓动函数

`easeOutCubic` 这类补间有个致命问题：**目标一变，速度就重置**。你把鼠标从左边甩到右边，眼睛会立刻反向加速，看起来像在「跳切」。

弹簧不一样：它保留**速度**。目标变了，它带着原有速度继续走，自然地过冲、回弹、收敛。这就是「活物」和「UI 组件」的分界线。

## 1. 核心：一个阻尼弹簧

OkmCat 的 `Spring` 只有 30 行，但支撑了整只猫：

```ts
class Spring {
  public x: number;        // 当前位置
  public v = 0;            // 当前速度
  public hz: number;       // 固有频率（越大越快）
  public damping: number;  // 阻尼比（<1 会过冲，=1 临界，>1 迟钝）

  constructor(initial = 0, hz = 2.4, damping = 0.72) {
    this.x = initial;
    this.hz = hz;
    this.damping = damping;
  }

  public step(target: number, dt: number): number {
    const w = 2 * Math.PI * this.hz;              // 角频率
    const n = Math.max(1, Math.ceil(dt * 240));   // 子步数
    const h = dt / n;                             // 子步长
    for (let i = 0; i < n; i++) {
      // 加速度 = 弹簧力 - 阻尼力
      this.v += (w * w * (target - this.x) - 2 * this.damping * w * this.v) * h;
      this.x += this.v * h;
    }
    return this.x;
  }

  public kick(dv: number): void { this.v += dv; }  // 施加冲量
  public set(val: number): void { this.x = val; this.v = 0; }
}
```

## 2. 逐行讲

**`w = 2π·hz`**：`hz` 是「每秒振动次数」。`hz=2.4` 意味着 1 秒内大约来回 2.4 次，收敛时间约 0.4 秒。这是个手感参数：

| hz | 感觉 | 用在哪 |
|---|---|---|
| 1.9 | 缓慢、厚重 | 脊柱前倾 |
| 2.6 | 正常 | 歪头 |
| 5.2 | 轻快 | 耳朵抖动 |
| 9.5 | 神经质 | 眼珠追随 |

**`damping`**：

- `0.3`：弹很久，像果冻（适合「被打一下」）
- `0.7`：一到两次回弹（大多数姿态）
- `1.0`：不过冲，像机械臂

**为什么要浮点阻尼而不是整数 `k/c`**：因为阻尼比直接对应「看起来弹几下」，调参时直觉更准。

**子步循环 `n = ceil(dt * 240)`**：这是全书最容易被忽略、但后果最严重的一行。

显式欧拉积分在 `dt` 大时会**发散**（数值爆炸）。你 60fps 时 `dt≈0.0167`，看起来没事；用户开了 30fps 的省电模式，`dt=0.033`，弹簧可能直接飙到无穷大，猫就飞走了。所以固定按 1/240 秒切分：

```ts
const n = Math.max(1, Math.ceil(dt * 240)); // 16.7ms → 5 个子步
```

代价是 5 倍计算量，但 `Spring` 只是一次乘加，5×30 个弹簧也就几微秒，完全无感。

**`kick(dv)`**：这是「活着」的关键。打字时给眼睛一个横向冲量：

```ts
this.eyeXSpring.kick(-40);  // 被按键震了一下
```

它不会立刻瞬移，而是「被撞了一下」地弹过去，再弹回来。

## 3. 一只猫需要多少根弹簧

OkmCat 用了 12 根，每根负责一个自由度：

```ts
private eyeXSpring    = new Spring(0, 9.5, 0.96);  // 眼珠水平
private eyeYSpring    = new Spring(0, 9.5, 0.96);  // 眼珠垂直
private earPerkSpring = new Spring(0, 5.2, 0.36);  // 耳朵竖立（弹）
private headTiltSpring= new Spring(0, 2.6, 0.62);  // 歪头角度
private faceTurnSpring= new Spring(0, 2.9, 0.74);  // 转头朝向
private spineLeanSpring=new Spring(0, 1.9, 0.72);  // 脊柱前倾（打字时）
private hunchSpring   = new Spring(0, 2.0, 0.68);  // 弓背
private squashSpring  = new Spring(0, 2.6, 0.54);  // 挤压回弹
private curiousSpring = new Spring(0, 3.8, 0.72);  // 好奇程度
private crossSpring   = new Spring(0, 1.9, 0.86);  // 生气（炸毛）
private deskHopSpring = new Spring(0, 9.2, 0.34);  // 桌面小跳
private headsetSpring = new Spring(0, 5.4, 0.70);  // 戴耳机过渡
```

注意 `earPerkSpring` 和 `deskHopSpring` 的 damping 都低于 0.4——**刻意让它多弹几下**。耳朵和跳跃是「有弹性的东西」，过阻尼反而假。

## 4. 每帧怎么用

```ts
private update(dt: number, now: number): void {
  // 1. 决定目标值（业务逻辑）
  const targetEyeX = this.cursorOverCat ? 0 : (this.cursorRelX - 0.5) * 2;

  // 2. 弹簧逼近
  this.eyeLookX = this.eyeXSpring.step(targetEyeX, dt);
  this.earPerk = this.earPerkSpring.step(this.curious ? 1 : 0, dt);

  // 3. 叠加呼吸等周期项（不参与积分）
  this.breathPhase += dt;
}
```

三个原则：

1. **弹簧只吃标量目标**，不要把整个对象塞进去；
2. **周期项（呼吸、尾巴摆动）不要走弹簧**，直接正弦，否则会互相干扰；
3. **目标值要做死区**，比如 `|target| < 0.02` 就归零，避免永远在微抖。

## 5. 一个组合案例：被打一下

用户戳猫 → 生气：

```ts
private pokeAnnoy(amount: number, now: number): void {
  this.annoy = Math.min(1, this.annoy + amount);
  this.lastPokeAt = now;
  this.squashSpring.kick(6);      // 身体被压扁
  this.earPerkSpring.kick(-3);    // 耳朵向后甩
  this.headTiltSpring.kick(4);    // 头歪一下
  this.wakeCat(now);              // 从睡眠中惊醒
}
```

三个弹簧同时被踢，各自衰减节奏不同，叠加起来就是「被戳了一下，抖了抖，不高兴地歪头」——**没有任何关键帧动画**，全是物理涌现。

## 6. 调参工作流

不要盲调。按这个顺序：

1. 先定 `hz`：把 `damping` 设 1.0，只调快慢，找到「看起来合理」的频率；
2. 再降到 0.7：看回弹次数，一到两次最好；
3. 最后用 `kick()` 测冲量：数值大概是目标位移的 3–6 倍。

一个快速调试法——在 `main.ts` 里挂个临时控制台：

```ts
(window as any).tuneSpring = (hz: number, damping: number) => {
  engine.debugSpring.hz = hz;
  engine.debugSpring.damping = damping;
};
```

## 验收

- [ ] 眼睛追鼠标会轻微过冲再停住
- [ ] 打字时猫有「被震」的反应
- [ ] 把 dt 人为改成 0.1（模拟卡顿），弹簧不发散
- [ ] 每个姿态都能单独调 hz / damping 而不影响别的

## 本章踩坑

| 现象 | 原因 | 解决 |
|---|---|---|
| 猫飞走/数值 NaN | dt 太大导致积分发散 | 子步 + 钳制 dt |
| 动作像跳切 | 每帧重设 `x` | 只改 target，让 step 收敛 |
| 永远在微抖 | 目标有噪声 | 加死区 |
| 呼吸和动作打架 | 呼吸也走了弹簧 | 周期项走正弦 |

下一章：[全局键鼠钩子 →](05-global-hooks.md)