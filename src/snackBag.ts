type SnackKind = 'food' | 'candy';

const SNACK_STYLE_ID = 'snack-bag-style';
const SNACK_CSS = `
.snack-bag-btn{position:relative;width:46px;height:46px;border-radius:14px;border:1px solid transparent;cursor:grab;display:flex;align-items:center;justify-content:center;font-size:24px;line-height:1;padding:0;user-select:none;touch-action:none;background:linear-gradient(160deg,rgba(96,165,255,.26),rgba(61,139,255,.12) 55%,rgba(38,92,190,.22));box-shadow:inset 0 1px 0 rgba(190,220,255,.32),inset 0 -1px 0 rgba(20,60,140,.3),0 4px 14px rgba(15,45,120,.4);backdrop-filter:blur(6px);transition:box-shadow .15s ease,transform .15s ease;}
.snack-bag-btn:hover{box-shadow:inset 0 1px 0 rgba(205,230,255,.4),0 0 16px rgba(61,139,255,.5);transform:translateY(-1px);}
.snack-bag-btn.dragging{cursor:grabbing;transform:scale(1.06);box-shadow:0 8px 22px rgba(15,45,120,.5),0 0 18px rgba(61,139,255,.45);}
.snack-bag-panel{position:absolute;bottom:54px;right:0;display:flex;flex-direction:column;gap:6px;padding:8px;border-radius:14px;background:linear-gradient(160deg,rgba(96,165,255,.16),rgba(24,38,70,.26) 55%,rgba(12,20,42,.32));border:1px solid rgba(160,200,255,.26);box-shadow:inset 0 1px 0 rgba(190,220,255,.22),0 14px 40px rgba(0,0,0,.38),0 0 24px rgba(61,139,255,.10);backdrop-filter:blur(14px) saturate(1.35);-webkit-backdrop-filter:blur(14px) saturate(1.35);transform-origin:bottom right;animation:snackPop .16s ease;}
.snack-item{display:flex;align-items:center;gap:8px;border:1px solid transparent;border-radius:10px;padding:7px 12px;cursor:pointer;font:600 12.5px "Segoe UI","PingFang SC","Microsoft YaHei",sans-serif;color:#1d3a6b;text-shadow:0 1px 2px rgba(255,255,255,.35);background:linear-gradient(160deg,rgba(96,165,255,.16),rgba(61,139,255,.07) 55%,rgba(38,92,190,.12));box-shadow:inset 0 1px 0 rgba(190,220,255,.18);transition:all .14s ease;white-space:nowrap;}
.snack-item:hover{background:linear-gradient(160deg,rgba(125,190,255,.3),rgba(61,139,255,.14) 55%,rgba(38,92,190,.2));box-shadow:inset 0 1px 0 rgba(205,230,255,.3),0 0 12px rgba(61,139,255,.4);color:#10294f;}
.snack-item .snack-emoji{font-size:17px;line-height:1;}
.snack-count{margin-left:auto;font-size:11px;font-weight:700;color:#ff5b5b;text-shadow:0 1px 3px rgba(44,8,8,.45);background:rgba(229,72,77,.16);border-radius:99px;padding:1px 7px;}
.snack-stats{font:600 11px "Segoe UI","PingFang SC","Microsoft YaHei",sans-serif;color:#1d3a6b;padding:2px 6px 4px;letter-spacing:.3px;text-shadow:0 1px 2px rgba(255,255,255,.35);}
.snack-badge{position:absolute;top:-6px;right:-6px;min-width:18px;height:18px;border-radius:99px;background:linear-gradient(160deg,#ff8fb0,#e5484d);color:#fff;font:700 10.5px/1 "Segoe UI",sans-serif;display:flex;align-items:center;justify-content:center;padding:0 5px;box-shadow:0 2px 8px rgba(229,72,77,.5),inset 0 1px 0 rgba(255,255,255,.4);pointer-events:none;}
@keyframes snackPop{from{transform:scale(.7);opacity:0;}to{transform:scale(1);opacity:1;}}
.snack-say{position:fixed;left:0;top:0;z-index:9993;width:max-content;max-width:190px;padding:7px 12px;border-radius:12px;border-bottom-left-radius:4px;background:rgba(240,247,255,.97);color:#1d3a6b;font:600 12.5px/1.5 "Segoe UI","PingFang SC","Microsoft YaHei",sans-serif;box-shadow:0 8px 24px rgba(10,25,60,.4);word-break:break-word;pointer-events:none;animation:snackFloatUp 2.4s ease-out forwards;}
@keyframes snackFloatUp{0%{transform:translate(-50%,-100%);opacity:0;}10%{opacity:1;}65%{transform:translate(-50%,calc(-100% - 22px));opacity:1;}100%{transform:translate(-50%,calc(-100% - 46px));opacity:0;}}
`;

const FOOD_PHRASES = [
  '唔姆唔姆…是猫粮！好香好香！',
  '咔嚓咔嚓，谢谢你投喂我～',
  '猫粮最好吃了，还要还要！',
];

const CANDY_PHRASES = [
  '棒棒糖好甜呀，嘻嘻～',
  '舔舔舔…甜甜的真幸福！',
  '哇，是棒棒糖！我最喜欢了！',
];

export function randomFeedPhrase(kind: SnackKind): string {
  const pool = kind === 'food' ? FOOD_PHRASES : CANDY_PHRASES;
  return pool[Math.floor(Math.random() * pool.length)];
}

const POS_KEY = 'okm-snack-bag-pos';

export class SnackBag {
  public onFeedRequest: ((kind: SnackKind) => void) | null = null;
  public onBoundsChanged: ((rect: [number, number, number, number] | null) => void) | null = null;
  public onOpenChanged: ((open: boolean) => void) | null = null;

  private overlay: HTMLDivElement | null = null;
  private bagBtn: HTMLButtonElement | null = null;
  private badgeEl: HTMLSpanElement | null = null;
  private panelEl: HTMLDivElement | null = null;
  private statsEl: HTMLDivElement | null = null;
  private itemCountEls: Partial<Record<SnackKind, HTMLSpanElement>> = {};
  private stats = { today: 0, candy: 0, food: 0 };
  private sayEl: HTMLDivElement | null = null;
  private sayTimer: number | null = null;
  private open = false;
  private pos = { x: -1, y: -1 };
  private dragging = false;
  private boundsRaf = 0;

  public mount(): void {
    this.ensureOverlay();
  }

  private ensureOverlay(): void {
    if (this.overlay) return;
    if (!document.getElementById(SNACK_STYLE_ID)) {
      const style = document.createElement('style');
      style.id = SNACK_STYLE_ID;
      style.textContent = SNACK_CSS;
      document.head.appendChild(style);
    }

    const wrap = document.createElement('div');
    wrap.style.cssText = 'position:fixed;z-index:9988;pointer-events:none;';

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'snack-bag-btn';
    btn.textContent = '🍭';
    btn.title = '小吃袋：点我打开，喂猫吃东西～（可拖动）';
    btn.style.pointerEvents = 'auto';
    this.bindDrag(btn);

    const badge = document.createElement('span');
    badge.className = 'snack-badge';
    badge.style.display = 'none';
    btn.appendChild(badge);
    this.badgeEl = badge;

    wrap.appendChild(btn);
    document.body.appendChild(wrap);
    this.overlay = wrap;
    this.bagBtn = btn;

    this.loadPos();
    this.applyPos();
    this.reportBounds();
    window.addEventListener('resize', () => {
      this.applyPos();
      this.reportBounds();
    });
  }

  private loadPos(): void {
    try {
      const raw = localStorage.getItem(POS_KEY);
      if (raw) {
        const p = JSON.parse(raw) as { x: number; y: number };
        if (Number.isFinite(p.x) && Number.isFinite(p.y)) {
          this.pos = { x: p.x, y: p.y };
          return;
        }
      }
    } catch {
    }
    this.pos = { x: -1, y: -1 };
  }

  private applyPos(): void {
    if (!this.overlay) return;
    const w = Math.max(1, window.innerWidth);
    const h = Math.max(1, window.innerHeight);
    let { x, y } = this.pos;
    if (x < 0 || y < 0) {
      x = w * 0.72;
      y = h * 0.34;
    }
    x = Math.min(Math.max(4, x), Math.max(4, w - 50));
    y = Math.min(Math.max(4, y), Math.max(4, h - 50));
    this.pos = { x, y };
    this.overlay.style.left = `${Math.round(x)}px`;
    this.overlay.style.top = `${Math.round(y)}px`;
  }

  private bindDrag(btn: HTMLButtonElement): void {
    let startX = 0;
    let startY = 0;
    let baseX = 0;
    let baseY = 0;
    let moved = false;
    btn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      btn.setPointerCapture(e.pointerId);
      startX = e.clientX;
      startY = e.clientY;
      baseX = this.pos.x;
      baseY = this.pos.y;
      moved = false;
    });
    btn.addEventListener('pointermove', (e) => {
      if (!btn.hasPointerCapture(e.pointerId)) return;
      const dx = e.clientX - startX;
      const dy = e.clientY - startY;
      if (!moved && dx * dx + dy * dy < 36) return;
      if (!moved) {
        moved = true;
        this.dragging = true;
        btn.classList.add('dragging');
        this.setOpen(false);
      }
      this.pos = { x: baseX + dx, y: baseY + dy };
      this.applyPos();
      this.scheduleReportBounds();
    });
    const finish = (e: PointerEvent) => {
      if (btn.hasPointerCapture(e.pointerId)) btn.releasePointerCapture(e.pointerId);
      if (moved) {
        try {
          localStorage.setItem(POS_KEY, JSON.stringify(this.pos));
        } catch {
        }
      } else {
        this.setOpen(!this.open);
      }
      moved = false;
      this.dragging = false;
      btn.classList.remove('dragging');
    };
    btn.addEventListener('pointerup', finish);
    btn.addEventListener('pointercancel', finish);
  }

  private setOpen(open: boolean): void {
    if (open === this.open && this.panelEl) return;
    this.open = open;
    if (open) {
      this.ensurePanel();
      if (this.panelEl) this.panelEl.style.display = 'flex';
    } else if (this.panelEl) {
      this.panelEl.style.display = 'none';
    }
    this.onOpenChanged?.(open);
    this.reportBounds();
  }

  private ensurePanel(): void {
    if (this.panelEl || !this.overlay) return;
    const panel = document.createElement('div');
    panel.className = 'snack-bag-panel';
    panel.style.pointerEvents = 'auto';

    const stats = document.createElement('div');
    stats.className = 'snack-stats';
    panel.appendChild(stats);
    this.statsEl = stats;

    const items: Array<{ kind: SnackKind; emoji: string; label: string }> = [
      { kind: 'food', emoji: '🍚', label: '喂猫粮' },
      { kind: 'candy', emoji: '🍭', label: '棒棒糖' },
    ];
    for (const it of items) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'snack-item';
      const emoji = document.createElement('span');
      emoji.className = 'snack-emoji';
      emoji.textContent = it.emoji;
      const label = document.createElement('span');
      label.textContent = it.label;
      const count = document.createElement('span');
      count.className = 'snack-count';
      b.appendChild(emoji);
      b.appendChild(label);
      b.appendChild(count);
      b.addEventListener('click', () => this.feed(it.kind));
      panel.appendChild(b);
      this.itemCountEls[it.kind] = count;
    }
    this.overlay.appendChild(panel);
    this.panelEl = panel;
    this.renderStats();
  }

  public setStats(stats: { today: number; candy: number; food: number }): void {
    this.stats = stats;
    this.renderStats();
    this.reportBounds();
  }

  public say(text: string): void {
    this.showSay(text);
  }

  private renderStats(): void {
    const total = this.stats.candy + this.stats.food;
    if (this.badgeEl) {
      this.badgeEl.textContent = String(total);
      this.badgeEl.style.display = total > 0 ? 'flex' : 'none';
    }
    if (this.statsEl) {
      this.statsEl.textContent = `今日打字 ${this.stats.today} 字`;
    }
    const foodEl = this.itemCountEls.food;
    if (foodEl) foodEl.textContent = `×${this.stats.food}`;
    const candyEl = this.itemCountEls.candy;
    if (candyEl) candyEl.textContent = `×${this.stats.candy}`;
  }

  private feed(kind: SnackKind): void {
    this.onFeedRequest?.(kind);
  }

  private showSay(text: string): void {
    if (!this.overlay) return;
    if (!this.sayEl) {
      const el = document.createElement('div');
      el.className = 'snack-say';
      document.body.appendChild(el);
      this.sayEl = el;
    }
    this.sayEl.textContent = text;
    this.placeSay();
    this.sayEl.style.display = 'block';
    this.sayEl.style.animation = 'none';
    void this.sayEl.offsetWidth;
    this.sayEl.style.animation = '';
    if (this.sayTimer !== null) window.clearTimeout(this.sayTimer);
    this.sayTimer = window.setTimeout(() => {
      if (this.sayEl) this.sayEl.style.display = 'none';
      this.sayTimer = null;
    }, 2450);
  }

  private placeSay(): void {
    if (!this.sayEl || !this.bagBtn) return;
    const bagR = this.bagBtn.getBoundingClientRect();
    let anchorTop = bagR.top;
    if (this.open && this.panelEl) {
      anchorTop = this.panelEl.getBoundingClientRect().top;
    }
    const w = Math.max(1, window.innerWidth);
    const cx = Math.min(Math.max(100, bagR.left + bagR.width / 2), Math.max(100, w - 100));
    this.sayEl.style.left = `${Math.round(cx)}px`;
    this.sayEl.style.top = `${Math.round(anchorTop - 10)}px`;
  }

  private scheduleReportBounds(): void {
    if (this.boundsRaf) return;
    this.boundsRaf = requestAnimationFrame(() => {
      this.boundsRaf = 0;
      this.reportBounds();
    });
  }

  private reportBounds(): void {
    if (!this.onBoundsChanged) return;
    if (!this.overlay || !this.bagBtn) {
      this.onBoundsChanged(null);
      return;
    }
    requestAnimationFrame(() => {
      if (!this.onBoundsChanged || !this.bagBtn) return;
      const w = Math.max(1, window.innerWidth);
      const h = Math.max(1, window.innerHeight);
      let left = Infinity;
      let top = Infinity;
      let right = -Infinity;
      let bottom = -Infinity;
      const merge = (r: DOMRect) => {
        left = Math.min(left, r.left);
        top = Math.min(top, r.top);
        right = Math.max(right, r.right);
        bottom = Math.max(bottom, r.bottom);
      };
      merge(this.bagBtn.getBoundingClientRect());
      if (this.open && this.panelEl) merge(this.panelEl.getBoundingClientRect());
      if (!Number.isFinite(left)) {
        this.onBoundsChanged(null);
        return;
      }
      this.onBoundsChanged([
        Math.max(0, left / w),
        Math.max(0, top / h),
        Math.min(1, right / w),
        Math.min(1, bottom / h),
      ]);
    });
  }
}

export const snackBag = new SnackBag();
