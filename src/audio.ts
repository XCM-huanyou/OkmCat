class CatAudio {
  private ctx: AudioContext | null = null;
  private enabled = true;
  private master: GainNode | null = null;
  private meowActive = false;
  private nextMeowTimer: number | null = null;

  public setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    if (!enabled) {
      this.setPurrIntensity(0);
    }
  }

  private ensureCtx(): boolean {
    if (!this.enabled) return false;
    if (!this.ctx) {
      const AC =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AC) return false;
      const ctx = new AC();
      const master = ctx.createGain();
      master.gain.value = 0.6;
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 5600;
      master.connect(lp);
      lp.connect(ctx.destination);
      this.ctx = ctx;
      this.master = master;
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    return true;
  }

  public setPurrIntensity(intensity: number): void {
    const active = this.enabled && intensity > 0.05;
    if (active === this.meowActive) return;
    this.meowActive = active;
    if (active) {
      if (!this.ensureCtx()) return;
      this.playMimi();
      this.scheduleNextMeow();
    } else if (this.nextMeowTimer !== null) {
      window.clearTimeout(this.nextMeowTimer);
      this.nextMeowTimer = null;
    }
  }

  private scheduleNextMeow(): void {
    if (!this.meowActive) return;
    const delay = 2300 + Math.random() * 1900;
    this.nextMeowTimer = window.setTimeout(() => {
      this.nextMeowTimer = null;
      if (this.meowActive) {
        this.playMimi();
        this.scheduleNextMeow();
      }
    }, delay);
  }

  private playMimi(): void {
    if (!this.ctx || !this.master) return;
    const t0 = this.ctx.currentTime + 0.02;
    this.playSyllable(t0, 1.0, 1.0);
    this.playSyllable(t0 + 0.3, 0.86, 0.78);
  }

  private playSyllable(t: number, pitchMul: number, gainMul: number): void {
    const ctx = this.ctx;
    const master = this.master;
    if (!ctx || !master) return;
    const dur = 0.3 + Math.random() * 0.05;
    const f0 = 615 * pitchMul * (0.95 + Math.random() * 0.1);

    const amp = ctx.createGain();
    amp.gain.setValueAtTime(0.0001, t);
    amp.gain.exponentialRampToValueAtTime(0.5 * gainMul, t + 0.035);
    amp.gain.exponentialRampToValueAtTime(0.24 * gainMul, t + dur * 0.62);
    amp.gain.exponentialRampToValueAtTime(0.0006, t + dur);
    amp.connect(master);

    const vowel = ctx.createBiquadFilter();
    vowel.type = 'bandpass';
    vowel.frequency.setValueAtTime(980, t);
    vowel.frequency.exponentialRampToValueAtTime(1250, t + dur * 0.35);
    vowel.frequency.exponentialRampToValueAtTime(860, t + dur);
    vowel.Q.value = 1.7;
    const vowelGain = ctx.createGain();
    vowelGain.gain.value = 1.0;
    vowel.connect(vowelGain);
    vowelGain.connect(amp);

    const sweet = ctx.createBiquadFilter();
    sweet.type = 'bandpass';
    sweet.frequency.value = 2950;
    sweet.Q.value = 2.4;
    const sweetGain = ctx.createGain();
    sweetGain.gain.value = 0.42;
    sweet.connect(sweetGain);
    sweetGain.connect(amp);

    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(f0 * 0.8, t);
    osc.frequency.exponentialRampToValueAtTime(f0 * 1.24, t + dur * 0.32);
    osc.frequency.exponentialRampToValueAtTime(f0 * 0.6, t + dur);
    osc.connect(vowel);
    osc.connect(sweet);

    const sub = ctx.createOscillator();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(f0 * 0.8, t);
    sub.frequency.exponentialRampToValueAtTime(f0 * 1.24, t + dur * 0.32);
    sub.frequency.exponentialRampToValueAtTime(f0 * 0.6, t + dur);
    const subGain = ctx.createGain();
    subGain.gain.value = 0.55;
    sub.connect(subGain);
    subGain.connect(amp);

    const vib = ctx.createOscillator();
    vib.type = 'sine';
    vib.frequency.value = 6.2 + Math.random() * 1.2;
    const vibGain = ctx.createGain();
    vibGain.gain.setValueAtTime(0, t);
    vibGain.gain.linearRampToValueAtTime(13, t + dur * 0.55);
    vib.connect(vibGain);
    vibGain.connect(osc.frequency);
    vibGain.connect(sub.frequency);

    osc.start(t);
    sub.start(t);
    vib.start(t);
    const stopAt = t + dur + 0.06;
    osc.stop(stopAt);
    sub.stop(stopAt);
    vib.stop(stopAt);
  }
}

export const catAudio = new CatAudio();
