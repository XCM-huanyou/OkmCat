// 创作者: SUYUHUAN
// 创作灵感: 一次孤独时光的理解
// 联系方式: 18928465260@163.com

import { catVoice } from './catVoice';

class CatAudio {
  private ctx: AudioContext | null = null;
  private enabled = true;
  private masterGain: GainNode | null = null;
  private graphReady = false;
  private currentIntensity = 0;
  private speakActive = false;
  private nextSpeakTimer: number | null = null;
  private voicesCache: SpeechSynthesisVoice[] = [];
  private voicesHooked = false;

  // 开关全部猫咪音效(呼噜/语音)
  public setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    if (!enabled) {
      this.setPurrIntensity(0);
      if ('speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    }
  }

  // 搭建呼噜声合成图(噪声+颤音 LFO+呼吸 LFO)
  private ensurePurrGraph(): boolean {
    if (!this.enabled) return false;
    if (!this.ctx) {
      const AC =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AC) return false;
      this.ctx = new AC();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    if (this.graphReady) return true;

    const ctx = this.ctx;
    const sampleRate = ctx.sampleRate;
    const bufLen = Math.floor(sampleRate * 3.0);
    const noiseBuf = ctx.createBuffer(1, bufLen, sampleRate);
    const data = noiseBuf.getChannelData(0);
    for (let i = 0; i < bufLen; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    const noiseSrc = ctx.createBufferSource();
    noiseSrc.buffer = noiseBuf;
    noiseSrc.loop = true;

    const warmFilter = ctx.createBiquadFilter();
    warmFilter.type = 'bandpass';
    warmFilter.frequency.value = 190;
    warmFilter.Q.value = 1.15;
    const warmGain = ctx.createGain();
    warmGain.gain.value = 1.45;

    const breathFilter = ctx.createBiquadFilter();
    breathFilter.type = 'bandpass';
    breathFilter.frequency.value = 520;
    breathFilter.Q.value = 1.4;
    const breathGain = ctx.createGain();
    breathGain.gain.value = 0.34;

    const flutterGain = ctx.createGain();
    flutterGain.gain.value = 0.65;
    const flutterLfo = ctx.createOscillator();
    flutterLfo.type = 'sine';
    flutterLfo.frequency.value = 24.5;
    const flutterDepth = ctx.createGain();
    flutterDepth.gain.value = 0.35;
    flutterLfo.connect(flutterDepth);
    flutterDepth.connect(flutterGain.gain);

    const breathCycleGain = ctx.createGain();
    breathCycleGain.gain.value = 0.76;
    const breathLfo = ctx.createOscillator();
    breathLfo.type = 'sine';
    breathLfo.frequency.value = 0.68;
    const breathDepth = ctx.createGain();
    breathDepth.gain.value = 0.24;
    breathLfo.connect(breathDepth);
    breathDepth.connect(breathCycleGain.gain);

    const polishFilter = ctx.createBiquadFilter();
    polishFilter.type = 'lowpass';
    polishFilter.frequency.value = 1400;

    const master = ctx.createGain();
    master.gain.value = 0;

    noiseSrc.connect(warmFilter);
    warmFilter.connect(warmGain);
    warmGain.connect(flutterGain);

    noiseSrc.connect(breathFilter);
    breathFilter.connect(breathGain);
    breathGain.connect(flutterGain);

    flutterGain.connect(breathCycleGain);
    breathCycleGain.connect(polishFilter);
    polishFilter.connect(master);
    master.connect(ctx.destination);

    noiseSrc.start();
    flutterLfo.start();
    breathLfo.start();

    this.masterGain = master;
    this.graphReady = true;
    return true;
  }

  // 设置呼噜声强度(摸头时驱动,独占静音时强制为0)
  public setPurrIntensity(intensity: number): void {
    const target = this.enabled && !this.exclusiveMute ? Math.max(0, Math.min(1, intensity)) : 0;

    const active = target > 0.05;
    if (active !== this.speakActive) {
      this.speakActive = active;
      if (active) {
        this.speakLove();
        this.scheduleNextSpeak();
      } else if (this.nextSpeakTimer !== null) {
        window.clearTimeout(this.nextSpeakTimer);
        this.nextSpeakTimer = null;
      }
    }

    if (target <= 0.01 && !this.graphReady) return;
    if (Math.abs(target - this.currentIntensity) < 0.005) return;
    this.currentIntensity = target;

    if (target > 0.01 && !this.ensurePurrGraph()) return;
    if (!this.ctx || !this.masterGain) return;

    if (target > 0.01 && this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }

    const now = this.ctx.currentTime;
    const targetGain = target * 0.22;
    const timeConst = target > 0.01 ? 0.14 : 0.22;
    this.masterGain.gain.setTargetAtTime(targetGain, now, timeConst);
  }

  // 呼噜持续期间每隔3-5秒重复说一次台词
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

  // 监听系统语音列表加载完成事件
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

  // 挑选一个中文童声/女声用于台词播报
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

  // 判断语音是否为童声
  private isChildVoice(v: SpeechSynthesisVoice | null): boolean {
    return !!v && /xiaoyou|yunxia|child|kid|junior|少儿|儿童|童/i.test(v.name);
  }

  private petPhrase = '我在';
  private loveMuted = false;
  private loveMuteUntil = 0;
  private exclusiveMute = false;

  // 演出独占静音:演奏模式开启时屏蔽一切非钢琴声音
  public setExclusiveMute(on: boolean): void {
    if (this.exclusiveMute === on) return;
    this.exclusiveMute = on;
    if (on) {
      if ('speechSynthesis' in window) window.speechSynthesis.cancel();
      catVoice.stop();
      this.setPurrIntensity(0);
    }
  }

  // 设置摸头时说的自定义台词
  public setPetPhrase(phrase: string): void {
    const p = phrase.trim();
    this.petPhrase = p || '我在';
  }

  // 设置摸头台词静音(零食袋/演奏/夸夸打开时)
  public setLoveMuted(muted: boolean): void {
    this.loveMuted = muted;
  }

  // 临时静音摸头台词指定毫秒数(喂食后)
  public muteLoveFor(ms: number): void {
    this.loveMuteUntil = Math.max(this.loveMuteUntil, performance.now() + ms);
  }

  // 播报摸头台词(专属配音优先,系统 TTS 兜底;受静音状态约束)
  private speakLove(): void {
    if (this.exclusiveMute || this.loveMuted || performance.now() < this.loveMuteUntil) return;
    if (catVoice.speak(this.petPhrase)) return;
    if (!('speechSynthesis' in window)) return;
    this.hookVoices();
    const synth = window.speechSynthesis;
    synth.cancel();
    const u = new SpeechSynthesisUtterance(this.petPhrase);
    u.lang = 'zh-CN';
    const voice = this.pickVoice();
    u.pitch = this.isChildVoice(voice) ? 1.05 : 1.5;
    u.rate = this.petPhrase.length <= 3 ? 0.65 : 0.85;
    u.volume = 1;
    if (voice) u.voice = voice;
    synth.speak(u);
  }

  // 播报任意文本(专属配音优先,系统 TTS 兜底;受独占静音约束)
  public speakText(text: string, rate = 0.9): void {
    if (this.exclusiveMute || !this.enabled) return;
    catVoice.stop();
    if (catVoice.speak(text)) return;
    if (!('speechSynthesis' in window)) return;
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
