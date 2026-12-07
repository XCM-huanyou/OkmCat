// 创作者: SUYUHUAN
// 创作灵感: 一次孤独时光的理解
// 联系方式: 18928465260@163.com

// OkmCat 网站全局桌宠入口 (v2: 3D/2D 双引擎 + 右键设置菜单)
// 以嵌入式方式挂载到任意网页右下角: 跟随页面键鼠互动, 可拖拽换位, 可关闭(记住选择)
import { OkmCatEngine } from './catEngine';
import { BUILTIN_WEB_CATS } from '../website/src/builtinCats';
import { tintedCatIcon } from './catAvatar';
import { catAudio } from './audio';
import { keyboardEventToVk } from '../website/src/webKeyMap';
import type { CollarColorId, OkmCatEngine3D } from './catEngine3d';
import type { CatSkinConfig } from './catSkins';

type RenderMode = '3d' | '2d';

interface EngineLike {
  showKeyBubbles: boolean;
  setRenderScale(scale: number): void;
  resize(): void;
  start(): void;
  stop(): void;
  onKeyDown(vk: number, repeat: boolean): void;
  onKeyUp(vk: number): void;
  onWindowCursor(relX: number, relY: number, overCat: boolean): void;
  onMouseDown(btn: string): void;
  onMouseUp(btn: string): void;
}

interface OkmCatWindow extends Window {
  __okmcatMounted?: boolean;
  okmcatLoggedIn?: number;
}

const w = window as OkmCatWindow;
// 全局工具: 按皮肤id生成染色头像(后台用户详情卡等外部页面使用)
(w as OkmCatWindow & { okmcatSkinAvatarFor?: (id: string) => Promise<string> }).okmcatSkinAvatarFor =
  (id: string) => {
    const sk = BUILTIN_WEB_CATS.find((c) => c.id === id) ?? BUILTIN_WEB_CATS[0];
    return tintedCatIcon(sk.furColor || '#42a4f4');
  };
if (!w.__okmcatMounted) {
  w.__okmcatMounted = true;
  if (localStorage.getItem('okmcat_hidden')) {
    mountRestoreButton();
  } else {
    boot();
  }
}

// 被用户关闭后保留一个小召唤钮: 可全页拖动换位(记忆位置), 点击恢复桌宠
function mountRestoreButton(): void {
  // 能量环动画(只注入一次)
  if (!document.getElementById('okm-ring-style')) {
    const st = document.createElement('style');
    st.id = 'okm-ring-style';
    st.textContent = '@keyframes okmRingSpin{to{transform:rotate(360deg)}}';
    (document.head || document.documentElement).appendChild(st);
  }
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.title = '召唤 OK猫（可拖动）';
  btn.style.cssText =
    'position:fixed;right:12px;bottom:12px;z-index:99990;width:58px;height:58px;border-radius:50%;' +
    'border:none;background:transparent;font-size:16px;line-height:1;' +
    'cursor:grab;padding:0;' +
    'opacity:.9;transition:opacity .15s,transform .15s;touch-action:none;';
  // 皮肤色旋转能量环
  const ring = document.createElement('span');
  ring.style.cssText =
    'position:absolute;inset:-3px;border-radius:50%;pointer-events:none;' +
    'background:conic-gradient(from 0deg,var(--ok-a1,#42a4f4),var(--ok-a2,#7c5cff),transparent 65%,var(--ok-a1,#42a4f4));' +
    'animation:okmRingSpin 5s linear infinite;filter:drop-shadow(0 0 6px rgba(66,164,244,.45));';
  btn.appendChild(ring);
  const img = document.createElement('img');
  img.src = '/okmcat/icon.png';
  img.alt = '召唤 OK猫';
  img.draggable = false;
  img.style.cssText =
    'position:relative;z-index:1;width:100%;height:100%;object-fit:cover;display:block;pointer-events:none;' +
    'border-radius:50%;background:rgba(255,255,255,.92);box-shadow:0 2px 10px rgba(0,0,0,.18);';
  btn.appendChild(img);
  // 头像跟随所选猫外观染色
  try {
    const skinId = localStorage.getItem('okmcat_skin') || BUILTIN_WEB_CATS[0].id;
    const sk = BUILTIN_WEB_CATS.find((c) => c.id === skinId) ?? BUILTIN_WEB_CATS[0];
    void tintedCatIcon(sk.furColor || '#42a4f4').then((url) => {
      img.src = url;
    });
  } catch { /* ignore */ }

  // 恢复上次拖动位置
  try {
    const p = JSON.parse(localStorage.getItem('okmcat_btn_pos') || 'null');
    if (p && typeof p.left === 'number' && typeof p.top === 'number') {
      btn.style.left = `${Math.max(0, Math.min(window.innerWidth - 58, p.left))}px`;
      btn.style.top = `${Math.max(0, Math.min(window.innerHeight - 58, p.top))}px`;
      btn.style.right = 'auto';
      btn.style.bottom = 'auto';
    }
  } catch { /* ignore */ }

  // 拖动换位(拖动后不触发点击)
  let dragging = false;
  let moved = false;
  let sx = 0;
  let sy = 0;
  let sl = 0;
  let stp = 0;
  btn.addEventListener('pointerdown', (e) => {
    dragging = true;
    moved = false;
    const r = btn.getBoundingClientRect();
    sx = e.clientX;
    sy = e.clientY;
    sl = r.left;
    stp = r.top;
    btn.setPointerCapture(e.pointerId);
    btn.style.cursor = 'grabbing';
  });
  btn.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    const dx = e.clientX - sx;
    const dy = e.clientY - sy;
    if (Math.abs(dx) + Math.abs(dy) > 4) moved = true;
    if (!moved) return;
    btn.style.left = `${Math.max(0, Math.min(window.innerWidth - 58, sl + dx))}px`;
    btn.style.top = `${Math.max(0, Math.min(window.innerHeight - 58, stp + dy))}px`;
    btn.style.right = 'auto';
    btn.style.bottom = 'auto';
  });
  const endDrag = (): void => {
    if (dragging && moved) {
      localStorage.setItem(
        'okmcat_btn_pos',
        JSON.stringify({ left: parseFloat(btn.style.left) || 0, top: parseFloat(btn.style.top) || 0 }),
      );
    }
    dragging = false;
    btn.style.cursor = 'grab';
  };
  btn.addEventListener('pointerup', endDrag);
  btn.addEventListener('pointercancel', endDrag);

  btn.addEventListener('pointerenter', () => {
    btn.style.opacity = '1';
    btn.style.transform = 'scale(1.08)';
  });
  btn.addEventListener('pointerleave', () => {
    btn.style.opacity = '.85';
    btn.style.transform = 'scale(1)';
  });
  btn.addEventListener('click', (e) => {
    if (moved) {
      e.preventDefault();
      e.stopPropagation();
      moved = false;
      return;
    }
    localStorage.removeItem('okmcat_hidden');
    btn.remove();
    boot();
  });
  (document.body || document.documentElement).appendChild(btn);
}

// 检测浏览器是否支持 WebGL
function webglAvailable(): boolean {
  try {
    const c = document.createElement('canvas');
    return Boolean(c.getContext('webgl2') || c.getContext('webgl'));
  } catch {
    return false;
  }
}

// 网页版桌宠启动:创建引擎、菜单与交互监听
function boot(): void {
  // ---- 状态(持久化) ----
  const savedCollar = localStorage.getItem('okmcat_collar');
  const settings = {
    mode: (localStorage.getItem('okmcat_mode') === '2d' ? '2d' : '3d') as RenderMode,
    skinId: localStorage.getItem('okmcat_skin') || BUILTIN_WEB_CATS[0].id,
    scale: Number(localStorage.getItem('okmcat_scale')) || 1,
    collar: (['none', 'red', 'blue', 'pink', 'green'].includes(savedCollar || '') ? savedCollar : 'red') as CollarColorId,
    headphones: localStorage.getItem('okmcat_hp') !== '0',
  };
  if (settings.mode === '3d' && !webglAvailable()) settings.mode = '2d';
  settings.scale = Math.min(1.4, Math.max(0.5, settings.scale));
  const skin = (): CatSkinConfig =>
    BUILTIN_WEB_CATS.find((c) => c.id === settings.skinId) ?? BUILTIN_WEB_CATS[0];

  // ---- DOM ----
  const root = document.createElement('div');
  root.id = 'okmcat-root';
  root.style.cssText =
    'position:fixed;right:16px;bottom:16px;z-index:99990;pointer-events:none;' +
    'font-family:inherit;-webkit-user-select:none;user-select:none;';

  const canvas = document.createElement('canvas');
  canvas.id = 'pet-canvas';
  const canvas3d = document.createElement('canvas');
  canvas3d.id = 'pet-canvas-3d';
  const baseCanvasCss =
    'display:block;width:100%;height:100%;background:transparent;pointer-events:auto;' +
    'cursor:grab;touch-action:none;';
  canvas.style.cssText = baseCanvasCss;
  canvas3d.style.cssText = baseCanvasCss;

  const closeBtn = document.createElement('button');
  closeBtn.type = 'button';
  closeBtn.title = '隐藏 OK猫';
  closeBtn.textContent = '×';
  closeBtn.style.cssText =
    'position:absolute;top:-10px;left:-10px;width:22px;height:22px;border-radius:50%;' +
    'border:1px solid rgba(0,0,0,.15);background:rgba(255,255,255,.92);color:#333;' +
    'font-size:14px;line-height:20px;text-align:center;padding:0;cursor:pointer;' +
    'display:none;box-shadow:0 2px 8px rgba(0,0,0,.15);z-index:2;pointer-events:auto;';

  root.appendChild(canvas);
  root.appendChild(canvas3d);
  root.appendChild(closeBtn);
  (document.body || document.documentElement).appendChild(root);

  const applySize = (): void => {
    const base = window.innerWidth < 768 ? 0.55 : 0.66;
    const k = base * settings.scale;
    root.style.width = `${Math.round(420 * k)}px`;
    root.style.height = `${Math.round(440 * k)}px`;
  };

  // ---- 引擎管理 ----
  let engine2d: OkmCatEngine | null = null;
  let engine3d: OkmCatEngine3D | null = null;
  let loading3d: Promise<void> | null = null;
  let active: EngineLike | null = null;

  let menuAccent = '#42a4f4';
  const KB_BODY_THEME: Record<string, { deep: string; tint: string }> = {
    tuxedo: { deep: '#23262c', tint: '#7d838f' },
    siamese: { deep: '#4a382c', tint: '#f3eadb' },
  };
  const applySkin = (): void => {
    const c = skin();
    engine2d?.setCatAppearance(c.id, c);
    engine3d?.setCatSkin(c);
    engine3d?.setCollar(settings.collar);
    engine3d?.setHeadphones(settings.headphones);
    // 键盘机身颜色跟随所选猫(与桌面端一致的推导)
    const kbBody = KB_BODY_THEME[c.id];
    const kbDeep = kbBody?.deep || c.accentSideColor || c.accentColor || '#1b62b8';
    const kbTint = kbBody?.tint || c.accentColor || '#2f8de8';
    engine3d?.setKeyboardTheme(kbDeep, kbTint);
    menuAccent = c.accentColor || '#42a4f4';
    // 全站主题色联动: 通知页面当前皮肤(okskin.css 按 data-okskin 切换 --ok-a1/--ok-a2)
    try {
      document.documentElement.setAttribute('data-okskin', c.id);
      window.dispatchEvent(new CustomEvent('okmcat-skin', { detail: c.id }));
    } catch { /* ignore */ }
    // 皮肤染色头像: 页面头像(角色卡/侧栏)跟随所选外观
    void tintedCatIcon(c.furColor || '#42a4f4').then((url) => {
      (w as OkmCatWindow & { okmcatSkinAvatar?: string }).okmcatSkinAvatar = url;
      try {
        window.dispatchEvent(new CustomEvent('okmcat-avatar', { detail: url }));
      } catch { /* ignore */ }
    });
  };
  const applyScale = (): void => {
    active?.setRenderScale(settings.scale);
  };

  const start2d = (): void => {
    if (!engine2d) {
      engine2d = new OkmCatEngine(canvas, { embedded: true });
      engine2d.setKeyboardConfig('65', 'cat');
    }
    active = engine2d;
    canvas.classList.remove('hidden');
    canvas3d.style.display = 'none';
    canvas.style.display = 'block';
    applySkin();
    applyScale();
    engine2d.resize();
    engine2d.start();
  };

  const start3d = (): Promise<void> => {
    if (engine3d) {
      active = engine3d;
      canvas.style.display = 'none';
      canvas3d.style.display = 'block';
      applySkin();
      applyScale();
      engine3d.resize();
      engine3d.start();
      return Promise.resolve();
    }
    if (!loading3d) {
      loading3d = import('./catEngine3d')
        .then(({ OkmCatEngine3D }) => {
          engine3d = new OkmCatEngine3D(canvas3d, { embedded: true });
          engine3d.setKeyboardConfig('65', 'cat');
          loading3d = null;
          if (settings.mode === '3d') {
            active = engine3d;
            canvas.style.display = 'none';
            canvas3d.style.display = 'block';
            applySkin();
            applyScale();
            engine3d.resize();
            engine3d.start();
          }
        })
        .catch(() => {
          loading3d = null;
          settings.mode = '2d';
          localStorage.setItem('okmcat_mode', '2d');
          start2d();
        });
    }
    return loading3d;
  };

  const switchMode = (mode: RenderMode): void => {
    if (mode === settings.mode && active) return;
    active?.stop();
    active = null;
    settings.mode = mode;
    localStorage.setItem('okmcat_mode', mode);
    saveCfg();
    if (mode === '3d') {
      canvas.style.display = 'none';
      canvas3d.style.display = 'block';
      void start3d();
    } else {
      start2d();
    }
    refreshMenu();
  };

  applySize();
  catAudio.setEnabled(false);
  if (settings.mode === '3d') {
    canvas.style.display = 'none';
    void start3d();
  } else {
    start2d();
  }

  // 恢复上次拖拽位置(钳制在当前视口内, 防止窗口变小后猫被丢到屏幕外)
  try {
    const pos = JSON.parse(localStorage.getItem('okmcat_pos') || 'null');
    if (pos && typeof pos.right === 'number' && typeof pos.bottom === 'number') {
      const maxR = Math.max(0, window.innerWidth - 90);
      const maxB = Math.max(0, window.innerHeight - 90);
      root.style.right = `${Math.max(0, Math.min(maxR, pos.right))}px`;
      root.style.bottom = `${Math.max(0, Math.min(maxB, pos.bottom))}px`;
    }
  } catch {
    /* ignore */
  }

  // ---- 右键设置菜单 ----
  const menu = document.createElement('div');
  menu.style.cssText =
    'position:fixed;min-width:216px;max-width:252px;padding:10px;border-radius:16px;' +
    'background:linear-gradient(165deg,rgba(17,26,40,.97),rgba(9,14,23,.97));' +
    'border:1px solid rgba(66,164,244,.32);' +
    'box-shadow:0 24px 60px rgba(0,0,0,.6),inset 0 0 40px rgba(66,164,244,.05);' +
    'color:#e8f1fa;font-size:12.5px;z-index:100000;display:none;' +
    'backdrop-filter:blur(16px);-webkit-backdrop-filter:blur(16px);pointer-events:auto;' +
    'font-family:ui-sans-serif,system-ui,sans-serif;letter-spacing:.02em;';
  root.appendChild(menu);

  const menuRow = (label: string): HTMLDivElement => {
    const row = document.createElement('div');
    row.style.cssText =
      'display:flex;align-items:center;justify-content:space-between;gap:10px;' +
      'padding:8px 4px;border-top:1px solid rgba(140,180,220,.1);margin-top:2px;';
    if (!menu.firstChild) row.style.borderTop = 'none';
    const span = document.createElement('span');
    span.textContent = label;
    span.style.cssText =
      'flex-shrink:0;font-size:11px;font-weight:700;letter-spacing:.14em;' +
      'color:#7fb8e8;text-transform:uppercase;';
    row.appendChild(span);
    menu.appendChild(row);
    return row;
  };

  /* ===== 高级感 SVG 图标 ===== */
  const svgIcon = (paths: string, size = 13): string =>
    `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="display:block">${paths}</svg>`;
  const ICONS = {
    cube: svgIcon('<path d="M12 2l8 4.5v11L12 22l-8-4.5v-11z"/><path d="M12 22V12M12 12L4 6.5M12 12l8-5.5"/>'),
    flat: svgIcon('<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 10h18M8 14h8"/>'),
    hpOn: svgIcon('<path d="M4 15v-3a8 8 0 0 1 16 0v3"/><rect x="3" y="14" width="4" height="7" rx="1.6"/><rect x="17" y="14" width="4" height="7" rx="1.6"/>'),
    hpOff: svgIcon('<path d="M4 15v-3a8 8 0 0 1 16 0v3"/><rect x="3" y="14" width="4" height="7" rx="1.6"/><rect x="17" y="14" width="4" height="7" rx="1.6"/><path d="M3 3l18 18"/>'),
    hide: svgIcon('<path d="M3 3l18 18"/><path d="M10.7 5.2A10 10 0 0 1 12 5c7 0 10 7 10 7a17.5 17.5 0 0 1-2.8 3.9M6.7 6.7A16.5 16.5 0 0 0 2 12s3 7 10 7a9.8 9.8 0 0 0 4.3-1"/>'),
  };
  const catIcon = (fur: string): string =>
    `<svg width="14" height="14" viewBox="0 0 24 24" style="display:block"><path fill="${fur}" d="M4 4l3.5 4A8 8 0 0 1 12 7a8 8 0 0 1 4.5 1L20 4v8a8 8 0 0 1-8 8 8 8 0 0 1-8-8z"/><path d="M8.5 13.5q1.2-1.6 2.4 0M13.1 13.5q1.2-1.6 2.4 0" stroke="#fff" stroke-width="1.4" fill="none" stroke-linecap="round"/></svg>`;
  const ringIcon = (color: string): string =>
    `<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="3.2" style="display:block"><circle cx="12" cy="12" r="8"/></svg>`;
  const COLLAR_HEX: Record<string, string> = { none: '', red: '#ff5f6b', blue: '#42a4f4', pink: '#ff7bac', green: '#34c77b' };
  const FEED_ICONS = {
    candy: svgIcon('<circle cx="9" cy="9" r="5.5"/><path d="M13 13l8 8M6.5 6.5l5 5"/>'),
    bowl: svgIcon('<path d="M4 12h16a8 8 0 0 1-16 0z"/><path d="M9 12c0-2 1.3-3.5 3-3.5S15 10 15 12M12 8.5V6"/>'),
  };
  const petToast = (text: string): void => {
    let el = root.querySelector('.okm-pet-toast') as HTMLDivElement | null;
    if (!el) {
      el = document.createElement('div');
      el.className = 'okm-pet-toast';
      el.style.cssText =
        'position:fixed;left:50%;bottom:120px;transform:translateX(-50%);z-index:100001;' +
        'padding:8px 20px;border-radius:999px;font-size:13px;pointer-events:none;' +
        'background:rgba(15,23,34,.95);border:1px solid rgba(66,164,244,.5);color:#eaf4ff;' +
        'box-shadow:0 10px 30px rgba(0,0,0,.4);transition:opacity .3s;';
      (document.body || document.documentElement).appendChild(el);
    }
    el.textContent = text;
    el.style.opacity = '1';
    window.clearTimeout((el as unknown as { _t?: number })._t);
    (el as unknown as { _t?: number })._t = window.setTimeout(() => { if (el) el.style.opacity = '0'; }, 2200);
  };
  const doFeed = (kind: 'candy' | 'food', msg: string): void => {
    if (!w.okmcatLoggedIn) { loginMask.style.display = 'flex'; return; }
    if (!okmNonce) { petToast('登录状态获取中，请稍候再试'); return; }
    const body = `action=stat&k=${kind}&n=1&nonce=${encodeURIComponent(okmNonce)}`;
    fetch('/okmcat/api.php', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body })
      .then((r) => r.json())
      .then((d) => { if (d && d.ok) petToast(msg); })
      .catch(() => {});
    active?.onMouseDown('left');
    window.setTimeout(() => active?.onMouseUp('left'), 160);
  };

  const pill = (label: string, onclick: () => void, isActive: () => boolean, icon?: string): HTMLButtonElement => {
    const b = document.createElement('button');
    b.type = 'button';
    b.innerHTML = (icon ? `<span style="display:inline-flex;align-items:center">${icon}</span>` : '') + `<span>${label}</span>`;
    b.style.cssText = 'display:inline-flex;align-items:center;gap:6px;';
    const paint = (): void => {
      const on = isActive();
      b.style.cssText =
        'display:inline-flex;align-items:center;gap:6px;white-space:nowrap;cursor:pointer;' +
        'padding:5px 11px;font-size:12px;border-radius:9px;font-family:inherit;letter-spacing:.02em;' +
        'transition:all .16s;' +
        (on
          ? `background:linear-gradient(90deg,${menuAccent}d9,${menuAccent}a8);border:1px solid ${menuAccent};color:#fff;box-shadow:0 4px 14px ${menuAccent}66,inset 0 1px 0 rgba(255,255,255,.25);`
          : 'background:rgba(255,255,255,.05);border:1px solid rgba(140,180,220,.22);color:#c9d8e8;');
    };
    paint();
    b.addEventListener('mouseenter', () => {
      if (!isActive()) {
        b.style.borderColor = 'rgba(66,164,244,.6)';
        b.style.color = '#fff';
        b.style.background = 'rgba(66,164,244,.14)';
      }
    });
    b.addEventListener('mouseleave', () => paint());
    b.addEventListener('click', () => {
      onclick();
      menu.querySelectorAll('button').forEach(() => paint());
      refreshMenu();
    });
    return b;
  };

  const buildMenu = (): void => {
    menu.innerHTML = '';

    const modeRow = menuRow('渲染模式');
    const modeWrap = document.createElement('div');
    modeWrap.style.cssText = 'display:flex;gap:6px;';
    modeWrap.appendChild(pill('3D', () => switchMode('3d'), () => settings.mode === '3d', ICONS.cube));
    modeWrap.appendChild(pill('2D', () => switchMode('2d'), () => settings.mode === '2d', ICONS.flat));
    modeRow.appendChild(modeWrap);

    const skinRow = menuRow('外观');
    const skinWrap = document.createElement('div');
    skinWrap.style.cssText = 'display:flex;flex-wrap:wrap;gap:4px;justify-content:flex-end;max-width:150px;';
    for (const c of BUILTIN_WEB_CATS) {
      skinWrap.appendChild(
        pill(c.name, () => {
          settings.skinId = c.id;
          localStorage.setItem('okmcat_skin', c.id);
          applySkin();
          saveCfg();
        }, () => settings.skinId === c.id),
      );
    }
    skinRow.appendChild(skinWrap);

    const collarRow = menuRow('项圈');
    const collarWrap = document.createElement('div');
    collarWrap.style.cssText = 'display:flex;flex-wrap:wrap;gap:4px;justify-content:flex-end;max-width:150px;';
    const collarOptions: Array<[string, CollarColorId]> = [
      ['无', 'none'],
      ['红', 'red'],
      ['蓝', 'blue'],
      ['粉', 'pink'],
      ['绿', 'green'],
    ];
    for (const [label, id] of collarOptions) {
      collarWrap.appendChild(
        pill(label, () => {
          settings.collar = id;
          localStorage.setItem('okmcat_collar', id);
          engine3d?.setCollar(id);
          saveCfg();
        }, () => settings.collar === id, COLLAR_HEX[id] ? ringIcon(COLLAR_HEX[id]) : undefined),
      );
    }
    collarRow.appendChild(collarWrap);

    const hpRow = menuRow('耳机');
    const hpWrap = document.createElement('div');
    hpWrap.style.cssText = 'display:flex;gap:6px;';
    hpWrap.appendChild(
      pill('戴上', () => {
        settings.headphones = true;
        localStorage.setItem('okmcat_hp', '1');
        engine3d?.setHeadphones(true);
        saveCfg();
      }, () => settings.headphones, ICONS.hpOn),
    );
    hpWrap.appendChild(
      pill('摘下', () => {
        settings.headphones = false;
        localStorage.setItem('okmcat_hp', '0');
        engine3d?.setHeadphones(false);
        saveCfg();
      }, () => !settings.headphones, ICONS.hpOff),
    );
    hpRow.appendChild(hpWrap);

    const feedRow = menuRow('喂食');
    const feedWrap = document.createElement('div');
    feedWrap.style.cssText = 'display:flex;gap:6px;';
    feedWrap.appendChild(pill('棒棒糖', () => doFeed('candy', '🍭 棒棒糖 +1，猫咪超开心！'), () => false, FEED_ICONS.candy));
    feedWrap.appendChild(pill('猫粮', () => doFeed('food', '🍚 猫粮 +1，干饭猫上线！'), () => false, FEED_ICONS.bowl));
    feedRow.appendChild(feedWrap);

    const scaleRow = menuRow('大小');
    const scaleWrap = document.createElement('div');
    scaleWrap.style.cssText = 'display:flex;gap:6px;align-items:center;';
    scaleWrap.appendChild(
      pill('－', () => {
        settings.scale = Math.max(0.5, settings.scale - 0.1);
        localStorage.setItem('okmcat_scale', String(settings.scale));
        saveCfg();
        applySize();
        applyScale();
        active?.resize();
      }, () => false),
    );
    const scaleLabel = document.createElement('span');
    scaleLabel.style.cssText = 'min-width:36px;text-align:center;';
    scaleLabel.textContent = `${Math.round(settings.scale * 100)}%`;
    scaleWrap.appendChild(scaleLabel);
    scaleWrap.appendChild(
      pill('＋', () => {
        settings.scale = Math.min(1.4, settings.scale + 0.1);
        localStorage.setItem('okmcat_scale', String(settings.scale));
        saveCfg();
        applySize();
        applyScale();
        active?.resize();
      }, () => false),
    );
    scaleRow.appendChild(scaleWrap);

    const actRow = menuRow('操作');
    const actWrap = document.createElement('div');
    actWrap.style.cssText = 'display:flex;gap:6px;';
    actWrap.appendChild(
      pill('隐藏', () => {
        localStorage.setItem('okmcat_hidden', '1');
        active?.stop();
        root.remove();
        mountRestoreButton();
      }, () => false, ICONS.hide),
    );
    actRow.appendChild(actWrap);
  };

  const refreshMenu = (): void => {
    buildMenu();
  };

  // 未登录遮罩: 右键菜单上盖锁定层, 点击去登录
  const loginMask = document.createElement('div');
  loginMask.style.cssText =
    'position:absolute;inset:6px;z-index:6;border-radius:10px;' +
    'background:rgba(12,18,28,.78);backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px);' +
    'display:none;flex-direction:column;align-items:center;justify-content:center;gap:10px;color:#f3f4f6;';
  const lockIcon = document.createElement('div');
  lockIcon.textContent = '🔒';
  lockIcon.style.cssText = 'font-size:22px;';
  const maskText = document.createElement('div');
  maskText.textContent = '登录后可用右键设置';
  maskText.style.cssText = 'font-size:12.5px;opacity:.85;';
  const loginBtn = document.createElement('button');
  loginBtn.type = 'button';
  loginBtn.textContent = '前往登录';
  loginBtn.style.cssText =
    'padding:6px 20px;border:none;border-radius:999px;cursor:pointer;' +
    'background:linear-gradient(90deg,#42a4f4,#2f86dd);color:#fff;font-size:12.5px;font-weight:600;' +
    'box-shadow:0 6px 16px rgba(44,154,226,.4);';
  loginBtn.addEventListener('click', () => {
    window.location.href = '/login/';
  });
  loginMask.appendChild(lockIcon);
  loginMask.appendChild(maskText);
  loginMask.appendChild(loginBtn);
  menu.appendChild(loginMask);

  const openMenu = (x: number, y: number): void => {
    refreshMenu();
    menu.style.display = 'block';
    const rect = menu.getBoundingClientRect();
    menu.style.left = `${Math.min(x, window.innerWidth - rect.width - 8)}px`;
    menu.style.top = `${Math.min(y, window.innerHeight - rect.height - 8)}px`;
    loginMask.style.display = w.okmcatLoggedIn ? 'none' : 'flex';
  };
  const closeMenu = (): void => {
    menu.style.display = 'none';
  };

  buildMenu();
  const onContext = (e: MouseEvent): void => {
    e.preventDefault();
    openMenu(e.clientX, e.clientY);
  };
  canvas.addEventListener('contextmenu', onContext);
  canvas3d.addEventListener('contextmenu', onContext);
  window.addEventListener('click', (e) => {
    if (menu.style.display === 'block' && !menu.contains(e.target as Node)) closeMenu();
  });
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeMenu();
  });
  // 触屏长按唤出菜单
  let pressTimer: number | null = null;
  const pressStart = (e: PointerEvent): void => {
    if (e.pointerType !== 'touch') return;
    pressTimer = window.setTimeout(() => openMenu(e.clientX, e.clientY), 550);
  };
  const pressEnd = (): void => {
    if (pressTimer !== null) {
      window.clearTimeout(pressTimer);
      pressTimer = null;
    }
  };
  canvas.addEventListener('pointerdown', pressStart);
  canvas.addEventListener('pointerup', pressEnd);
  canvas.addEventListener('pointercancel', pressEnd);
  canvas3d.addEventListener('pointerdown', pressStart);
  canvas3d.addEventListener('pointerup', pressEnd);
  canvas3d.addEventListener('pointercancel', pressEnd);

  // ---- 关闭钮 ----
  root.addEventListener('pointerenter', () => (closeBtn.style.display = 'block'));
  root.addEventListener('pointerleave', () => (closeBtn.style.display = 'none'));
  closeBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    localStorage.setItem('okmcat_hidden', '1');
    active?.stop();
    root.remove();
    mountRestoreButton();
  });

  // ---- 拖拽换位 ----
  let dragging = false;
  let startX = 0;
  let startY = 0;
  let startRight = 0;
  let startBottom = 0;
  const dragTarget = (): HTMLCanvasElement => (settings.mode === '3d' ? canvas3d : canvas);
  const onDown = (e: PointerEvent): void => {
    if (e.pointerType === 'touch' && pressTimer !== null) return; // 长按手势让给菜单
    dragging = true;
    startX = e.clientX;
    startY = e.clientY;
    startRight = parseFloat(root.style.right) || 16;
    startBottom = parseFloat(root.style.bottom) || 16;
    dragTarget().setPointerCapture(e.pointerId);
    canvas.style.cursor = 'grabbing';
    canvas3d.style.cursor = 'grabbing';
  };
  const onMove = (e: PointerEvent): void => {
    if (!dragging) return;
    const right = Math.max(0, Math.min(Math.max(0, window.innerWidth - 90), startRight - (e.clientX - startX)));
    const bottom = Math.max(0, Math.min(Math.max(0, window.innerHeight - 90), startBottom - (e.clientY - startY)));
    root.style.right = `${right}px`;
    root.style.bottom = `${bottom}px`;
  };
  const onUp = (): void => {
    if (!dragging) return;
    dragging = false;
    canvas.style.cursor = 'grab';
    canvas3d.style.cursor = 'grab';
    localStorage.setItem(
      'okmcat_pos',
      JSON.stringify({ right: parseFloat(root.style.right) || 0, bottom: parseFloat(root.style.bottom) || 0 }),
    );
  };
  canvas.addEventListener('pointerdown', onDown);
  canvas.addEventListener('pointermove', onMove);
  canvas.addEventListener('pointerup', onUp);
  canvas.addEventListener('pointercancel', onUp);
  canvas3d.addEventListener('pointerdown', onDown);
  canvas3d.addEventListener('pointermove', onMove);
  canvas3d.addEventListener('pointerup', onUp);
  canvas3d.addEventListener('pointercancel', onUp);

  // 点击猫: 爪子拍打
  const onTap = (): void => {
    if (dragging) return;
    active?.onMouseDown('left');
    window.setTimeout(() => active?.onMouseUp('left'), 120);
  };
  canvas.addEventListener('click', onTap);
  canvas3d.addEventListener('click', onTap);

  // ---- 奉献统计: 打字计数(每30s/页面隐藏时上报) ----
  let pendingTypes = 0;
  let okmNonce = '';
  fetch('/okmcat/auth.php', { cache: 'no-store' })
    .then((r) => r.json())
    .then((d) => {
      if (d && d.logged_in) {
        okmNonce = d.nonce || '';
        // 服务端装扮配置(跟账号走): 覆盖本地
        fetch('/okmcat/api.php?action=getcfg')
          .then((r2) => r2.json())
          .then((dc) => {
            if (!dc || !dc.ok || !dc.cfg) return;
            const c = dc.cfg;
            settings.skinId = c.skin || settings.skinId;
            settings.collar = c.collar || settings.collar;
            settings.headphones = +c.hp !== 0;
            settings.scale = Math.min(1.4, Math.max(0.5, parseFloat(c.scale) || 1));
            try {
              localStorage.setItem('okmcat_skin', settings.skinId);
              localStorage.setItem('okmcat_collar', settings.collar);
              localStorage.setItem('okmcat_hp', settings.headphones ? '1' : '0');
              localStorage.setItem('okmcat_scale', String(settings.scale));
            } catch { /* ignore */ }
            applySkin();
            applySize();
            active?.resize();
            if (c.mode && c.mode !== settings.mode) switchMode(c.mode);
            else refreshMenu();
          })
          .catch(() => {});
      }
    })
    .catch(() => {});
  const flushTypes = (): void => {
    if (!pendingTypes || !w.okmcatLoggedIn || !okmNonce) return;
    const n = pendingTypes;
    pendingTypes = 0;
    const body = `action=stat&k=type&n=${n}&nonce=${encodeURIComponent(okmNonce)}`;
    const blob = new Blob([body], { type: 'application/x-www-form-urlencoded' });
    if (navigator.sendBeacon && navigator.sendBeacon('/okmcat/api.php', blob)) return;
    fetch('/okmcat/api.php', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body, keepalive: true }).catch(() => {});
  };
  window.setInterval(flushTypes, 30000);
  window.addEventListener('pagehide', flushTypes);

  // 装扮变更同步到账号(防抖)
  let cfgTimer: number | null = null;
  const saveCfg = (): void => {
    if (!w.okmcatLoggedIn || !okmNonce) return;
    if (cfgTimer !== null) window.clearTimeout(cfgTimer);
    cfgTimer = window.setTimeout(() => {
      const body =
        `action=savecfg&nonce=${encodeURIComponent(okmNonce)}` +
        `&skin=${encodeURIComponent(settings.skinId)}&collar=${encodeURIComponent(settings.collar)}` +
        `&hp=${settings.headphones ? 1 : 0}&scale=${settings.scale}&mode=${settings.mode}`;
      fetch('/okmcat/api.php', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body }).catch(() => {});
    }, 800);
  };

  // ---- 键盘互动: 全站按键驱动猫咪弹钢琴 ----
  window.addEventListener('keydown', (e) => {
    const vk = keyboardEventToVk(e);
    if (vk !== null) {
      active?.onKeyDown(vk, e.repeat);
      if (!e.repeat) pendingTypes++;
    }
  });
  window.addEventListener('keyup', (e) => {
    const vk = keyboardEventToVk(e);
    if (vk !== null) active?.onKeyUp(vk);
  });

  // 鼠标注视: 猫的目光跟随全站光标
  window.addEventListener(
    'mousemove',
    (e) => {
      if (!active) return;
      const nx = e.clientX / Math.max(1, window.innerWidth);
      const ny = e.clientY / Math.max(1, window.innerHeight);
      const rect = root.getBoundingClientRect();
      const cx = (rect.left + rect.width / 2) / Math.max(1, window.innerWidth);
      const cy = (rect.top + rect.height / 2) / Math.max(1, window.innerHeight);
      const rx = Math.max(rect.width / window.innerWidth, 0.001);
      const ry = Math.max(rect.height / window.innerHeight, 0.001);
      const overCat = ((nx - cx) / rx) ** 2 + ((ny - cy) / ry) ** 2 <= 1;
      active.onWindowCursor(nx, ny, overCat);
    },
    { passive: true },
  );

  window.addEventListener('resize', () => {
    applySize();
    active?.resize();
  });
}
