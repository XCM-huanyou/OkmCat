# 第 11 章：3D 引擎与声音（进阶）

> 对应真实文件：`src/catEngine3d.ts`、`src/furShader3d.ts`、`src/keyboard3d.ts`、`src/audio.ts`

## 目标

给 2D 猫加一个「手办质感」的 3D 版本，以及会呼噜、会说话的音频，且不拖慢启动。

## 1. 3D 要按需加载

Three.js 压缩后仍有 600KB+。如果首屏就加载，一只桌宠的启动时间会变成 1 秒——用户会以为卡死了。

```ts
let Engine3D: typeof import('./catEngine3d').OkmCatEngine3D | null = null;

async function ensure3d(): Promise<boolean> {
  if (Engine3D) return true;
  try {
    const mod = await import('./catEngine3d');
    Engine3D = mod.OkmCatEngine3D;
    return true;
  } catch {
    return false;   // 加载失败，静默回落 2D
  }
}
```

再包一层 WebGL 可用性检测：

```ts
function webglOk(): boolean {
  const c = document.createElement('canvas');
  return !!(c.getContext('webgl2') || c.getContext('webgl'));
}
```

**失败必须回落**，不能白屏。老显卡、远程桌面、虚拟机里，WebGL 经常拿不到上下文。

## 2. 身体用 LatheGeometry 车削

猫的身体是个「上窄下宽的梨形」。用车削（旋转体）最省事：

```ts
const profile = [
  new THREE.Vector2(0.00, 0.00),
  new THREE.Vector2(0.46, 0.10),
  new THREE.Vector2(0.62, 0.45),
  new THREE.Vector2(0.60, 0.95),
  new THREE.Vector2(0.48, 1.35),
  new THREE.Vector2(0.40, 1.62),
];
const body = new THREE.Mesh(
  new THREE.LatheGeometry(profile, 48),
  furMaterial
);
```

轮廓点决定体形。第 4 个点（最宽处）调到 `0.66` 就是胖猫，`0.52` 就是瘦猫——**体形也是参数**。

## 3. 五官要贴合曲面

把眼睛做成平面贴片，从侧面看会「浮」在脸上。解法是先算曲面高度，再把贴片顶点按曲面偏移：

```ts
function surfaceZ(x: number, y: number): number {
  // 用身体轮廓近似：半径随高度变化
  const r = radiusAt(y);
  const d = Math.min(1, Math.sqrt(x * x) / r);
  return Math.sqrt(Math.max(0, 1 - d * d)) * r * 0.98;
}

function makeCurvedFacePatchGeo(w: number, h: number, seg = 8): THREE.BufferGeometry {
  const geo = new THREE.PlaneGeometry(w, h, seg, seg);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i);
    pos.setZ(i, surfaceZ(x, y));
  }
  geo.computeVertexNormals();
  return geo;
}
```

这样眼睛、腮红、眉毛都像「贴」在脸上。

> 细节：贴片材质要开 `polygonOffset`，否则和身体表面 z-fighting，会闪烁。
>
> ```ts
> material.polygonOffset = true;
> material.polygonOffsetFactor = -1;
> material.polygonOffsetUnits = -1;
> ```

## 4. 毛发着色器

不要用贴图。用 `ShaderMaterial`，按世界坐标做噪声，得到「毛茸茸」的边缘和明暗：

```glsl
// 片元着色器（简化）
float n = noise(vWorldPos * 8.0);
vec3 color = mix(uFurDark, uFurLight, n * 0.6 + 0.4);
// 边缘光
float rim = pow(1.0 - abs(dot(vNormal, vViewDir)), 2.0);
color += uRimColor * rim * 0.35;
```

好处：换肤只要改 `uFurLight/uFurDark/uRimColor` 三个 uniform，不用重新出图。这和第 09 章的皮肤系统天然对接。

## 5. 键盘的弹簧

每个键是一个独立的小盒子，带自己的 `Spring`：

```ts
class Key3D {
  spring = new Spring(0, 30, 0.5);
  mesh: THREE.Mesh;
  update(dt: number, pressed: boolean): void {
    const z = this.spring.step(pressed ? -0.06 : 0, dt);
    this.mesh.position.z = this.baseZ + z;
  }
}
```

30Hz 的弹簧，按下去「啪」一下弹回，非常解压。

## 6. 呼噜声：不是播放音频文件

`audio.ts` 用 WebAudio 现场合成呼噜，不占资源包：

```ts
function buildPurr(ctx: AudioContext): AudioNode {
  // 1. 噪声源
  const noise = ctx.createBufferSource();
  noise.buffer = whiteNoiseBuffer(ctx, 2);
  noise.loop = true;

  // 2. 三段带通：低频体感 + 中频呼吸
  const lp = ctx.createBiquadFilter();
  lp.type = 'bandpass'; lp.frequency.value = 190; lp.Q.value = 1.2;

  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass'; bp.frequency.value = 520; bp.Q.value = 3.0;

  // 3. 颤音 LFO（24.5Hz，制造"咕噜"的粗糙感）
  const lfo = ctx.createOscillator();
  lfo.frequency.value = 24.5;
  const lfoGain = ctx.createGain();
  lfoGain.gain.value = 0.35;
  lfo.connect(lfoGain).connect(lp.frequency);

  // 4. 呼吸 LFO（0.68Hz，一吸一呼）
  const breath = ctx.createOscillator();
  breath.frequency.value = 0.68;
  const breathGain = ctx.createGain();
  breathGain.gain.value = 0.30;
  breath.connect(breathGain).connect(bp.gain);

  noise.connect(lp).connect(bp).connect(ctx.destination);
  noise.start(); lfo.start(); breath.start();
  return bp;
}
```

三个频率是调出来的：

- **24.5Hz 颤音**：猫呼噜的真实基频在 20–30Hz，低于人耳可听范围，但它的**包络**作用在带通上会变成「粗糙的嗡」；
- **0.68Hz 呼吸**：一吸一呼约 1.5 秒，和静息呼吸一致；
- **190Hz / 520Hz 双带通**：低频给身体震动感，中频给「毛茸茸」的质感。

## 7. 说话用系统 TTS

「爱你」这种短句，不需要录音。用 `speechSynthesis`，但要做音色筛选：

```ts
function pickChildVoice(): SpeechSynthesisVoice | null {
  const voices = speechSynthesis.getVoices();
  const zh = voices.filter(v => v.lang.startsWith('zh'));
  // 优先找女声/童声关键词
  return zh.find(v => /female|xiaoxiao|ting|mei/i.test(v.name))
      ?? zh[0] ?? null;
}

function speakLove(): void {
  const u = new SpeechSynthesisUtterance('爱你');
  u.lang = 'zh-CN';
  u.pitch = 1.5;    // 高音，像小孩
  u.rate = 0.65;    // 慢一点，软
  u.volume = 0.7;
  const v = pickChildVoice();
  if (v) u.voice = v;
  speechSynthesis.speak(u);
}
```

`pitch: 1.5` + `rate: 0.65` 是「可爱」的两个旋钮，调反了就变成机器人。

## 8. 3D 与 2D 的取舍

| 场景 | 用哪个 |
|---|---|
| 默认 | 3D（如果 WebGL 可用） |
| 老机器 / 集显 | 2D |
| Win7 | 2D（分层窗口只支持 2D 位图） |
| OBS 推流 | 2D（更稳定、更省 CPU） |
| 截图/图标生成 | 3D（质感好） |

切换是运行时的：`setRenderMode('3d' | '2d')`，两套引擎共享同一份 `ResolvedSkin`。

## 验收

- [ ] 首次切 3D 有 300ms 左右的加载，之后秒切
- [ ] 禁用 WebGL 后自动回落 2D，不白屏
- [ ] 摸头有呼噜声，且和「爱你」不打架
- [ ] 3D 猫换皮肤，材质颜色跟着变

## 本章踩坑

| 现象 | 原因 | 解决 |
|---|---|---|
| 首屏卡 1 秒 | 同步 import Three | 动态 `import()` |
| 白屏 | WebGL 不可用 | 检测 + 回落 |
| 五官浮在脸上 | 平面贴片 | `surfaceZ` 弯曲 |
| 贴片闪烁 | z-fighting | `polygonOffset` |
| 呼噜像电钻 | 只有低频 | 加 520Hz 带通 |

下一章：[踩坑集 →](appendix-pitfalls.md)