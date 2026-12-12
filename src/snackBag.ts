// 创作者: SUYUHUAN
// 创作灵感: 一次孤独时光的理解
// 联系方式: 18928465260@163.com

type SnackKind = 'food' | 'candy';

const SNACK_STYLE_ID = 'snack-bag-style';
const LOLLIPOP_SVG =
  '<svg viewBox="0 0 48 48" fill="none">' +
  '<defs>' +
  '<radialGradient id="okLolliBase" cx="38%" cy="30%" r="78%">' +
  '<stop offset="0%" style="stop-color:var(--menu-tint,#ffb3d4)"/><stop offset="52%" style="stop-color:color-mix(in srgb,var(--menu-tint,#f764a4) 45%,var(--menu-accent,#d12f7f))"/><stop offset="100%" style="stop-color:var(--menu-accent,#d12f7f)"/>' +
  '</radialGradient>' +
  '<linearGradient id="okLolliStick" x1="0" y1="0" x2="1" y2="1">' +
  '<stop offset="0%" stop-color="#fff6e6"/><stop offset="100%" stop-color="#e3c491"/>' +
  '</linearGradient>' +
  '</defs>' +
  '<rect x="27.2" y="26" width="3.6" height="19" rx="1.8" fill="url(#okLolliStick)" transform="rotate(24 29 26)"/>' +
  '<circle cx="20" cy="18" r="13.5" fill="url(#okLolliBase)"/>' +
  '<path d="M20 18a1.6 1.6 0 0 1 1.6 1.6a3.2 3.2 0 0 1 -3.2 3.2a4.9 4.9 0 0 1 -4.9 -4.9a6.7 6.7 0 0 1 6.7 -6.7a8.6 8.6 0 0 1 8.6 8.6" stroke="#ffffff" stroke-width="2.7" stroke-linecap="round" opacity="0.92"/>' +
  '<ellipse cx="14.6" cy="11.6" rx="4.4" ry="2.5" fill="#ffffff" opacity="0.6" transform="rotate(-30 14.6 11.6)"/>' +
  '</svg>';
const FUKUBAG_SVG =
  '<svg viewBox="0 0 48 48" fill="none">' +
  '<defs>' +
  '<radialGradient id="okBagBody" cx="42%" cy="28%" r="82%">' +
  '<stop offset="0%" style="stop-color:var(--menu-tint,#ffb3d4)"/><stop offset="55%" style="stop-color:color-mix(in srgb,var(--menu-tint,#f764a4) 45%,var(--menu-accent,#d12f7f))"/><stop offset="100%" style="stop-color:var(--menu-accent,#d12f7f)"/>' +
  '</radialGradient>' +
  '<linearGradient id="okBagGold" x1="0" y1="0" x2="0" y2="1">' +
  '<stop offset="0%" stop-color="#ffe1a0"/><stop offset="100%" stop-color="#dfa23a"/>' +
  '</linearGradient>' +
  '</defs>' +
  '<path d="M17.2 12.4c1.1-3.4 3.5-5.2 6.8-5.2s5.7 1.8 6.8 5.2l1 3.6H16.2z" fill="url(#okBagBody)" opacity="0.94"/>' +
  '<path d="M15.5 18h17c4.2 3.2 7 7.9 7 12.6 0 7.4-6.9 12.4-15.5 12.4S8.5 38 8.5 30.6c0-4.7 2.8-9.4 7-12.6z" fill="url(#okBagBody)"/>' +
  '<rect x="14.6" y="15.4" width="18.8" height="4.6" rx="2.3" fill="url(#okBagGold)"/>' +
  '<circle cx="24" cy="17.7" r="2.5" fill="url(#okBagGold)"/>' +
  '<path d="M22.4 19.6c-1.8 2.2-2.7 4.7-2.5 7.2M25.6 19.6c1.8 2.2 2.7 4.7 2.5 7.2" stroke="url(#okBagGold)" stroke-width="1.8" stroke-linecap="round"/>' +
  '<rect x="18.4" y="25.8" width="11.2" height="11.2" rx="2.2" transform="rotate(45 24 31.4)" fill="url(#okBagGold)"/>' +
  '<rect x="20.6" y="28" width="6.8" height="6.8" rx="1.4" transform="rotate(45 24 31.4)" fill="rgba(255,255,255,0.6)"/>' +
  '<ellipse cx="16.6" cy="25.2" rx="3.2" ry="5" fill="#ffffff" opacity="0.32" transform="rotate(-18 16.6 25.2)"/>' +
  '</svg>';
const CATFOOD_SVG =
  '<svg viewBox="0 0 48 48" fill="none">' +
  '<defs>' +
  '<linearGradient id="okBowlBody" x1="0" y1="0" x2="0" y2="1">' +
  '<stop offset="0%" stop-color="#fff9ee"/><stop offset="100%" stop-color="#e6d0b4"/>' +
  '</linearGradient>' +
  '<radialGradient id="okKibble" cx="36%" cy="30%" r="80%">' +
  '<stop offset="0%" stop-color="#ffd79a"/><stop offset="100%" stop-color="#e78a26"/>' +
  '</radialGradient>' +
  '</defs>' +
  '<path d="M18.6 13.2c2.6-2.6 6.6-2.6 9 0l3.4-2.5v7.2l-3.4-2.5c-2.4 2.6-6.4 2.6-9 0z" fill="#ff9d5c"/>' +
  '<circle cx="15.8" cy="18.6" r="4.4" fill="url(#okKibble)"/>' +
  '<circle cx="24.4" cy="17.2" r="4.9" fill="url(#okKibble)"/>' +
  '<circle cx="32" cy="19.4" r="4.1" fill="url(#okKibble)"/>' +
  '<path d="M7.5 24.5h33c0 3.1-1 5.8-2.7 7.9-2.7 3.4-7.1 5.6-13.8 5.6s-11.1-2.2-13.8-5.6c-1.7-2.1-2.7-4.8-2.7-7.9z" fill="url(#okBowlBody)"/>' +
  '<ellipse cx="24" cy="24.5" rx="16.5" ry="3" fill="#d9c19e"/>' +
  '<ellipse cx="24" cy="24.1" rx="14" ry="2.3" fill="#b89a72"/>' +
  '<circle cx="20.6" cy="30.6" r="1.35" fill="#c8a06a"/>' +
  '<circle cx="27.4" cy="30.6" r="1.35" fill="#c8a06a"/>' +
  '<circle cx="17.8" cy="33.2" r="1.1" fill="#c8a06a"/>' +
  '<circle cx="30.2" cy="33.2" r="1.1" fill="#c8a06a"/>' +
  '<path d="M24 32.2c2 0 3.6 1.3 3.6 2.8 0 1.2-1.6 2.1-3.6 2.1s-3.6-.9-3.6-2.1c0-1.5 1.6-2.8 3.6-2.8z" fill="#c8a06a"/>' +
  '</svg>';
const SNACK_CSS = `
.snack-bag-btn{position:relative;width:54px;height:54px;border-radius:14px;border:none;cursor:grab;display:flex;align-items:center;justify-content:center;font-size:26px;line-height:1;padding:0;user-select:none;touch-action:none;background:transparent;box-shadow:none;transition:transform .15s ease,filter .15s ease;}
.snack-bag-btn>svg{width:40px;height:40px;display:block;filter:drop-shadow(0 3px 5px rgba(40,10,30,.35));pointer-events:none;}
.snack-bag-btn:hover{transform:translateY(-2px) scale(1.08);filter:drop-shadow(0 0 6px rgba(61,139,255,.5));}
.snack-bag-btn.dragging{cursor:grabbing;transform:scale(1.06);}
.snack-bag-panel{position:absolute;bottom:62px;right:0;display:flex;flex-direction:column;gap:6px;padding:8px;border-radius:14px;background:linear-gradient(160deg,color-mix(in srgb,var(--cat-tint,#a9c3f0) 22%,rgba(250,252,255,.86)),color-mix(in srgb,var(--cat-tint,#a9c3f0) 14%,rgba(242,247,254,.82)) 55%,color-mix(in srgb,var(--cat-tint,#a9c3f0) 10%,rgba(234,241,252,.84)));border:1px solid color-mix(in srgb,var(--cat-accent,#3a5f96) 28%,rgba(255,255,255,.55));box-shadow:inset 0 1px 0 rgba(255,255,255,.75),0 14px 40px rgba(30,50,90,.22),0 0 24px color-mix(in srgb,var(--cat-tint,#a9c3f0) 22%,transparent);backdrop-filter:blur(20px) saturate(1.25);-webkit-backdrop-filter:blur(20px) saturate(1.25);transform-origin:bottom right;animation:snackPop .16s ease;}
.snack-item{display:flex;align-items:center;gap:8px;border:1px solid color-mix(in srgb,var(--cat-accent,#3a5f96) 16%,rgba(255,255,255,.4));border-radius:10px;padding:7px 12px;cursor:pointer;font:600 12.5px "Segoe UI","PingFang SC","Microsoft YaHei",sans-serif;color:color-mix(in srgb,var(--cat-accent,#1d3a6b) 72%,#000000);text-shadow:0 1px 2px rgba(255,255,255,.5);background:color-mix(in srgb,var(--cat-tint,#a9c3f0) 14%,rgba(255,255,255,.5));box-shadow:inset 0 1px 0 rgba(255,255,255,.65);transition:all .14s ease;white-space:nowrap;}
.snack-item:hover{background:color-mix(in srgb,var(--cat-tint,#a9c3f0) 28%,rgba(255,255,255,.62));box-shadow:inset 0 1px 0 rgba(255,255,255,.75),0 0 12px color-mix(in srgb,var(--cat-tint,#a9c3f0) 40%,transparent);color:color-mix(in srgb,var(--cat-accent,#1d3a6b) 52%,#000000);}
.snack-item .snack-emoji{display:inline-flex;width:19px;height:19px;flex:none;}
.snack-item .snack-emoji svg{width:100%;height:100%;display:block;filter:drop-shadow(0 1px 2px rgba(40,20,10,.25));}
.snack-count{margin-left:auto;font-size:11px;font-weight:700;color:var(--menu-accent,#ff5b5b);text-shadow:0 1px 2px rgba(255,255,255,.5);background:color-mix(in srgb,var(--menu-accent,#e5484d) 13%,rgba(255,255,255,.35));border-radius:99px;padding:1px 7px;}
.snack-stats{font:600 11px "Segoe UI","PingFang SC","Microsoft YaHei",sans-serif;color:color-mix(in srgb,var(--cat-accent,#1d3a6b) 72%,#000000);padding:2px 6px 4px;letter-spacing:.3px;text-shadow:0 1px 2px rgba(255,255,255,.35);}
.snack-badge{position:absolute;top:-6px;right:-6px;min-width:18px;height:18px;border-radius:99px;background:linear-gradient(160deg,var(--cat-tint,#ff8fb0),var(--cat-accent,#e5484d));color:#fff;font:700 10.5px/1 "Segoe UI",sans-serif;display:flex;align-items:center;justify-content:center;padding:0 5px;text-shadow:0 1px 2px rgba(20,30,60,.45);box-shadow:0 2px 8px color-mix(in srgb,var(--cat-accent,#e5484d) 50%,transparent),inset 0 1px 0 rgba(255,255,255,.4);pointer-events:none;}
@keyframes snackPop{from{transform:scale(.7);opacity:0;}to{transform:scale(1);opacity:1;}}
.snack-say{position:fixed;left:0;top:0;z-index:9993;width:max-content;max-width:190px;padding:7px 12px;border-radius:12px;border-bottom-left-radius:4px;background:rgba(240,247,255,.97);color:color-mix(in srgb,var(--cat-accent,#1d3a6b) 72%,#000000);font:600 12.5px/1.5 "Segoe UI","PingFang SC","Microsoft YaHei",sans-serif;box-shadow:0 8px 24px rgba(10,25,60,.4);word-break:break-word;pointer-events:none;animation:snackFloatUp 2.4s ease-out forwards;}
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

// 随机返回一条喂食/吃糖时的台词
export function randomFeedPhrase(kind: SnackKind): string {
  const pool = kind === 'food' ? FOOD_PHRASES : CANDY_PHRASES;
  return pool[Math.floor(Math.random() * pool.length)];
}

const POS_KEY = 'okm-snack-bag-pos-v2';

export class SnackBag {
  public onFeedRequest: ((kind: SnackKind) => void) | null = null;
  public onBoundsChanged: ((rect: [number, number, number, number] | null) => void) | null = null;
  public onOpenChanged: ((open: boolean) => void) | null = null;

  private overlay: HTMLDivElement | null = null;
  private bagBtn: HTMLButtonElement | null = null;
  private badgeEl: HTMLSpanElement | null = null;
  private anchor: { x: number; y: number; carrying: boolean } | null = null;
  private disp: { x: number; y: number } | null = null;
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

  // 挂载小吃袋到页面(创建悬浮福袋按钮)
  public mount(): void {
    this.ensureOverlay();
  }

  // 确保福袋按钮的 DOM 覆盖层已创建(幂等)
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
    btn.innerHTML = FUKUBAG_SVG;
    btn.title = '小吃袋：点我打开，喂猫吃东西～（可拖动）';
    btn.style.pointerEvents = 'auto';
    this.bindDrag(btn);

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

  // 从 localStorage 读取福袋上次的停靠位置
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

  // 接收猫尾尖屏幕坐标与"是否驮着"状态,驱动福袋跟随
  public setTailAnchor(x: number, y: number, carrying: boolean): void {
    this.anchor = { x, y, carrying };
    if (!this.dragging) this.applyPos();
  }

  // 计算并应用福袋显示位置(尾尖托举/放回角落,带平滑插值)
  private applyPos(): void {
    if (!this.overlay) return;
    const w = Math.max(1, window.innerWidth);
    const h = Math.max(1, window.innerHeight);
    let tx: number;
    let ty: number;
    if (this.anchor && this.anchor.carrying) {
      tx = this.anchor.x - 27;
      ty = this.anchor.y - 48;
    } else {
      tx = this.pos.x;
      ty = this.pos.y;
      if (tx < 0 || ty < 0) {
        tx = w - 62;
        ty = h - 62;
      }
    }
    tx = Math.min(Math.max(4, tx), Math.max(4, w - 50));
    ty = Math.min(Math.max(4, ty), Math.max(4, h - 50));
    if (!this.disp) {
      this.disp = { x: tx, y: ty };
    } else {
      this.disp.x += (tx - this.disp.x) * 0.22;
      this.disp.y += (ty - this.disp.y) * 0.22;
      if (Math.abs(tx - this.disp.x) < 0.5) this.disp.x = tx;
      if (Math.abs(ty - this.disp.y) < 0.5) this.disp.y = ty;
    }
    if (!this.anchor) {
      this.pos = { x: tx, y: ty };
    }
    this.overlay.style.left = `${Math.round(this.disp.x)}px`;
    this.overlay.style.top = `${Math.round(this.disp.y)}px`;
  }

  // 为福袋按钮绑定拖拽与点击(吸附状态下禁用拖拽)
  private bindDrag(btn: HTMLButtonElement): void {
    let startX = 0;
    let startY = 0;
    let baseX = 0;
    let baseY = 0;
    let moved = false;
    btn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      if (this.anchor) {
        moved = false;
        return;
      }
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

  // 打开/关闭零食面板,并联动静音与区域上报;打开期间监听"点击面板与福袋以外区域自动收起"
  private setOpen(open: boolean): void {
    if (open === this.open && this.panelEl) return;
    this.open = open;
    if (open) {
      this.ensurePanel();
      if (this.panelEl) {
        this.panelEl.style.display = 'flex';
        this.positionPanel();
      }
      document.addEventListener('pointerdown', this.onDocPointerDown, true);
    } else if (this.panelEl) {
      this.panelEl.style.display = 'none';
      document.removeEventListener('pointerdown', this.onDocPointerDown, true);
    }
    this.onOpenChanged?.(open);
    this.reportBounds();
  }

  // 文档级点击监听:点击落在福袋按钮或面板内则忽略,落在其他区域则收起面板
  private onDocPointerDown = (e: PointerEvent): void => {
    if (!this.open) return;
    const t = e.target as Node | null;
    if (t && this.panelEl && this.panelEl.contains(t)) return;
    if (t && this.bagBtn && this.bagBtn.contains(t)) return;
    this.setOpen(false);
  };

  // 根据福袋位置自适应面板展开方向(上/下、左/右);
  // 桌面端窗口紧贴猫咪、可能比面板还小:此时面板整体缩放,
  // 并按"缩放后的可视区域"钳制在窗口内,避免被窗边缘裁掉无法喂食
  private positionPanel(): void {
    if (!this.panelEl) return;
    const w = Math.max(1, window.innerWidth);
    const h = Math.max(1, window.innerHeight);
    const pw = this.panelEl.offsetWidth || 190;
    const ph = this.panelEl.offsetHeight || 150;
    const px = this.disp?.x ?? this.pos.x;
    const py = this.disp?.y ?? this.pos.y;
    let above = py >= ph + 66;
    if (!above && py + 62 + ph > h - 4) {
      above = py > h / 2;
    }
    const alignRight = px + 54 - pw >= 4;
    // 窗口放不下完整面板时,整体等比缩放(网页视口很大时 scale=1 不受影响)
    const scale = Math.min(1, (w - 4) / pw, (h - 4) / ph);
    this.panelEl.style.transform = scale < 1 ? `scale(${scale})` : '';
    const sw = pw * scale;
    const sh = ph * scale;
    // 先在"视觉坐标系"里算期望位置并钳制到窗口内
    let vx = alignRight ? px + 54 - sw : px;
    let vy = above ? py - 8 - sh : py + 62;
    vx = Math.min(Math.max(2, vx), Math.max(2, w - sw - 2));
    vy = Math.min(Math.max(2, vy), Math.max(2, h - sh - 2));
    // 换算回布局坐标:面板的包含块是位于福袋处的 overlay,需用窗口坐标减福袋坐标;
    // transform-origin 锚在靠福袋的一侧
    const x = vx - px - (alignRight ? pw - sw : 0);
    const y = vy - py - (above ? ph - sh : 0);
    this.panelEl.style.top = `${y}px`;
    this.panelEl.style.bottom = 'auto';
    this.panelEl.style.left = `${x}px`;
    this.panelEl.style.right = 'auto';
    this.panelEl.style.transformOrigin = `${above ? 'bottom' : 'top'} ${alignRight ? 'right' : 'left'}`;
  }

  // 创建零食面板 DOM(统计行与喂食/吃糖按钮)
  private ensurePanel(): void {
    if (this.panelEl || !this.overlay) return;
    const panel = document.createElement('div');
    panel.className = 'snack-bag-panel';
    panel.style.pointerEvents = 'auto';

    const stats = document.createElement('div');
    stats.className = 'snack-stats';
    panel.appendChild(stats);
    this.statsEl = stats;

    const items: Array<{ kind: SnackKind; icon: string; label: string }> = [
      { kind: 'food', icon: CATFOOD_SVG, label: '喂猫粮' },
      { kind: 'candy', icon: LOLLIPOP_SVG, label: '棒棒糖' },
    ];
    for (const it of items) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'snack-item';
      const emoji = document.createElement('span');
      emoji.className = 'snack-emoji';
      emoji.innerHTML = it.icon;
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

  // 更新今日打字与零食库存数据并刷新显示
  public setStats(stats: { today: number; candy: number; food: number }): void {
    this.stats = stats;
    this.renderStats();
    this.reportBounds();
  }

  // 让猫咪说一句话(气泡+可选语音)
  public say(text: string): void {
    this.showSay(text);
  }

  // 把统计数据渲染到面板文本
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

  // 执行喂食:触发喂食回调;面板保持打开,再次点击福袋才收起
  private feed(kind: SnackKind): void {
    this.onFeedRequest?.(kind);
  }

  // 创建/复用说话气泡元素并播放飘字动画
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

  // 把说话气泡定位到猫咪头部(耳机麦克风)位置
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

  // 节流上报福袋可点击区域
  private scheduleReportBounds(): void {
    if (this.boundsRaf) return;
    this.boundsRaf = requestAnimationFrame(() => {
      this.boundsRaf = 0;
      this.reportBounds();
    });
  }

  // 向 Rust 上报福袋/面板区域用于窗口点击穿透白名单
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
