// 创作者: SUYUHUAN
// 创作灵感: 一次孤独时光的理解
// 联系方式: 18928465260@163.com

type Voice = {
  midi: number;
  gain: GainNode;
  src: AudioBufferSourceNode | OscillatorNode;
  released: boolean;
};

const MAX_VOICES = 32;
const SAMPLE_TAIL_CAP_SEC = 6.0;
const PARTIAL_GAINS = [1, 0.42, 0.2, 0.1, 0.05];
const SAMPLE_NOTES = [48, 51, 54, 57, 60, 63, 66, 69, 72, 75, 78, 81, 84];
const BASE_URL = (import.meta as unknown as { env?: { BASE_URL?: string } }).env?.BASE_URL ?? '/';

export class PianoAudio {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private comp: DynamicsCompressorNode | null = null;
  private noiseBuf: AudioBuffer | null = null;
  private enabled = false;
  private voices = new Set<Voice>();
  private samples = new Map<number, AudioBuffer>();
  private samplesLoading = false;
  private samplesReady = false;

  // 开关钢琴音频(进入/退出演奏模式),关闭时停掉所有发声
  public setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    if (enabled) {
      this.ensureCtx();
      void this.ensureSamples();
    } else {
      for (const v of Array.from(this.voices)) this.stopVoice(v, 0.08);
    }
  }

  // 查询钢琴音频是否开启
  public isEnabled(): boolean {
    return this.enabled;
  }

  // 确保 WebAudio 上下文与压缩器/主增益已创建
  private ensureCtx(): boolean {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume().catch(() => {});
      }
      return true;
    }
    const AC =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AC) return false;
    const ctx = new AC({ latencyHint: 'interactive' });
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14;
    comp.knee.value = 16;
    comp.ratio.value = 4.5;
    comp.attack.value = 0.003;
    comp.release.value = 0.16;
    const master = ctx.createGain();
    master.gain.value = 0.92;
    master.connect(comp);
    comp.connect(ctx.destination);
    this.ctx = ctx;
    this.master = master;
    this.comp = comp;

    const len = Math.floor(ctx.sampleRate * 0.05);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 2;
    }
    this.noiseBuf = buf;
    if (ctx.state === 'suspended') {
      void ctx.resume().catch(() => {});
    }
    return true;
  }

  // 并发加载全部钢琴采样 mp3 到内存(幂等)
  private async ensureSamples(): Promise<void> {
    if (this.samplesReady || this.samplesLoading || !this.ctx) return;
    this.samplesLoading = true;
    const ctx = this.ctx;
    await Promise.all(
      SAMPLE_NOTES.map(async (m) => {
        try {
          const res = await fetch(`${BASE_URL}piano/${m}.mp3`);
          if (!res.ok) return;
          const ab = await res.arrayBuffer();
          const buf = await ctx.decodeAudioData(ab);
          this.samples.set(m, buf);
        } catch {
        }
      }),
    );
    this.samplesReady = true;
  }

  // 预热:创建上下文并开始加载采样
  public preload(): void {
    if (this.ensureCtx()) {
      void this.ensureSamples();
    }
  }

  // 找到与目标 MIDI 音高最接近的采样
  private nearestSample(midi: number): number {
    let best = SAMPLE_NOTES[0];
    let bestDist = Infinity;
    for (const s of SAMPLE_NOTES) {
      const d = Math.abs(s - midi);
      if (d < bestDist) {
        bestDist = d;
        best = s;
      }
    }
    return best;
  }

  // 按下一个琴键:优先播放采样(变速),未加载则合成兜底
  public noteOn(midi: number, velocity = 0.85): void {
    if (!this.enabled || !this.ensureCtx() || !this.ctx || !this.master) return;
    const vel = Math.max(0.25, Math.min(1, velocity));

    while (this.voices.size >= MAX_VOICES) {
      const oldest = this.voices.values().next().value as Voice | undefined;
      if (!oldest) break;
      this.stopVoice(oldest, 0.08);
    }

    const sampleMidi = this.nearestSample(midi);
    const buf = this.samples.get(sampleMidi);
    if (buf) {
      this.playSample(midi, buf, sampleMidi, vel);
    } else {
      this.playSynth(midi, vel);
    }
  }

  // 用采样缓冲播放一个音符(移调、力度滤波、自然尾音)
  private playSample(midi: number, buf: AudioBuffer, sampleMidi: number, vel: number): void {
    const ctx = this.ctx!;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const rate = 2 ** ((midi - sampleMidi) / 12);
    src.playbackRate.value = rate;

    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = Math.min(15000, 4200 + vel * 7200);
    lp.Q.value = 0.2;

    const g = ctx.createGain();
    const registerBoost = midi < 52 ? 1.06 : midi > 72 ? 0.94 : 1.0;
    const peak = vel * 0.95 * registerBoost;
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(peak, now + 0.004);

    const naturalDur = buf.duration / rate;
    if (naturalDur > SAMPLE_TAIL_CAP_SEC) {
      g.gain.setValueAtTime(peak, now + SAMPLE_TAIL_CAP_SEC - 1.4);
      g.gain.exponentialRampToValueAtTime(0.0004, now + SAMPLE_TAIL_CAP_SEC);
      try {
        src.stop(now + SAMPLE_TAIL_CAP_SEC + 0.05);
      } catch {
      }
    }

    src.connect(lp);
    lp.connect(g);
    g.connect(this.master!);
    src.start(now);
    const voice: Voice = { midi, gain: g, src, released: false };
    this.voices.add(voice);
    src.onended = () => this.voices.delete(voice);
  }

  // 用振荡器+噪声合成一个钢琴音(采样未就绪时的兜底)
  private playSynth(midi: number, vel: number): void {
    const ctx = this.ctx!;
    const now = ctx.currentTime;
    const f = 440 * 2 ** ((midi - 69) / 12);

    const out = ctx.createGain();
    const registerBoost = midi < 55 ? 1.12 : midi > 84 ? 0.9 : 1;
    const peak = 0.22 * vel * registerBoost;
    const decaySec = Math.max(0.85, Math.min(2.9, 3.1 - (midi - 42) * 0.032));
    out.gain.setValueAtTime(0.0001, now);
    out.gain.linearRampToValueAtTime(peak, now + 0.005);
    out.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak * 0.001), now + decaySec);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = Math.min(9000, 1400 + vel * 3600 + f * 0.6);
    filter.Q.value = 0.4;

    const pan = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
    if (pan) {
      pan.pan.value = Math.max(-0.55, Math.min(0.55, (midi - 63) / 34));
      out.connect(filter);
      filter.connect(pan);
      pan.connect(this.master!);
    } else {
      out.connect(filter);
      filter.connect(this.master!);
    }

    const voice: Voice = { midi, gain: out, src: null as unknown as OscillatorNode, released: false };
    const inharm = 0.00012 + (midi < 55 ? 0.00022 : 0.00006);
    const bright = 0.75 + vel * 0.45;
    let lastOsc: OscillatorNode | null = null;
    for (let n = 1; n <= PARTIAL_GAINS.length; n++) {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = f * n * Math.sqrt(1 + inharm * n * n);
      osc.detune.value = (Math.random() - 0.5) * 3.2;
      const g = ctx.createGain();
      g.gain.value = PARTIAL_GAINS[n - 1] * (n === 1 ? 1 : bright);
      osc.connect(g);
      g.connect(out);
      osc.start(now);
      osc.stop(now + decaySec + 0.15);
      lastOsc = osc;
    }
    voice.src = lastOsc!;
    if (this.noiseBuf) {
      const noise = ctx.createBufferSource();
      noise.buffer = this.noiseBuf;
      const nFilter = ctx.createBiquadFilter();
      nFilter.type = 'bandpass';
      nFilter.frequency.value = Math.min(6000, 1800 + f * 1.5);
      nFilter.Q.value = 0.9;
      const nGain = ctx.createGain();
      nGain.gain.setValueAtTime(0.11 * vel, now);
      nGain.gain.exponentialRampToValueAtTime(0.0004, now + 0.045);
      noise.connect(nFilter);
      nFilter.connect(nGain);
      nGain.connect(out);
      noise.start(now);
      noise.stop(now + 0.06);
    }

    this.voices.add(voice);
    if (lastOsc) {
      lastOsc.onended = () => this.voices.delete(voice);
    }
  }

  // 松开琴键:让该音按制音器曲线自然衰减
  public noteOff(midi: number): void {
    if (!this.ctx) return;
    for (const v of Array.from(this.voices)) {
      if (v.midi === midi && !v.released) {
        this.stopVoice(v, 0.85);
      }
    }
  }

  // 让某个发声体按指定时长淡出并停止
  private stopVoice(v: Voice, fadeSec: number): void {
    if (!this.ctx || v.released) return;
    v.released = true;
    this.voices.delete(v);
    const now = this.ctx.currentTime;
    try {
      const current = Math.max(0.0002, v.gain.gain.value);
      v.gain.gain.cancelScheduledValues(now);
      v.gain.gain.setValueAtTime(current, now);
      v.gain.gain.exponentialRampToValueAtTime(0.0002, now + fadeSec);
    } catch {
    }
    try {
      v.src.stop(now + fadeSec + 0.05);
    } catch {
    }
  }
}

export const pianoAudio = new PianoAudio();
