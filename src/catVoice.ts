// 创作者: SUYUHUAN
// 创作灵感: 一次孤独时光的理解
// 联系方式: 18928465260@163.com

// OkmCat 专属配音库:manifest.json 中的台词直接播放录制的角色音频,
// 未收录的文案回退到系统 TTS(见 audio.ts),保证任意文本都能发声。

interface VoiceManifest {
  [phrase: string]: string;
}

class CatVoice {
  private manifest: VoiceManifest = {};
  private buffers = new Map<string, AudioBuffer>();
  private ctx: AudioContext | null = null;
  private current: AudioBufferSourceNode | null = null;
  private master: GainNode | null = null;
  private started = false;

  // 已收录台词数(供设置页/调试展示)
  public get recordedCount(): number {
    return this.buffers.size;
  }

  private ensureGraph(): AudioContext {
    if (!this.ctx) {
      this.ctx = new AudioContext();
      this.master = this.ctx.createGain();
      this.master.gain.value = 1;
      this.master.connect(this.ctx.destination);
    }
    return this.ctx;
  }

  // 加载配音清单并预解码全部可用音频(幂等)
  public async init(): Promise<void> {
    if (this.started) return;
    this.started = true;
    let manifest: VoiceManifest;
    try {
      const base = (import.meta as unknown as { env?: { BASE_URL?: string } }).env?.BASE_URL ?? '/';
      const res = await fetch(`${base}voice/manifest.json`);
      if (!res.ok) return;
      manifest = (await res.json()) as VoiceManifest;
    } catch {
      return;
    }
    const ctx = this.ensureGraph();
    await Promise.all(
      Object.entries(manifest).map(async ([phrase, file]) => {
        try {
          const base = (import.meta as unknown as { env?: { BASE_URL?: string } }).env?.BASE_URL ?? '/';
          const res = await fetch(`${base}voice/${file}`);
          if (!res.ok) return;
          const buf = await ctx.decodeAudioData(await res.arrayBuffer());
          this.buffers.set(phrase, buf);
        } catch {
          // 单条音频缺失/损坏,静默回退到系统 TTS
        }
      }),
    );
  }

  // 尝试用专属配音播报;命中返回 true,未命中返回 false(调用方回退 TTS)
  public speak(text: string): boolean {
    const buf = this.buffers.get(text.trim());
    if (!buf || !this.master) return false;
    const ctx = this.ensureGraph();
    if (ctx.state === 'suspended') void ctx.resume().catch(() => {});
    this.stop();
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.connect(this.master);
    src.onended = () => {
      if (this.current === src) this.current = null;
    };
    this.current = src;
    src.start();
    return true;
  }

  // 停止当前配音播放(与 speechSynthesis.cancel() 语义对齐)
  public stop(): void {
    if (this.current) {
      try {
        this.current.onended = null;
        this.current.stop();
      } catch {
      }
      this.current = null;
    }
  }
}

export const catVoice = new CatVoice();
