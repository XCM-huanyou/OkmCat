// OkmCat 网站全局桌宠入口 (v2: 3D/2D 双引擎 + 右键设置菜单)
// 以嵌入式方式挂载到任意网页右下角: 跟随页面键鼠互动, 可拖拽换位, 可关闭(记住选择)
import { OkmCatEngine } from './catEngine';
import { BUILTIN_WEB_CATS } from '../website/src/builtinCats';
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
if (!w.__okmcatMounted) {
  w.__okmcatMounted = true;
  if (localStorage.getItem('okmcat_hidden')) {
    mountRestoreButton();
  } else {
    boot();
  }
}

// 被用户关闭后, 右下角保留一个小召唤钮, 点击恢复桌宠
function mountRestoreButton(): void {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.title = '召唤 OK猫';
  btn.style.cssText =
    'position:fixed;right:12px;bottom:12px;z-index:99990;width:44px;height:44px;border-radius:50%;' +
    'border:1px solid rgba(0,0,0,.12);background:rgba(255,255,255,.92);font-size:16px;line-height:1;' +
    'cursor:pointer;box-shadow:0 2px 10px rgba(0,0,0,.18);padding:0;overflow:hidden;' +
    'opacity:.8;transition:opacity .15s,transform .15s;';
  const img = document.createElement('img');
  img.src = '/okmcat/icon.png';
  img.alt = '召唤 OK猫';
  img.draggable = false;
  img.style.cssText = 'width:100%;height:100%;object-fit:cover;display:block;';
  btn.appendChild(img);
  btn.addEventListener('pointerenter', () => {
    btn.style.opacity = '1';
    btn.style.transform = 'scale(1.08)';
  });
  btn.addEventListener('pointerleave', () => {
    btn.style.opacity = '.8';
    btn.style.transform = 'scale(1)';
  });
  btn.addEventListener('click', () => {
    localStorage.removeItem('okmcat_hidden');
    btn.remove();
    boot();
  });
  (document.body || document.documentElement).appendChild(btn);
}

function webglAvailable(): boolean {
  try {
    const c = document.createElement('canvas');
    return Boolean(c.getContext('webgl2') || c.getContext('webgl'));
  } catch {
    return false;
  }
}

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

  const applySkin = (): void => {
    engine2d?.setCatAppearance(skin().id, skin());
    engine3d?.setCatSkin(skin());
    engine3d?.setCollar(settings.collar);
    engine3d?.setHeadphones(settings.headphones);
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

  // 恢复上次拖拽位置
  try {
    const pos = JSON.parse(localStorage.getItem('okmcat_pos') || 'null');
    if (pos && typeof pos.right === 'number' && typeof pos.bottom === 'number') {
      root.style.right = `${pos.right}px`;
      root.style.bottom = `${pos.bottom}px`;
    }
  } catch {
    /* ignore */
  }

  // ---- 右键设置菜单 ----
  const menu = document.createElement('div');
  menu.style.cssText =
    'position:fixed;min-width:200px;max-width:240px;padding:8px;border-radius:12px;' +
    'background:rgba(24,25,30,.94);border:1px solid rgba(255,255,255,.12);' +
    'box-shadow:0 12px 32px rgba(0,0,0,.45);color:#f3f4f6;font-size:12.5px;' +
    'z-index:100000;display:none;backdrop-filter:blur(10px);pointer-events:auto;';
  root.appendChild(menu);

  const menuRow = (label: string): HTMLDivElement => {
    const row = document.createElement('div');
    row.style.cssText = 'display:flex;align-items:center;justify-content:space-between;gap:8px;padding:4px 2px;';
    const span = document.createElement('span');
    span.textContent = label;
    span.style.cssText = 'opacity:.75;flex-shrink:0;';
    row.appendChild(span);
    menu.appendChild(row);
    return row;
  };

  const pill = (label: string, onclick: () => void, isActive: () => boolean): HTMLButtonElement => {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = label;
    const paint = (): void => {
      b.style.cssText =
        'border:1px solid rgba(255,255,255,.16);background:' +
        (isActive() ? 'rgba(66,164,244,.35)' : 'rgba(255,255,255,.06)') +
        ';color:#f3f4f6;border-radius:999px;padding:3px 10px;font-size:12px;cursor:pointer;white-space:nowrap;';
    };
    paint();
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
    modeWrap.appendChild(pill('✨ 3D', () => switchMode('3d'), () => settings.mode === '3d'));
    modeWrap.appendChild(pill('🎨 2D', () => switchMode('2d'), () => settings.mode === '2d'));
    modeRow.appendChild(modeWrap);

    const skinRow = menuRow('外观');
    const skinWrap = document.createElement('div');
    skinWrap.style.cssText = 'display:flex;flex-wrap:wrap;gap:4px;justify-content:flex-end;max-width:150px;';
    for (const c of BUILTIN_WEB_CATS) {
      skinWrap.appendChild(
        pill(`${c.emoji || ''}${c.name}`, () => {
          settings.skinId = c.id;
          localStorage.setItem('okmcat_skin', c.id);
          applySkin();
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
        }, () => settings.collar === id),
      );
    }
    collarRow.appendChild(collarWrap);

    const hpRow = menuRow('耳机');
    const hpWrap = document.createElement('div');
    hpWrap.style.cssText = 'display:flex;gap:6px;';
    hpWrap.appendChild(
      pill('🎧 戴上', () => {
        settings.headphones = true;
        localStorage.setItem('okmcat_hp', '1');
        engine3d?.setHeadphones(true);
      }, () => settings.headphones),
    );
    hpWrap.appendChild(
      pill('摘下', () => {
        settings.headphones = false;
        localStorage.setItem('okmcat_hp', '0');
        engine3d?.setHeadphones(false);
      }, () => !settings.headphones),
    );
    hpRow.appendChild(hpWrap);

    const scaleRow = menuRow('大小');
    const scaleWrap = document.createElement('div');
    scaleWrap.style.cssText = 'display:flex;gap:6px;align-items:center;';
    scaleWrap.appendChild(
      pill('－', () => {
        settings.scale = Math.max(0.5, settings.scale - 0.1);
        localStorage.setItem('okmcat_scale', String(settings.scale));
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
      }, () => false),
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
    const right = Math.max(0, startRight - (e.clientX - startX));
    const bottom = Math.max(0, startBottom - (e.clientY - startY));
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

  // ---- 键盘互动: 全站按键驱动猫咪弹钢琴 ----
  window.addEventListener('keydown', (e) => {
    const vk = keyboardEventToVk(e);
    if (vk !== null) active?.onKeyDown(vk, e.repeat);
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
