class CatAudio {
  private enabled = true;
  private speakActive = false;
  private nextSpeakTimer: number | null = null;
  private voicesCache: SpeechSynthesisVoice[] = [];
  private voicesHooked = false;

  public setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    if (!enabled) {
      this.setPurrIntensity(0);
      if ('speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    }
  }

  public setPurrIntensity(intensity: number): void {
    const active = this.enabled && intensity > 0.05;
    if (active === this.speakActive) return;
    this.speakActive = active;
    if (active) {
      this.speakLove();
      this.scheduleNextSpeak();
    } else if (this.nextSpeakTimer !== null) {
      window.clearTimeout(this.nextSpeakTimer);
      this.nextSpeakTimer = null;
    }
  }

  private scheduleNextSpeak(): void {
    if (!this.speakActive) return;
    const delay = 3200 + Math.random() * 1800;
    this.nextSpeakTimer = window.setTimeout(() => {
      this.nextSpeakTimer = null;
      if (this.speakActive) {
        this.speakLove();
        this.scheduleNextSpeak();
      }
    }, delay);
  }

  private hookVoices(): void {
    if (this.voicesHooked || !('speechSynthesis' in window)) return;
    this.voicesHooked = true;
    const synth = window.speechSynthesis;
    const load = () => {
      this.voicesCache = synth.getVoices();
    };
    load();
    synth.addEventListener('voiceschanged', load);
  }

  private pickVoice(): SpeechSynthesisVoice | null {
    const zh = this.voicesCache.filter((v) => /zh|cmn/i.test(v.lang));
    const prefer = [
      /xiaoyou/i,
      /yunxia/i,
      /child|kid|junior|少儿|儿童|童/i,
      /xiaoxiao.*natural|natural.*xiaoxiao/i,
      /xiaoyi.*natural|natural.*xiaoyi/i,
      /xiaoxiao/i,
      /xiaoyi/i,
      /natural/i,
      /huihui/i,
      /yaoyao/i,
      /tingting/i,
      /meijia/i,
      /female/i,
      /小/i,
    ];
    for (const p of prefer) {
      const hit = zh.find((v) => p.test(v.name));
      if (hit) return hit;
    }
    return zh[0] ?? null;
  }

  private isChildVoice(v: SpeechSynthesisVoice | null): boolean {
    return !!v && /xiaoyou|yunxia|child|kid|junior|少儿|儿童|童/i.test(v.name);
  }

  private speakLove(): void {
    if (!('speechSynthesis' in window)) return;
    this.hookVoices();
    const synth = window.speechSynthesis;
    synth.cancel();
    const u = new SpeechSynthesisUtterance('爱你');
    u.lang = 'zh-CN';
    const voice = this.pickVoice();
    u.pitch = this.isChildVoice(voice) ? 1.05 : 1.5;
    u.rate = 0.65;
    u.volume = 1;
    if (voice) u.voice = voice;
    synth.speak(u);
  }

  public speakText(text: string, rate = 0.9): void {
    if (!this.enabled || !('speechSynthesis' in window)) return;
    this.hookVoices();
    const synth = window.speechSynthesis;
    synth.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'zh-CN';
    const voice = this.pickVoice();
    u.pitch = this.isChildVoice(voice) ? 1.05 : 1.5;
    u.rate = rate;
    u.volume = 1;
    if (voice) u.voice = voice;
    synth.speak(u);
  }
}

export const catAudio = new CatAudio();
