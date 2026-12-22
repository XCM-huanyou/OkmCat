// 创作者: SUYUHUAN
// 创作灵感: 一次孤独时光的理解
// 联系方式: 18928465260@163.com

import { pianoAudio } from './pianoAudio';
import { PRACTICE_SONGS, songToNotes } from './practiceSongs';

type PlayedNote = {
  midi: number;
  keyLabel: string;
  t: number;
};

type RecordedNote = {
  midi: number;
  at: number;
  dur: number;
};

type PerformanceLabels = {
  title: string;
  save: string;
  record: string;
  play: string;
  stop: string;
  hide: string;
  show: string;
};

const DEFAULT_LABELS: PerformanceLabels = {
  title: '演奏模式',
  save: '保存演奏',
  record: '录制演奏',
  play: '播放演奏',
  stop: '停止',
  hide: '隐藏面板',
  show: '显示面板',
};

const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const DIA_OFFSET = [0, 0, 1, 1, 2, 3, 3, 4, 4, 5, 5, 6];
const SHARP_PC = new Set([1, 3, 6, 8, 10]);

// 把 MIDI 音高转成音名(如 C4、F#5)
function midiToName(midi: number): string {
  return `${NOTE_NAMES[midi % 12]}${Math.floor(midi / 12) - 1}`;
}

// 把 MIDI 音高转成五线谱步进位置(用于绘制音符纵坐标)
function midiToStep(midi: number): number {
  const dia = (Math.floor(midi / 12) - 1) * 7 + DIA_OFFSET[midi % 12];
  return dia - 30;
}

const VK_TO_MIDI: Record<number, number> = {
  0x5a: 48, 0x58: 50, 0x43: 52, 0x56: 53, 0x42: 55, 0x4e: 57, 0x4d: 59,
  0x53: 49, 0x44: 51, 0x47: 54, 0x48: 56, 0x4a: 58,
  0x51: 60, 0x57: 62, 0x45: 64, 0x52: 65, 0x54: 67, 0x59: 69, 0x55: 71, 0x49: 72, 0x4f: 74, 0x50: 76,
  0x32: 61, 0x33: 63, 0x35: 66, 0x36: 68, 0x37: 70, 0x39: 73, 0x30: 75,
};

const VK_LABEL: Record<number, string> = {
  0x5a: 'Z', 0x58: 'X', 0x43: 'C', 0x56: 'V', 0x42: 'B', 0x4e: 'N', 0x4d: 'M',
  0x53: 'S', 0x44: 'D', 0x47: 'G', 0x48: 'H', 0x4a: 'J',
  0x51: 'Q', 0x57: 'W', 0x45: 'E', 0x52: 'R', 0x54: 'T', 0x59: 'Y', 0x55: 'U', 0x49: 'I', 0x4f: 'O', 0x50: 'P',
  0x32: '2', 0x33: '3', 0x35: '5', 0x36: '6', 0x37: '7', 0x39: '9', 0x30: '0',
};

const MIDI_TO_VK_LABEL = new Map<number, string>();
for (const [vk, midi] of Object.entries(VK_TO_MIDI)) {
  MIDI_TO_VK_LABEL.set(midi, VK_LABEL[Number(vk)]);
}

const PIANO_WHITES: number[] = [];
for (let m = 48; m <= 76; m++) {
  if (!SHARP_PC.has(m % 12)) PIANO_WHITES.push(m);
}

const SCROLL_SPEED = 96;
const NOTE_TTL = 7.2;
const MAX_REC_NOTES = 300;

// 官网个人中心（WordPress 插件 okmcat-music 对接用）
export const MUSIC_SITE_URL = 'http://47.106.10.3';
export const MUSIC_PAGE_PATH = '/user/?action=music';

const PAYLOAD_VERSION = 1;
const TICK_MS = 10;
const MAX_TICK = 65535;

/**
 * 把录制的音符打包成紧凑二进制并做 base64url 编码，用于放在
 * 官网 URL 的 okmcat 参数里（经过登录跳转也不会丢）。
 * 格式: u8 版本, u8 保留, u16 音符数, 然后每音符 u8 midi + u16 at(10ms) + u16 dur(10ms)，小端。
 */
export function encodePerformancePayload(notes: RecordedNote[]): string {
  const buf = new Uint8Array(4 + notes.length * 6);
  const view = new DataView(buf.buffer);
  view.setUint8(0, PAYLOAD_VERSION);
  view.setUint8(1, 0);
  view.setUint16(2, notes.length, true);
  let off = 4;
  for (const n of notes) {
    const at = Math.max(0, Math.min(MAX_TICK, Math.round(n.at * 1000 / TICK_MS)));
    const dur = Math.max(1, Math.min(MAX_TICK, Math.round(n.dur * 1000 / TICK_MS)));
    view.setUint8(off, Math.max(0, Math.min(127, Math.round(n.midi))));
    view.setUint16(off + 1, at, true);
    view.setUint16(off + 3, dur, true);
    off += 6;
  }
  let bin = '';
  for (const b of buf) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

// 生成带演奏数据的官网保存链接
export function buildMusicSaveUrl(notes: RecordedNote[]): string {
  return `${MUSIC_SITE_URL}${MUSIC_PAGE_PATH}&okmcat=${encodePerformancePayload(notes)}`;
}

const CTRL_STYLE_ID = 'perf-ctrl-style';
const CTRL_CSS = `
.perf-ctrl-btn{width:28px;height:28px;border-radius:50%;border:1px solid color-mix(in srgb, var(--menu-accent, #3d8bff) 45%, transparent);background:linear-gradient(160deg,color-mix(in srgb, var(--menu-tint, #60a5ff) 30%, rgba(20,32,60,.55)),color-mix(in srgb, var(--menu-accent, #3d8bff) 22%, rgba(10,18,38,.62)));box-shadow:inset 0 1px 0 rgba(255,255,255,.25),0 2px 8px rgba(10,20,50,.4);color:#eef4ff;cursor:pointer;display:flex;align-items:center;justify-content:center;padding:0;pointer-events:auto;transition:all .15s ease;backdrop-filter:blur(6px);}
.perf-ctrl-btn svg{width:13px;height:13px;display:block;}
.perf-ctrl-btn:hover:not(:disabled){background:linear-gradient(160deg,color-mix(in srgb, var(--menu-tint, #60a5ff) 45%, rgba(20,32,60,.5)),color-mix(in srgb, var(--menu-accent, #3d8bff) 32%, rgba(10,18,38,.55)));box-shadow:inset 0 1px 0 rgba(255,255,255,.3),0 0 14px color-mix(in srgb, var(--menu-tint, #60a5ff) 50%, transparent);color:#fff;transform:translateY(-1px);}
.perf-ctrl-btn:disabled{opacity:.35;cursor:default;}
.perf-ctrl-btn.rec-on{background:linear-gradient(160deg,rgba(255,122,128,.92),rgba(229,72,77,.86));box-shadow:0 0 16px rgba(229,72,77,.6),inset 0 1px 0 rgba(255,255,255,.42);color:#fff;animation:perfRecPulse 1.1s ease-in-out infinite;}
.perf-ctrl-btn.play-on{background:linear-gradient(160deg,color-mix(in srgb, var(--menu-tint, #60a5ff) 80%, #ffffff),var(--menu-accent, #3d8bff));box-shadow:0 0 16px color-mix(in srgb, var(--menu-accent, #3d8bff) 60%, transparent),inset 0 1px 0 rgba(255,255,255,.42);color:#fff;}
@keyframes perfRecPulse{50%{filter:brightness(1.35);}}
.perf-practice-bar{position:absolute;top:40px;right:10px;display:none;gap:6px;align-items:center;pointer-events:auto;padding:5px 7px;border-radius:10px;background:color-mix(in srgb,var(--menu-accent,#1b62b8) 24%,rgba(12,18,34,.82));border:1px solid color-mix(in srgb,var(--menu-tint,#60a5ff) 34%,transparent);box-shadow:0 8px 24px rgba(0,0,0,.35);backdrop-filter:blur(10px);}
.perf-sel{height:24px;border-radius:7px;border:1px solid color-mix(in srgb,var(--menu-accent,#3d8bff) 42%,transparent);background:color-mix(in srgb,var(--menu-tint,#60a5ff) 16%,rgba(14,20,38,.7));color:#eef4ff;font:600 11px "Segoe UI","PingFang SC","Microsoft YaHei",sans-serif;padding:0 5px;outline:none;cursor:pointer;}
.perf-pbtn{height:24px;padding:0 10px;display:inline-flex;align-items:center;gap:5px;border-radius:999px;border:1px solid color-mix(in srgb,var(--menu-accent,#3d8bff) 45%,transparent);background:color-mix(in srgb,var(--menu-tint,#60a5ff) 20%,rgba(14,20,38,.6));color:#eef4ff;font:700 11px "Segoe UI","PingFang SC","Microsoft YaHei",sans-serif;cursor:pointer;transition:all .15s ease;white-space:nowrap;}
.perf-pbtn:hover{background:color-mix(in srgb,var(--menu-tint,#60a5ff) 36%,rgba(14,20,38,.55));color:#fff;}
.perf-pbtn svg{width:12px;height:12px;display:block;}
.perf-pbtn.on{background:linear-gradient(160deg,color-mix(in srgb,var(--menu-tint,#60a5ff) 80%,#ffffff),var(--menu-accent,#3d8bff));color:#fff;box-shadow:0 0 12px color-mix(in srgb,var(--menu-accent,#3d8bff) 55%,transparent);}
.perf-dd{position:relative;}
.perf-dd-btn{height:24px;min-width:88px;padding:0 8px;display:flex;align-items:center;justify-content:space-between;gap:8px;border-radius:7px;border:1px solid color-mix(in srgb,var(--menu-accent,#3d8bff) 42%,transparent);background:color-mix(in srgb,var(--menu-tint,#60a5ff) 16%,rgba(14,20,38,.7));color:#eef4ff;font:600 11px "Segoe UI","PingFang SC","Microsoft YaHei",sans-serif;cursor:pointer;transition:all .15s ease;white-space:nowrap;}
.perf-dd-btn:hover{border-color:color-mix(in srgb,var(--menu-tint,#60a5ff) 60%,transparent);background:color-mix(in srgb,var(--menu-tint,#60a5ff) 26%,rgba(14,20,38,.62));color:#fff;}
.perf-dd-chev{font-size:9px;opacity:.7;transition:transform .18s ease;}
.perf-dd.open .perf-dd-chev{transform:rotate(180deg);}
.perf-dd-list{position:absolute;top:calc(100% + 5px);right:0;min-width:136px;max-height:214px;overflow-y:auto;padding:4px;border-radius:10px;background:color-mix(in srgb,var(--menu-accent,#1b62b8) 30%,rgba(10,15,30,.94));border:1px solid color-mix(in srgb,var(--menu-tint,#60a5ff) 38%,transparent);box-shadow:0 14px 40px rgba(0,0,0,.5),inset 0 1px 0 rgba(255,255,255,.12);backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px);z-index:12;scrollbar-width:thin;scrollbar-color:color-mix(in srgb,var(--menu-tint,#60a5ff) 45%,transparent) transparent;animation:perfDdIn .14s ease;}
@keyframes perfDdIn{from{opacity:0;transform:translateY(-4px);}to{opacity:1;transform:none;}}
.perf-dd-list::-webkit-scrollbar{width:5px;}
.perf-dd-list::-webkit-scrollbar-track{background:transparent;}
.perf-dd-list::-webkit-scrollbar-thumb{background:color-mix(in srgb,var(--menu-tint,#60a5ff) 45%,transparent);border-radius:99px;}
.perf-dd-item{display:block;width:100%;text-align:left;padding:5px 10px;border:none;border-radius:7px;background:transparent;color:#dfe9fa;font:600 11.5px "Segoe UI","PingFang SC","Microsoft YaHei",sans-serif;cursor:pointer;white-space:nowrap;transition:background .12s ease;}
.perf-dd-item:hover{background:color-mix(in srgb,var(--menu-tint,#60a5ff) 26%,transparent);color:#fff;}
.perf-dd-item.sel{background:linear-gradient(135deg,color-mix(in srgb,var(--menu-tint,#60a5ff) 75%,#ffffff),var(--menu-accent,#3d8bff));color:#fff;box-shadow:0 2px 8px color-mix(in srgb,var(--menu-accent,#3d8bff) 40%,transparent);}
`;

const SVG_SAVE =
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M18.5 20h-13A1.5 1.5 0 0 1 4 18.5v-13A1.5 1.5 0 0 1 5.5 4H16l4 4v10.5a1.5 1.5 0 0 1-1.5 1.5z"/><path d="M16.5 20v-6.5h-9V20"/><path d="M8 4v4.5h7"/></svg>';
const SVG_REC =
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="7.2"/><circle cx="12" cy="12" r="3.4" fill="currentColor" stroke="none"/></svg>';
const SVG_PLAY =
  '<svg viewBox="0 0 24 24" fill="none"><path d="M8.5 6.2v11.6c0 .9 1 1.5 1.8 1L20 13c.8-.5.8-1.6 0-2.1l-9.7-5.7c-.8-.5-1.8 0-1.8 1z" fill="currentColor"/></svg>';
const SVG_STOP = '<svg viewBox="0 0 24 24"><rect x="6.8" y="6.8" width="10.4" height="10.4" rx="2.4" fill="currentColor"/></svg>';
const SVG_CLOSE =
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M7 7l10 10M17 7 7 17"/></svg>';
const SVG_PRACTICE =
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M6.5 20h11"/><path d="M8.6 20 10 4h4l1.4 16"/><path d="M12 16.5 16.6 6.2"/><circle cx="16.9" cy="5.6" r="1.5" fill="currentColor" stroke="none"/></svg>';
const SVG_PLAY_MINI =
  '<svg viewBox="0 0 24 24" fill="none"><path d="M8.5 6.2v11.6c0 .9 1 1.5 1.8 1L20 13c.8-.5.8-1.6 0-2.1l-9.7-5.7c-.8-.5-1.8 0-1.8 1z" fill="currentColor"/></svg>';
const SVG_TARGET =
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="4.4"/><circle cx="12" cy="12" r="1.4" fill="currentColor" stroke="none"/></svg>';
const SVG_PIANO =
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></svg>';

export class PerformanceMode {
  public isPrivacy: () => boolean = () => false;
  public onControlsBoundsChanged: ((rect: [number, number, number, number] | null) => void) | null = null;
  public onPanelBottomChanged: ((px: number) => void) | null = null;
  public onActiveChanged: ((on: boolean) => void) | null = null;
  public onSaveRequest: ((url: string) => void) | null = null;
  public onPlaybackStart: (() => void) | null = null;

  private active = false;
  private overlay: HTMLDivElement | null = null;
  private canvas: HTMLCanvasElement | null = null;
  private ctrlsEl: HTMLDivElement | null = null;
  private btnSave: HTMLButtonElement | null = null;
  private btnRec: HTMLButtonElement | null = null;
  private btnPlay: HTMLButtonElement | null = null;
  private btnHide: HTMLButtonElement | null = null;
  private btnRestore: HTMLButtonElement | null = null;
  private panelHidden = false;
  private labels: PerformanceLabels = { ...DEFAULT_LABELS };
  private rafId: number | null = null;
  private lastDrawAt = 0;
  private panelScale = 1;
  private notes: PlayedNote[] = [];
  private flashUntil = new Map<number, number>();
  private heldMidi = new Map<number, number>();
  private lastNoteName = '';
  private lastNoteAt = 0;

  private tintRgb = '97, 165, 255';
  private deepRgb = '61, 139, 255';
  private bgTopRgb = '16, 24, 46';
  private bgBottomRgb = '7, 11, 22';
  // 过年红款式(金红龙纹):保存项圈主题以便切回
  private savedTintRgb = '97, 165, 255';
  private savedDeepRgb = '61, 139, 255';
  private savedBgTopRgb = '16, 24, 46';
  private savedBgBottomRgb = '7, 11, 22';
  private festive = false;
  private recording = false;
  private recStart = 0;
  private recNotes: RecordedNote[] = [];
  private recActive = new Map<number, number>();
  private autoNotes: RecordedNote[] = [];
  private autoActive = new Map<number, number>();
  private autoStart = 0;

  private btnPractice: HTMLButtonElement | null = null;
  private practiceBar: HTMLDivElement | null = null;
  private ddSong: { el: HTMLDivElement; getValue: () => string } | null = null;
  private ddSpeed: { el: HTMLDivElement; getValue: () => string } | null = null;
  private ddClosers: Array<() => void> = [];
  private btnAutoPlay: HTMLButtonElement | null = null;
  private btnFollow: HTMLButtonElement | null = null;
  private followMode = false;

  private playing = false;
  private playStart = 0;
  private playIdx = 0;
  private playTotal = 0;
  private playSource: RecordedNote[] = [];
  private playRinging: Array<{ midi: number; offAt: number }> = [];

  // 查询演奏模式是否开启
  public isActive(): boolean {
    return this.active;
  }

  // 设置面板主题色(项圈色,RGB 三元组字符串)
  public setTheme(tintRgb: string, deepRgb: string): void {
    this.savedTintRgb = tintRgb;
    this.savedDeepRgb = deepRgb;
    if (!this.festive) {
      this.tintRgb = tintRgb;
      this.deepRgb = deepRgb;
    }
  }

  // 设置面板背景体色(猫种身体色,混入深色基底)
  public setBodyTheme(bodyRgb: string): void {
    const parts = bodyRgb.split(',').map((v) => parseInt(v.trim(), 10));
    if (parts.length !== 3 || parts.some((v) => Number.isNaN(v))) return;
    const [br, bg, bb] = parts;
    const mix = (r: number, g: number, b: number, t: number): string =>
      `${Math.round(r + (br - r) * t)}, ${Math.round(g + (bg - g) * t)}, ${Math.round(b + (bb - b) * t)}`;
    this.savedBgTopRgb = mix(16, 24, 46, 0.32);
    this.savedBgBottomRgb = mix(7, 11, 22, 0.2);
    if (!this.festive) {
      this.bgTopRgb = this.savedBgTopRgb;
      this.bgBottomRgb = this.savedBgBottomRgb;
    }
  }

  // 过年红款式(配 OK贺年):金红龙纹面板
  public setFestive(on: boolean): void {
    if (this.festive === on) return;
    this.festive = on;
    if (on) {
      this.tintRgb = '232, 184, 75';
      this.deepRgb = '191, 45, 31';
      this.bgTopRgb = '122, 24, 17';
      this.bgBottomRgb = '54, 9, 7';
    } else {
      this.tintRgb = this.savedTintRgb;
      this.deepRgb = this.savedDeepRgb;
      this.bgTopRgb = this.savedBgTopRgb;
      this.bgBottomRgb = this.savedBgBottomRgb;
    }
  }

  // 返回面板底部占位高度(供其他面板避让)
  public getPanelBottom(): number {
    return this.active && !this.panelHidden ? Math.round(10 + 198 * this.panelScale + 4) : 10;
  }

  // 更新面板文案标签
  public setLabels(labels: Partial<PerformanceLabels>): void {
    this.labels = { ...this.labels, ...labels };
    this.syncControls();
  }

  // 进入/退出演奏模式:管理音频、覆盖层与循环
  public setActive(on: boolean): void {
    if (on === this.active) return;
    this.active = on;
    pianoAudio.setEnabled(on);
    this.onActiveChanged?.(on);
    if (on) {
      this.ensureOverlay();
      if (this.overlay) this.overlay.style.display = 'block';
      this.setPanelHidden(false);
      this.syncControls();
      this.startLoop();
      this.reportControlsBounds();
    } else {
      this.stopPlayback();
      this.stopRecording();
      this.autoNotes = [];
      this.autoActive.clear();
      for (const midi of Array.from(this.heldMidi.values())) pianoAudio.noteOff(midi);
      this.heldMidi.clear();
      this.notes = [];
      this.flashUntil.clear();
      this.stopLoop();
      if (this.overlay) this.overlay.style.display = 'none';
      this.reportControlsBounds();
      this.reportPanelBottom();
    }
  }

  // 把展开的演奏面板缩小为恢复按钮(夸夸面板打开时联动)
  public minimizePanel(): void {
    if (this.active && !this.panelHidden) this.setPanelHidden(true);
  }

  // 设置面板隐藏/显示状态
  private setPanelHidden(hidden: boolean): void {
    this.panelHidden = hidden;
    if (this.canvas) this.canvas.style.display = hidden ? 'none' : 'block';
    if (this.ctrlsEl) this.ctrlsEl.style.display = hidden ? 'none' : 'flex';
    if (this.practiceBar) this.practiceBar.style.display = 'none';
    if (this.btnRestore) this.btnRestore.style.display = hidden ? 'flex' : 'none';
    this.reportControlsBounds();
    this.reportPanelBottom();
  }

  // 上报面板底部占位给主程序
  private reportPanelBottom(): void {
    if (!this.onPanelBottomChanged) return;
    const visible = this.active && !this.panelHidden;
    this.onPanelBottomChanged(visible ? Math.round(10 + 198 * this.panelScale + 4) : 0);
  }

  // 上报控制条+练习条的可点击区域(含展开的下拉列表)
  private reportControlsBounds(): void {
    if (!this.onControlsBoundsChanged) return;
    const target = this.panelHidden ? this.btnRestore : this.ctrlsEl;
    if (!this.active || !target) {
      this.onControlsBoundsChanged(null);
      return;
    }
    requestAnimationFrame(() => {
      if (!this.onControlsBoundsChanged) return;
      const el = this.panelHidden ? this.btnRestore : this.ctrlsEl;
      if (!this.active || !el) {
        this.onControlsBoundsChanged(null);
        return;
      }
      const r = el.getBoundingClientRect();
      let left = r.left;
      let top = r.top;
      let right = r.right;
      let bottom = r.bottom;
      if (!this.panelHidden && this.practiceBar && this.practiceBar.style.display !== 'none') {
        const pr = this.practiceBar.getBoundingClientRect();
        left = Math.min(left, pr.left);
        top = Math.min(top, pr.top);
        right = Math.max(right, pr.right);
        bottom = Math.max(bottom, pr.bottom);
        this.practiceBar.querySelectorAll<HTMLElement>('.perf-dd-list').forEach((dl) => {
          if (dl.style.display === 'none') return;
          const dr = dl.getBoundingClientRect();
          left = Math.min(left, dr.left);
          top = Math.min(top, dr.top);
          right = Math.max(right, dr.right);
          bottom = Math.max(bottom, dr.bottom);
        });
      }
      const w = Math.max(1, window.innerWidth);
      const h = Math.max(1, window.innerHeight);
      this.onControlsBoundsChanged([left / w, top / h, right / w, bottom / h]);
    });
  }

  // 处理按键按下:发声音、亮键、录制/自动记录,跟弹模式判定推进
  public handleKeyDown(vk: number, repeat: boolean): boolean {
    if (!this.active || this.isPrivacy()) return false;
    const midi = VK_TO_MIDI[vk];
    if (midi === undefined) return false;
    if (repeat) return true;
    this.heldMidi.set(vk, midi);
    this.flashUntil.set(midi, performance.now() / 1000 + 0.22);
    pianoAudio.noteOn(midi, 0.78 + Math.random() * 0.17);
    this.pushVisualNote(midi, VK_LABEL[vk] ?? '?');
    if (this.followMode && this.playing) {
      const expect = this.playSource[this.playIdx];
      if (expect && expect.midi === midi) {
        this.playRinging.push({ midi, offAt: expect.at + expect.dur });
        this.playIdx += 1;
        if (this.playIdx >= this.playSource.length) {
          this.followMode = false;
        }
      }
    }
    if (this.recording) {
      this.recActive.set(midi, performance.now() / 1000 - this.recStart);
      if (this.recNotes.length + this.recActive.size >= MAX_REC_NOTES) {
        this.stopRecording();
      }
    } else {
      const now = performance.now() / 1000;
      if (this.autoNotes.length === 0 && this.autoActive.size === 0) {
        this.autoStart = now;
      }
      if (this.autoNotes.length + this.autoActive.size >= MAX_REC_NOTES) {
        this.autoNotes = [];
        this.autoActive.clear();
        this.autoStart = now;
      }
      this.autoActive.set(midi, now - this.autoStart);
    }
    return true;
  }

  // 处理按键抬起:结束录音音符时长并关闭声音
  public handleKeyUp(vk: number): void {
    const midi = this.heldMidi.get(vk);
    if (midi === undefined) return;
    this.heldMidi.delete(vk);
    if (this.recording && this.recActive.has(midi)) {
      const at = this.recActive.get(midi)!;
      const dur = Math.max(0.07, performance.now() / 1000 - this.recStart - at);
      this.recNotes.push({ midi, at, dur });
      this.recActive.delete(midi);
    } else if (!this.recording && this.autoActive.has(midi)) {
      const at = this.autoActive.get(midi)!;
      const dur = Math.max(0.07, performance.now() / 1000 - this.autoStart - at);
      this.autoNotes.push({ midi, at, dur });
      this.autoActive.delete(midi);
      this.syncControls();
    }
    if (![...this.heldMidi.values()].includes(midi)) {
      pianoAudio.noteOff(midi);
    }
  }

  // 把弹下的音符推入可视化队列(乐谱滚动显示)
  private pushVisualNote(midi: number, keyLabel: string): void {
    this.notes.push({ midi, keyLabel, t: performance.now() / 1000 });
    if (this.notes.length > 64) this.notes.splice(0, this.notes.length - 64);
    this.lastNoteName = midiToName(midi);
    this.lastNoteAt = performance.now() / 1000;
  }

  // 获取当前可回放的音符源(手工录制或自动记录)
  private sourceNotes(): RecordedNote[] {
    if (this.recNotes.length > 0) return this.recNotes;
    if (this.autoNotes.length === 0) return this.autoNotes;
    const sorted = [...this.autoNotes].sort((a, b) => a.at - b.at);
    const lead = Math.max(0, sorted[0].at - 0.3);
    return sorted.map((n) => ({ midi: n.midi, at: n.at - lead, dur: n.dur }));
  }

  // 请求保存当前演奏(回调给主程序打开保存链接)
  private requestSave(): void {
    if (this.recording) this.stopRecording();
    const notes = this.sourceNotes();
    if (notes.length === 0) return;
    this.onSaveRequest?.(buildMusicSaveUrl(notes));
  }

  private toggleRecord(): void {    if (this.recording) {
      this.stopRecording();
    } else {
      this.startRecording();
    }
  }

  // 开始录制演奏
  private startRecording(): void {
    this.stopPlayback();
    this.recNotes = [];
    this.recActive.clear();
    this.recStart = performance.now() / 1000;
    this.recording = true;
    this.notes = [];
    this.syncControls();
  }

  // 停止录制演奏
  private stopRecording(): void {
    if (!this.recording) return;
    const now = performance.now() / 1000;
    for (const [midi, at] of this.recActive) {
      this.recNotes.push({ midi, at, dur: Math.max(0.07, now - this.recStart - at) });
    }
    this.recActive.clear();
    this.recNotes.sort((a, b) => a.at - b.at);
    this.recording = false;
    this.syncControls();
  }

  // 创建自定义下拉组件(毛玻璃样式,主题色高亮)
  private makeDropdown(
    items: Array<{ v: string; label: string }>,
    initial: string,
    minWidth: number,
  ): { el: HTMLDivElement; getValue: () => string } {
    const root = document.createElement('div');
    root.className = 'perf-dd';
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'perf-dd-btn';
    btn.style.minWidth = `${minWidth}px`;
    const label = document.createElement('span');
    const chev = document.createElement('span');
    chev.className = 'perf-dd-chev';
    chev.textContent = '▾';
    btn.appendChild(label);
    btn.appendChild(chev);
    const list = document.createElement('div');
    list.className = 'perf-dd-list';
    list.style.display = 'none';
    let value = initial;
    const renderLabel = (): void => {
      label.textContent = items.find((i) => i.v === value)?.label ?? value;
    };
    renderLabel();
    const close = (): void => {
      if (list.style.display === 'none') return;
      list.style.display = 'none';
      root.classList.remove('open');
      this.reportControlsBounds();
    };
    this.ddClosers.push(close);
    for (const it of items) {
      const item = document.createElement('button');
      item.type = 'button';
      item.className = 'perf-dd-item';
      if (it.v === value) item.classList.add('sel');
      item.textContent = it.label;
      item.addEventListener('click', (e) => {
        e.stopPropagation();
        value = it.v;
        renderLabel();
        list.querySelectorAll('.perf-dd-item').forEach((n) => n.classList.remove('sel'));
        item.classList.add('sel');
        close();
      });
      list.appendChild(item);
    }
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const isOpen = list.style.display !== 'none';
      this.ddClosers.forEach((c) => c());
      if (!isOpen) {
        list.style.display = 'block';
        root.classList.add('open');
        this.reportControlsBounds();
      }
    });
    document.addEventListener('click', close);
    root.appendChild(btn);
    root.appendChild(list);
    return { el: root, getValue: () => value };
  }

  // 开始练习:按曲目与速度生成音符序列,示范或跟弹
  private startPractice(follow: boolean): void {
    const idx = Math.max(0, Math.min(PRACTICE_SONGS.length - 1, parseInt(this.ddSong?.getValue() ?? '0', 10) || 0));
    const speed = parseFloat(this.ddSpeed?.getValue() ?? '1') || 1;
    const notes = songToNotes(PRACTICE_SONGS[idx], speed);
    if (notes.length === 0) return;
    if (this.playing && this.followMode === follow && this.btnAutoPlay) {
      this.stopPlayback();
      return;
    }
    if (this.recording) this.stopRecording();
    this.stopPlayback();
    this.followMode = follow;
    this.playing = true;
    this.playStart = performance.now() / 1000;
    this.playIdx = 0;
    this.playRinging = [];
    this.playTotal = notes.reduce((acc, n) => Math.max(acc, n.at + n.dur), 0);
    this.playSource = notes;
    this.notes = [];
    this.ddClosers.forEach((c) => c());
    if (this.practiceBar) {
      this.practiceBar.style.display = 'none';
      this.reportControlsBounds();
    }
    this.syncControls();
    this.onPlaybackStart?.();
  }

  // 播放/停止已录制的演奏
  private togglePlay(): void {
    if (this.playing) {
      this.stopPlayback();
    } else if (this.sourceNotes().length > 0) {
      this.startPlayback();
    }
  }

  // 开始回放音符序列
  private startPlayback(): void {
    if (this.recording) this.stopRecording();
    const notes = this.sourceNotes();
    if (notes.length === 0) return;
    this.playing = true;
    this.playStart = performance.now() / 1000;
    this.playIdx = 0;
    this.playRinging = [];
    this.playTotal = notes.reduce((acc, n) => Math.max(acc, n.at + n.dur), 0);
    this.playSource = notes;
    this.notes = [];
    this.syncControls();
    this.onPlaybackStart?.();
  }

  // 停止回放并复位跟弹状态
  private stopPlayback(): void {
    if (!this.playing) return;
    this.playing = false;
    this.followMode = false;
    for (const r of this.playRinging) pianoAudio.noteOff(r.midi);
    this.playRinging = [];
    this.syncControls();
  }

  // 回放泵:按时间推进音符发声,跟弹模式下冻结等待正确按键
  private pumpPlayback(now: number): void {
    if (!this.playing) return;
    let elapsed = now - this.playStart;
    if (this.followMode) {
      const next = this.playSource[this.playIdx];
      if (next && next.at <= elapsed) {
        this.playStart = now - next.at;
        elapsed = next.at;
        this.flashUntil.set(next.midi, now + 0.12);
        this.lastNoteName = `等你弹 ${midiToName(next.midi)}`;
        this.lastNoteAt = now;
      }
    }
    while (this.playIdx < this.playSource.length && this.playSource[this.playIdx].at <= elapsed) {
      if (this.followMode) break;
      const n = this.playSource[this.playIdx];
      this.playIdx += 1;
      pianoAudio.noteOn(n.midi, 0.85);
      this.flashUntil.set(n.midi, now + 0.22);
      this.pushVisualNote(n.midi, MIDI_TO_VK_LABEL.get(n.midi) ?? '?');
      this.playRinging.push({ midi: n.midi, offAt: n.at + n.dur });
    }
    for (let i = this.playRinging.length - 1; i >= 0; i--) {
      if (this.playRinging[i].offAt <= elapsed) {
        pianoAudio.noteOff(this.playRinging[i].midi);
        this.playRinging.splice(i, 1);
      }
    }
    if (this.playIdx >= this.playSource.length && this.playRinging.length === 0) {
      this.stopPlayback();
    }
  }

  // 同步控制按钮的可用状态与高亮态
  private syncControls(): void {
    const hasNotes = this.recNotes.length > 0 || this.autoNotes.length > 0;
    if (this.btnAutoPlay) {
      this.btnAutoPlay.classList.toggle('on', this.playing && !this.followMode);
    }
    if (this.btnFollow) {
      this.btnFollow.classList.toggle('on', this.playing && this.followMode);
    }
    if (this.btnSave) {
      this.btnSave.title = this.labels.save;
      this.btnSave.disabled = !hasNotes;
    }
    if (this.btnRec) {
      this.btnRec.innerHTML = this.recording ? SVG_STOP : SVG_REC;
      this.btnRec.classList.toggle('rec-on', this.recording);
      this.btnRec.title = this.recording ? this.labels.stop : this.labels.record;
    }
    if (this.btnPlay) {
      this.btnPlay.innerHTML = this.playing ? SVG_STOP : SVG_PLAY;
      this.btnPlay.classList.toggle('play-on', this.playing);
      this.btnPlay.title = this.playing ? this.labels.stop : this.labels.play;
      this.btnPlay.disabled = !this.playing && !hasNotes;
    }
    if (this.btnHide) {
      this.btnHide.title = this.labels.hide;
    }
    if (this.btnRestore) {
      this.btnRestore.title = this.labels.show;
    }
  }

  // 创建演奏面板覆盖层(画布、控制条、练习条)
  private ensureOverlay(): void {
    if (this.overlay) return;
    if (!document.getElementById(CTRL_STYLE_ID)) {
      const style = document.createElement('style');
      style.id = CTRL_STYLE_ID;
      style.textContent = CTRL_CSS;
      document.head.appendChild(style);
    }
    const wrap = document.createElement('div');
    wrap.id = 'performance-overlay';
    wrap.style.cssText =
      'position:fixed;top:10px;left:50%;transform:translateX(-50%);z-index:9990;pointer-events:none;';

    const c = document.createElement('canvas');
    c.id = 'performance-notation';
    c.style.display = 'block';
    wrap.appendChild(c);

    const ctrls = document.createElement('div');
    ctrls.style.cssText = 'position:absolute;top:7px;right:10px;display:flex;gap:6px;pointer-events:none;';
    this.ctrlsEl = ctrls;

    this.btnSave = document.createElement('button');
    this.btnSave.type = 'button';
    this.btnSave.className = 'perf-ctrl-btn';
    this.btnSave.innerHTML = SVG_SAVE;
    this.btnSave.addEventListener('click', () => this.requestSave());

    this.btnRec = document.createElement('button');
    this.btnRec.type = 'button';
    this.btnRec.className = 'perf-ctrl-btn';
    this.btnRec.innerHTML = SVG_REC;
    this.btnRec.addEventListener('click', () => this.toggleRecord());

    this.btnPlay = document.createElement('button');
    this.btnPlay.type = 'button';
    this.btnPlay.className = 'perf-ctrl-btn';
    this.btnPlay.innerHTML = SVG_PLAY;
    this.btnPlay.addEventListener('click', () => this.togglePlay());

    this.btnHide = document.createElement('button');
    this.btnHide.type = 'button';
    this.btnHide.className = 'perf-ctrl-btn';
    this.btnHide.innerHTML = SVG_CLOSE;
    this.btnHide.addEventListener('click', () => this.setPanelHidden(true));

    this.btnPractice = document.createElement('button');
    this.btnPractice.type = 'button';
    this.btnPractice.className = 'perf-ctrl-btn';
    this.btnPractice.innerHTML = SVG_PRACTICE;
    this.btnPractice.title = '练习模式（内置名曲）';
    this.btnPractice.addEventListener('click', () => {
      if (this.practiceBar) {
        this.practiceBar.style.display = this.practiceBar.style.display === 'flex' ? 'none' : 'flex';
        this.reportControlsBounds();
      }
    });

    ctrls.appendChild(this.btnPractice);
    ctrls.appendChild(this.btnSave);
    ctrls.appendChild(this.btnRec);
    ctrls.appendChild(this.btnPlay);
    ctrls.appendChild(this.btnHide);
    wrap.appendChild(ctrls);

    const bar = document.createElement('div');
    bar.className = 'perf-practice-bar';
    this.practiceBar = bar;

    this.ddSong = this.makeDropdown(
      PRACTICE_SONGS.map((song, i) => ({ v: String(i), label: song.name })),
      '0',
      108,
    );
    this.ddSpeed = this.makeDropdown(
      ['0.5', '0.75', '1', '1.25'].map((sp) => ({ v: sp, label: `${sp}x` })),
      '1',
      64,
    );

    const btnAuto = document.createElement('button');
    btnAuto.type = 'button';
    btnAuto.className = 'perf-pbtn';
    btnAuto.innerHTML = `${SVG_PLAY_MINI}<span>示范</span>`;
    btnAuto.title = '自动播放示范,琴键同步高亮';
    btnAuto.addEventListener('click', () => this.startPractice(false));
    this.btnAutoPlay = btnAuto;

    const btnFollow = document.createElement('button');
    btnFollow.type = 'button';
    btnFollow.className = 'perf-pbtn';
    btnFollow.innerHTML = `${SVG_TARGET}<span>跟弹</span>`;
    btnFollow.title = '跟弹练习:按对亮起的键才会继续';
    btnFollow.addEventListener('click', () => this.startPractice(true));
    this.btnFollow = btnFollow;

    bar.appendChild(this.ddSong.el);
    bar.appendChild(this.ddSpeed.el);
    bar.appendChild(btnAuto);
    bar.appendChild(btnFollow);
    wrap.appendChild(bar);

    this.btnRestore = document.createElement('button');
    this.btnRestore.type = 'button';
    this.btnRestore.className = 'perf-ctrl-btn';
    this.btnRestore.innerHTML = SVG_PIANO;
    this.btnRestore.style.cssText =
      'position:absolute;top:7px;right:10px;display:none;pointer-events:auto;opacity:.88;';
    this.btnRestore.addEventListener('click', () => this.setPanelHidden(false));
    wrap.appendChild(this.btnRestore);

    document.body.appendChild(wrap);
    this.overlay = wrap;
    this.canvas = c;
    window.addEventListener('resize', () => {
      this.fitCanvas();
      this.reportControlsBounds();
    });
    this.fitCanvas();
    this.syncControls();
  }

  // 按窗口尺寸自适应画布大小与缩放
  private fitCanvas(): void {
    if (!this.canvas || !this.overlay) return;
    const layoutW = Math.round(Math.min(Math.max(window.innerWidth * 0.94, 300), 620));
    const layoutH = 198;
    const dpr = Math.max(1, window.devicePixelRatio || 1);
    this.canvas.style.width = `${layoutW}px`;
    this.canvas.style.height = `${layoutH}px`;
    this.canvas.width = Math.round(layoutW * dpr);
    this.canvas.height = Math.round(layoutH * dpr);
    this.panelScale = Math.min(
      1,
      (window.innerWidth * 0.96) / layoutW,
      (window.innerHeight * 0.92) / layoutH,
    );
    this.overlay.style.transform = `translateX(-50%) scale(${this.panelScale})`;
    this.overlay.style.transformOrigin = 'top center';
    this.reportPanelBottom();
  }

  // 启动渲染循环(含回放泵)
  private startLoop(): void {
    if (this.rafId !== null) return;
    const tick = () => {
      this.rafId = requestAnimationFrame(tick);
      const now = performance.now() / 1000;
      this.pumpPlayback(now);
      if (!this.panelHidden && now - this.lastDrawAt >= 0.033) {
        this.lastDrawAt = now;
        this.draw();
      }
    };
    this.rafId = requestAnimationFrame(tick);
  }

  // 停止渲染循环
  private stopLoop(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  // 绘制整个演奏面板(背景、图标、乐谱、音符、迷你键盘)
  private draw(): void {
    const c = this.canvas;
    if (!c) return;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    const dpr = Math.max(1, window.devicePixelRatio || 1);
    const W = c.width / dpr;
    const H = c.height / dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    const now = performance.now() / 1000;

    ctx.save();
    ctx.beginPath();
    const r = 16;
    ctx.roundRect(0.5, 0.5, W - 1, H - 1, r);
    const bgGrad = ctx.createLinearGradient(0, 0, 0, H);
    bgGrad.addColorStop(0, `rgba(${this.bgTopRgb}, 0.94)`);
    bgGrad.addColorStop(1, `rgba(${this.bgBottomRgb}, 0.96)`);
    ctx.fillStyle = bgGrad;
    ctx.fill();
    ctx.strokeStyle = `rgba(${this.tintRgb}, 0.4)`;
    ctx.lineWidth = 1;
    ctx.shadowColor = `rgba(${this.deepRgb}, 0.35)`;
    ctx.shadowBlur = 18;
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.clip();

    // 过年红款:祥云金纹底纹(裁剪区内)
    if (this.festive) {
      ctx.save();
      ctx.strokeStyle = `rgba(${this.tintRgb}, 0.14)`;
      ctx.lineWidth = 1.6;
      for (let cx = 26; cx < W - 10; cx += 46) {
        const cy = 34 + (cx % 92 === 26 ? 0 : 10);
        ctx.beginPath();
        ctx.arc(cx, cy, 8, Math.PI * 0.5, Math.PI * 1.85);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(cx + 11, cy + 3, 5.5, Math.PI * 0.6, Math.PI * 1.9);
        ctx.stroke();
      }
      ctx.restore();
    }

    const accentGrad = ctx.createLinearGradient(0, 0, W, 0);
    accentGrad.addColorStop(0, `rgba(${this.deepRgb}, 0)`);
    accentGrad.addColorStop(0.5, `rgba(${this.tintRgb}, 0.85)`);
    accentGrad.addColorStop(1, `rgba(${this.deepRgb}, 0)`);
    ctx.fillStyle = accentGrad;
    ctx.fillRect(0, 0, W, 1.5);

    const iconX = 14;
    const iconY = 17;
    const iconS = 15;
    ctx.save();
    const iconGrad = ctx.createLinearGradient(iconX, iconY - iconS / 2, iconX, iconY + iconS / 2);
    iconGrad.addColorStop(0, `rgba(${this.tintRgb}, 0.95)`);
    iconGrad.addColorStop(1, `rgba(${this.deepRgb}, 0.95)`);
    ctx.beginPath();
    ctx.roundRect(iconX, iconY - iconS / 2, iconS, iconS, 4.5);
    ctx.fillStyle = iconGrad;
    ctx.shadowColor = `rgba(${this.deepRgb}, 0.55)`;
    ctx.shadowBlur = 6;
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
    ctx.lineWidth = 0.8;
    ctx.stroke();
    const kbX = iconX + 2.6;
    const kbY = iconY - 4.4;
    const kbW = iconS - 5.2;
    const kbH = 8.8;
    ctx.beginPath();
    ctx.roundRect(kbX, kbY, kbW, kbH, 1.4);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.96)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(28, 38, 66, 0.4)';
    ctx.lineWidth = 0.6;
    for (let k = 1; k < 3; k++) {
      const kx = kbX + (kbW / 3) * k;
      ctx.beginPath();
      ctx.moveTo(kx, kbY + 0.6);
      ctx.lineTo(kx, kbY + kbH - 0.6);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(20, 27, 48, 0.95)';
    ctx.fillRect(kbX + kbW / 3 - 1, kbY, 2, 4.6);
    ctx.fillRect(kbX + (kbW / 3) * 2 - 1, kbY, 2, 4.6);
    ctx.restore();

    ctx.fillStyle = '#dbe8ff';
    ctx.font = '600 12px "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.shadowColor = `rgba(${this.tintRgb}, 0.5)`;
    ctx.shadowBlur = 8;
    ctx.fillText(this.labels.title, 34, 17);
    ctx.shadowBlur = 0;

    if (this.lastNoteName && now - this.lastNoteAt < 2.4 && !this.recording && !this.playing) {
      const age = now - this.lastNoteAt;
      ctx.save();
      ctx.globalAlpha = Math.max(0, 1 - age / 2.4);
      ctx.fillStyle = `rgb(${this.tintRgb})`;
      ctx.font = '700 12px "Segoe UI", sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(this.lastNoteName, 100, 17);
      ctx.restore();
    }

    if (this.recording) {
      const elapsed = now - this.recStart;
      const pulse = 0.55 + 0.45 * Math.sin(now * 5.2);
      ctx.save();
      ctx.fillStyle = `rgba(229, 72, 77, ${pulse})`;
      ctx.beginPath();
      ctx.arc(104, 17, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255, 190, 192, 0.95)';
      ctx.font = '700 10px "Segoe UI", sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(`REC ${elapsed.toFixed(1)}s · ${this.recNotes.length + this.recActive.size}`, 112, 17);
      ctx.restore();
    } else if (this.playing) {
      const elapsed = now - this.playStart;
      ctx.save();
      ctx.fillStyle = `rgba(${this.tintRgb}, 0.95)`;
      ctx.font = '700 10px "Segoe UI", sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(`▶ ${Math.min(elapsed, this.playTotal).toFixed(1)} / ${this.playTotal.toFixed(1)}s`, 100, 17);
      ctx.restore();
    }

    const staffLeft = 52;
    const staffRight = W - 16;
    const lineGap = 8;
    const bottomLineY = 76;
    const stepY = (step: number) => bottomLineY - (step * lineGap) / 2;

    ctx.strokeStyle = `rgba(${this.tintRgb}, 0.38)`;
    ctx.lineWidth = 1;
    ctx.shadowColor = `rgba(${this.deepRgb}, 0.25)`;
    ctx.shadowBlur = 4;
    for (let i = 0; i < 5; i++) {
      const y = stepY(i * 2);
      ctx.beginPath();
      ctx.moveTo(staffLeft, y);
      ctx.lineTo(staffRight, y);
      ctx.stroke();
    }
    ctx.shadowBlur = 0;

    this.drawClef(ctx, 18, stepY);

    const spawnX = staffRight - 6;
    this.notes = this.notes.filter((n) => now - n.t < NOTE_TTL);
    for (const n of this.notes) {
      const age = now - n.t;
      const x = spawnX - age * SCROLL_SPEED;
      if (x < staffLeft - 24) continue;
      const step = midiToStep(n.midi);
      const y = stepY(step);
      const alpha = Math.max(0, Math.min(1, 1.15 - age / NOTE_TTL));
      const fresh = Math.max(0, 1 - age / 0.3);

      ctx.save();
      ctx.globalAlpha = alpha;

      if (step <= -2) {
        ctx.strokeStyle = 'rgba(196, 212, 240, 0.55)';
        ctx.lineWidth = 1;
        for (let s = -2; s >= step - (step % 2 === 0 ? 0 : 1); s -= 2) {
          ctx.beginPath();
          ctx.moveTo(x - 7.5, stepY(s));
          ctx.lineTo(x + 7.5, stepY(s));
          ctx.stroke();
        }
      }

      if (SHARP_PC.has(n.midi % 12)) {
        ctx.fillStyle = '#cdd9f2';
        ctx.font = '700 11px "Segoe UI", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('#', x - 9.5, y + 0.5);
      }

      const stemUp = step < 4;
      ctx.strokeStyle = '#dfe9ff';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      if (stemUp) {
        ctx.moveTo(x + 4.1, y - 1);
        ctx.lineTo(x + 4.1, y - lineGap * 3.1);
      } else {
        ctx.moveTo(x - 4.1, y + 1);
        ctx.lineTo(x - 4.1, y + lineGap * 3.1);
      }
      ctx.stroke();

      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(-0.32);
      ctx.beginPath();
      ctx.ellipse(0, 0, 4.8, 3.5, 0, 0, Math.PI * 2);
      ctx.fillStyle = fresh > 0 ? `rgb(${this.tintRgb})` : '#d8e9ff';
      ctx.shadowColor = fresh > 0 ? `rgba(${this.tintRgb}, 0.9)` : `rgba(${this.tintRgb}, 0.5)`;
      ctx.shadowBlur = fresh > 0 ? 12 : 6;
      ctx.fill();
      ctx.restore();

      if (fresh > 0) {
        ctx.save();
        ctx.globalAlpha = fresh * 0.5;
        ctx.beginPath();
        ctx.ellipse(x, y, 9, 7, 0, 0, Math.PI * 2);
        ctx.fillStyle = `rgb(${this.deepRgb})`;
        ctx.shadowColor = `rgba(${this.deepRgb}, 0.9)`;
        ctx.shadowBlur = 14;
        ctx.fill();
        ctx.restore();
      }

      ctx.fillStyle = 'rgba(205, 220, 248, 0.85)';
      ctx.font = '600 9px "Segoe UI", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(midiToName(n.midi), x, 121);

      const pillW = 16;
      ctx.beginPath();
      ctx.roundRect(x - pillW / 2, 128, pillW, 14, 4);
      ctx.fillStyle = fresh > 0 ? `rgba(${this.deepRgb}, 0.95)` : 'rgba(74, 96, 138, 0.55)';
      ctx.fill();
      ctx.fillStyle = '#f2f7ff';
      ctx.font = '700 9px "Segoe UI", sans-serif';
      ctx.fillText(n.keyLabel, x, 135.5);

      ctx.restore();
    }

    this.drawMiniPiano(ctx, W, 150, H - 162, now);

    if (this.playing && this.playTotal > 0) {
      const progress = Math.min(1, (now - this.playStart) / this.playTotal);
      const pGrad = ctx.createLinearGradient(0, 0, W * progress, 0);
      pGrad.addColorStop(0, `rgba(${this.deepRgb}, 0.9)`);
      pGrad.addColorStop(1, `rgba(${this.tintRgb}, 0.9)`);
      ctx.fillStyle = pGrad;
      ctx.shadowColor = `rgba(${this.deepRgb}, 0.7)`;
      ctx.shadowBlur = 6;
      ctx.fillRect(1, H - 3.5, (W - 2) * progress, 2.5);
      ctx.shadowBlur = 0;
    }

    ctx.restore();
  }

  // 绘制高音谱号
  private drawClef(ctx: CanvasRenderingContext2D, x: number, stepY: (s: number) => number): void {
    const gLineY = stepY(2);
    const topY = stepY(9);
    const botY = stepY(-4);
    ctx.save();
    ctx.strokeStyle = 'rgba(191, 224, 255, 0.95)';
    ctx.lineWidth = 1.8;
    ctx.lineCap = 'round';
    ctx.shadowColor = `rgba(${this.tintRgb}, 0.55)`;
    ctx.shadowBlur = 7;

    ctx.beginPath();
    ctx.moveTo(x + 8, topY - 7);
    ctx.bezierCurveTo(x + 12, topY - 12, x + 4, topY - 14, x + 3, topY - 7);
    ctx.bezierCurveTo(x + 2, topY - 1, x + 8, stepY(6), x + 8, stepY(4));
    ctx.lineTo(x + 8, botY + 2);
    ctx.stroke();

    ctx.beginPath();
    ctx.ellipse(x + 6.5, stepY(5), 6.2, 7.8, -0.22, Math.PI * 0.9, Math.PI * 2.05);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(x + 6.5, gLineY, 4.6, Math.PI * 0.5, Math.PI * 2.28);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(x + 8, botY + 3.5, 3.2, Math.PI * 1.1, Math.PI * 2.6);
    ctx.stroke();

    ctx.restore();
  }

  // 绘制左右手分区迷你键盘(键位标签、按下高亮、中央C分隔)
  private drawMiniPiano(ctx: CanvasRenderingContext2D, W: number, top: number, height: number, now: number): void {
    const pad = 14;
    const midIdx = PIANO_WHITES.indexOf(60);
    const whiteW = (W - pad * 2) / PIANO_WHITES.length;
    const blackW = whiteW * 0.62;
    const blackH = height * 0.58;
    const whiteX = (i: number): number => pad + i * whiteW;

    ctx.save();
    ctx.beginPath();
    ctx.roundRect(pad - 2, top - 2, W - pad * 2 + 4, height + 4, 6);
    ctx.fillStyle = 'rgba(5, 9, 18, 0.6)';
    ctx.fill();
    ctx.strokeStyle = `rgba(${this.tintRgb}, 0.18)`;
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.restore();

    for (let i = 0; i < PIANO_WHITES.length; i++) {
      const midi = PIANO_WHITES[i];
      const x = whiteX(i);
      const flash = Math.max(0, ((this.flashUntil.get(midi) ?? 0) - now) / 0.22);
      ctx.beginPath();
      ctx.roundRect(x + 0.5, top, whiteW - 1, height, [0, 0, 4, 4]);
      const isLeftHand = midi < 60;
      const wGrad = ctx.createLinearGradient(0, top, 0, top + height);
      if (flash > 0) {
        wGrad.addColorStop(0, `rgba(${this.tintRgb}, ${0.7 + flash * 0.3})`);
        wGrad.addColorStop(1, `rgba(${this.deepRgb}, ${0.7 + flash * 0.3})`);
      } else if (isLeftHand) {
        wGrad.addColorStop(0, this.festive ? '#f7ecd7' : '#dde6f4');
        wGrad.addColorStop(0.75, this.festive ? '#ead3ac' : '#c6d3e8');
        wGrad.addColorStop(1, this.festive ? '#d9bb8b' : '#aabdd9');
      } else {
        wGrad.addColorStop(0, this.festive ? '#fdf7ea' : '#f8fbff');
        wGrad.addColorStop(0.75, this.festive ? '#f3e5c6' : '#e6eefb');
        wGrad.addColorStop(1, this.festive ? '#e6d0a4' : '#cfddf2');
      }
      ctx.fillStyle = wGrad;
      if (flash > 0) {
        ctx.shadowColor = `rgba(${this.deepRgb}, 0.75)`;
        ctx.shadowBlur = 13;
      }
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = this.festive ? 'rgba(146, 42, 30, 0.55)' : 'rgba(40, 60, 100, 0.5)';
      ctx.lineWidth = 0.8;
      ctx.stroke();
      if (flash <= 0) {
        ctx.fillStyle = this.festive ? 'rgba(232, 184, 75, 0.3)' : 'rgba(255, 255, 255, 0.55)';
        ctx.fillRect(x + 1.5, top + 1, whiteW - 3, 1.5);
      }
      const label = MIDI_TO_VK_LABEL.get(midi);
      if (label) {
        ctx.fillStyle = flash > 0 ? '#ffffff' : this.festive ? 'rgba(150, 58, 38, 0.9)' : 'rgba(70, 92, 130, 0.9)';
        ctx.font = '600 7.5px "Segoe UI", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(label, x + whiteW / 2, top + height - 6);
      }
    }

    for (let i = 0; i < PIANO_WHITES.length - 1; i++) {
      const midi = PIANO_WHITES[i] + 1;
      if (!SHARP_PC.has(midi % 12)) continue;
      const x = whiteX(i) + whiteW - blackW / 2;
      const flash = Math.max(0, ((this.flashUntil.get(midi) ?? 0) - now) / 0.22);
      ctx.beginPath();
      ctx.roundRect(x, top, blackW, blackH, [0, 0, 3, 3]);
      const bGrad = ctx.createLinearGradient(0, top, 0, top + blackH);
      if (flash > 0) {
        bGrad.addColorStop(0, `rgb(${this.tintRgb})`);
        bGrad.addColorStop(1, `rgb(${this.deepRgb})`);
      } else if (midi < 60) {
        bGrad.addColorStop(0, this.festive ? '#a12a1e' : '#2c3a5c');
        bGrad.addColorStop(0.18, this.festive ? '#701710' : '#1a2740');
        bGrad.addColorStop(1, this.festive ? '#380a06' : '#080e1a');
      } else {
        bGrad.addColorStop(0, this.festive ? '#b23224' : '#3d4f78');
        bGrad.addColorStop(0.18, this.festive ? '#841c13' : '#243453');
        bGrad.addColorStop(1, this.festive ? '#420d08' : '#0d1524');
      }
      ctx.fillStyle = bGrad;
      if (flash > 0) {
        ctx.shadowColor = `rgba(${this.tintRgb}, 0.85)`;
        ctx.shadowBlur = 11;
      }
      ctx.fill();
      ctx.shadowBlur = 0;
      if (flash <= 0) {
        ctx.fillStyle = this.festive ? 'rgba(232, 184, 75, 0.4)' : 'rgba(255, 255, 255, 0.09)';
        ctx.fillRect(x + 1, top + 1, blackW - 2, 3);
      }
      const label = MIDI_TO_VK_LABEL.get(midi);
      if (label) {
        ctx.fillStyle = flash > 0 ? '#ffffff' : this.festive ? 'rgba(232, 184, 75, 0.85)' : 'rgba(170, 195, 235, 0.8)';
        ctx.font = '600 7px "Segoe UI", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(label, x + blackW / 2, top + blackH - 5);
      }
    }

    if (midIdx > 0) {
      const divX = whiteX(midIdx);
      ctx.save();
      const divGrad = ctx.createLinearGradient(0, top - 3, 0, top + height + 3);
      divGrad.addColorStop(0, `rgba(${this.tintRgb}, 0.9)`);
      divGrad.addColorStop(1, `rgba(${this.deepRgb}, 0.35)`);
      ctx.fillStyle = divGrad;
      ctx.fillRect(divX - 1, top - 3, 2, height + 5);
      ctx.font = '700 7px "Segoe UI", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = `rgba(${this.tintRgb}, 0.95)`;
      ctx.fillText('C4', divX, top + height + 9.5);
      ctx.font = '600 7.5px "Segoe UI", "PingFang SC", sans-serif';
      ctx.fillStyle = `rgba(${this.tintRgb}, 0.72)`;
      ctx.fillText('◀ 左手 · 低音', pad + (midIdx * whiteW) / 2, top + height + 9.5);
      ctx.fillText('右手 · 高音 ▶', divX + ((PIANO_WHITES.length - midIdx) * whiteW) / 2, top + height + 9.5);
      ctx.restore();
    }
  }
}

export const performanceMode = new PerformanceMode();
