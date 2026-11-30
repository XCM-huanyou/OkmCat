type Voice = {
  midi: number;
  gain: GainNode;
  oscs: OscillatorNode[];
  noise: AudioBufferSourceNode | null;
  startedAt: number;
  released: boolean;
};

const MAX_VOICES = 24;
const PARTIAL_GAINS = [1, 0.42, 0.2, 0.1, 0.05];

export class PianoAudio {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private noiseBuf: AudioBuffer | null = null;
  private enabled = false;
  private voices = new Set<Voice>();

  public setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    if (enabled) {
      this.ensureCtx();
    } else {
      for (const v of Array.from(this.voices)) this.stopVoice(v, 0.08);
    }
  }

  public isEnabled(): boolean {
    return this.enabled;
  }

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
    const ctx = new AC();
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -16;
    comp.knee.value = 18;
    comp.ratio.value = 5;
    comp.attack.value = 0.004;
    comp.release.value = 0.18;
    const master = ctx.createGain();
    master.gain.value = 0.9;
    master.connect(comp);
    comp.connect(ctx.destination);
    this.ctx = ctx;
    this.master = master;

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

  public noteOn(midi: number, velocity = 0.85): void {
    if (!this.enabled || !this.ensureCtx() || !this.ctx || !this.master) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const f = 440 * 2 ** ((midi - 69) / 12);
    const vel = Math.max(0.25, Math.min(1, velocity));

    while (this.voices.size >= MAX_VOICES) {
      const oldest = this.voices.values().next().value as Voice | undefined;
      if (!oldest) break;
      this.stopVoice(oldest, 0.05);
    }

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
      pan.connect(this.master);
    } else {
      out.connect(filter);
      filter.connect(this.master);
    }

    const voice: Voice = { midi, gain: out, oscs: [], noise: null, startedAt: now, released: false };
    const inharm = 0.00012 + (midi < 55 ? 0.00022 : 0.00006);
    const bright = 0.75 + vel * 0.45;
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
      voice.oscs.push(osc);
    }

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
      voice.noise = noise;
    }

    this.voices.add(voice);
    const lastOsc = voice.oscs[voice.oscs.length - 1];
    if (lastOsc) {
      lastOsc.onended = () => this.voices.delete(voice);
    }
  }

  public noteOff(midi: number): void {
    if (!this.ctx) return;
    for (const v of Array.from(this.voices)) {
      if (v.midi === midi && !v.released) {
        this.stopVoice(v, 0.14);
      }
    }
  }

  private stopVoice(v: Voice, fadeSec: number): void {
    if (!this.ctx || v.released) return;
    v.released = true;
    const now = this.ctx.currentTime;
    try {
      v.gain.gain.cancelScheduledValues(now);
      const current = Math.max(0.0002, v.gain.gain.value);
      v.gain.gain.setValueAtTime(current, now);
      v.gain.gain.exponentialRampToValueAtTime(0.0002, now + fadeSec);
    } catch {
    }
    const stopAt = now + fadeSec + 0.05;
    for (const osc of v.oscs) {
      try {
        osc.stop(stopAt);
      } catch {
      }
    }
    if (v.noise) {
      try {
        v.noise.stop(stopAt);
      } catch {
      }
    }
    window.setTimeout(() => this.voices.delete(v), (fadeSec + 0.2) * 1000);
  }
}

export const pianoAudio = new PianoAudio();
