import { pianoAudio } from './pianoAudio';

type PlayedNote = {
  midi: number;
  keyLabel: string;
  t: number;
};

const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const DIA_OFFSET = [0, 0, 1, 1, 2, 3, 3, 4, 4, 5, 5, 6];
const SHARP_PC = new Set([1, 3, 6, 8, 10]);

function midiToName(midi: number): string {
  return `${NOTE_NAMES[midi % 12]}${Math.floor(midi / 12) - 1}`;
}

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

export class PerformanceMode {
  public isPrivacy: () => boolean = () => false;

  private active = false;
  private overlay: HTMLCanvasElement | null = null;
  private rafId: number | null = null;
  private notes: PlayedNote[] = [];
  private flashUntil = new Map<number, number>();
  private heldMidi = new Map<number, number>();
  private lastNoteName = '';
  private lastNoteAt = 0;

  public isActive(): boolean {
    return this.active;
  }

  public setActive(on: boolean): void {
    if (on === this.active) return;
    this.active = on;
    pianoAudio.setEnabled(on);
    if (on) {
      this.ensureOverlay();
      if (this.overlay) this.overlay.style.display = 'block';
      this.startLoop();
    } else {
      for (const midi of Array.from(this.heldMidi.values())) pianoAudio.noteOff(midi);
      this.heldMidi.clear();
      this.notes = [];
      this.flashUntil.clear();
      this.stopLoop();
      if (this.overlay) this.overlay.style.display = 'none';
    }
  }

  public handleKeyDown(vk: number, repeat: boolean): boolean {
    if (!this.active || this.isPrivacy()) return false;
    const midi = VK_TO_MIDI[vk];
    if (midi === undefined) return false;
    if (repeat) return true;
    this.heldMidi.set(vk, midi);
    this.flashUntil.set(midi, performance.now() / 1000 + 0.22);
    pianoAudio.noteOn(midi, 0.78 + Math.random() * 0.17);
    this.notes.push({ midi, keyLabel: VK_LABEL[vk] ?? '?', t: performance.now() / 1000 });
    if (this.notes.length > 64) this.notes.splice(0, this.notes.length - 64);
    this.lastNoteName = midiToName(midi);
    this.lastNoteAt = performance.now() / 1000;
    return true;
  }

  public handleKeyUp(vk: number): void {
    const midi = this.heldMidi.get(vk);
    if (midi === undefined) return;
    this.heldMidi.delete(vk);
    if (![...this.heldMidi.values()].includes(midi)) {
      pianoAudio.noteOff(midi);
    }
  }

  private ensureOverlay(): void {
    if (this.overlay) return;
    const c = document.createElement('canvas');
    c.id = 'performance-notation';
    c.style.cssText =
      'position:fixed;top:10px;left:50%;transform:translateX(-50%);z-index:9999;pointer-events:none;display:none;';
    document.body.appendChild(c);
    this.overlay = c;
    window.addEventListener('resize', () => this.fitCanvas());
    this.fitCanvas();
  }

  private fitCanvas(): void {
    if (!this.overlay) return;
    const cssW = Math.round(Math.min(window.innerWidth * 0.94, 620));
    const cssH = 198;
    const dpr = Math.max(1, window.devicePixelRatio || 1);
    this.overlay.style.width = `${cssW}px`;
    this.overlay.style.height = `${cssH}px`;
    this.overlay.width = Math.round(cssW * dpr);
    this.overlay.height = Math.round(cssH * dpr);
  }

  private startLoop(): void {
    if (this.rafId !== null) return;
    const tick = () => {
      this.rafId = requestAnimationFrame(tick);
      this.draw();
    };
    this.rafId = requestAnimationFrame(tick);
  }

  private stopLoop(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  private draw(): void {
    const c = this.overlay;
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
    const r = 14;
    ctx.roundRect(0.5, 0.5, W - 1, H - 1, r);
    ctx.fillStyle = 'rgba(9, 14, 26, 0.86)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(112, 156, 255, 0.22)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.clip();

    ctx.fillStyle = 'rgba(214, 228, 255, 0.92)';
    ctx.font = '600 12px "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('🎹 演奏模式', 14, 17);
    if (this.lastNoteName && now - this.lastNoteAt < 2.4) {
      const age = now - this.lastNoteAt;
      ctx.save();
      ctx.globalAlpha = Math.max(0, 1 - age / 2.4);
      ctx.fillStyle = '#7fb0ff';
      ctx.font = '700 13px "Segoe UI", sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText(this.lastNoteName, W - 14, 17);
      ctx.restore();
    }

    const staffLeft = 52;
    const staffRight = W - 16;
    const lineGap = 8;
    const bottomLineY = 76;
    const stepY = (step: number) => bottomLineY - (step * lineGap) / 2;

    ctx.strokeStyle = 'rgba(196, 212, 240, 0.55)';
    ctx.lineWidth = 1;
    for (let i = 0; i < 5; i++) {
      const y = stepY(i * 2);
      ctx.beginPath();
      ctx.moveTo(staffLeft, y);
      ctx.lineTo(staffRight, y);
      ctx.stroke();
    }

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
      ctx.fillStyle = fresh > 0 ? '#8db8ff' : '#e8efff';
      ctx.fill();
      ctx.restore();

      if (fresh > 0) {
        ctx.save();
        ctx.globalAlpha = fresh * 0.55;
        ctx.beginPath();
        ctx.ellipse(x, y, 8.5, 6.5, 0, 0, Math.PI * 2);
        ctx.fillStyle = '#3d8bff';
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
      ctx.fillStyle = fresh > 0 ? 'rgba(61, 139, 255, 0.95)' : 'rgba(74, 96, 138, 0.55)';
      ctx.fill();
      ctx.fillStyle = '#f2f7ff';
      ctx.font = '700 9px "Segoe UI", sans-serif';
      ctx.fillText(n.keyLabel, x, 135.5);

      ctx.restore();
    }

    this.drawMiniPiano(ctx, W, 150, H - 162, now);

    ctx.restore();
  }

  private drawClef(ctx: CanvasRenderingContext2D, x: number, stepY: (s: number) => number): void {
    const gLineY = stepY(2);
    const topY = stepY(9);
    const botY = stepY(-4);
    ctx.save();
    ctx.strokeStyle = 'rgba(226, 236, 255, 0.9)';
    ctx.lineWidth = 1.8;
    ctx.lineCap = 'round';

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

  private drawMiniPiano(ctx: CanvasRenderingContext2D, W: number, top: number, height: number, now: number): void {
    const pad = 14;
    const whiteW = (W - pad * 2) / PIANO_WHITES.length;
    const blackW = whiteW * 0.62;
    const blackH = height * 0.58;

    for (let i = 0; i < PIANO_WHITES.length; i++) {
      const midi = PIANO_WHITES[i];
      const x = pad + i * whiteW;
      const flash = Math.max(0, ((this.flashUntil.get(midi) ?? 0) - now) / 0.22);
      ctx.beginPath();
      ctx.roundRect(x + 0.5, top, whiteW - 1, height, [0, 0, 3, 3]);
      ctx.fillStyle = flash > 0 ? `rgba(61, 139, 255, ${0.55 + flash * 0.45})` : '#eef3fb';
      ctx.fill();
      ctx.strokeStyle = 'rgba(30, 42, 66, 0.6)';
      ctx.lineWidth = 0.8;
      ctx.stroke();
      const label = MIDI_TO_VK_LABEL.get(midi);
      if (label) {
        ctx.fillStyle = flash > 0 ? '#ffffff' : 'rgba(70, 88, 120, 0.85)';
        ctx.font = '600 7.5px "Segoe UI", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(label, x + whiteW / 2, top + height - 6);
      }
    }

    for (let i = 0; i < PIANO_WHITES.length - 1; i++) {
      const midi = PIANO_WHITES[i] + 1;
      if (!SHARP_PC.has(midi % 12)) continue;
      const x = pad + (i + 1) * whiteW - blackW / 2;
      const flash = Math.max(0, ((this.flashUntil.get(midi) ?? 0) - now) / 0.22);
      ctx.beginPath();
      ctx.roundRect(x, top, blackW, blackH, [0, 0, 2.5, 2.5]);
      ctx.fillStyle = flash > 0 ? `rgba(96, 165, 255, ${0.75 + flash * 0.25})` : '#141d30';
      ctx.fill();
      const label = MIDI_TO_VK_LABEL.get(midi);
      if (label) {
        ctx.fillStyle = flash > 0 ? '#ffffff' : 'rgba(180, 198, 230, 0.75)';
        ctx.font = '600 7px "Segoe UI", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(label, x + blackW / 2, top + blackH - 5);
      }
    }
  }
}

export const performanceMode = new PerformanceMode();
