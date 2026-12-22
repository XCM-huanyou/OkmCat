// 创作者: SUYUHUAN
// 创作灵感: 一次孤独时光的理解
// 联系方式: 18928465260@163.com

import './style.css';
import { invoke as tauriInvoke } from '@tauri-apps/api/core';
import { listen as tauriListen, type EventCallback, type UnlistenFn } from '@tauri-apps/api/event';
import { getCurrentWindow } from '@tauri-apps/api/window';
import {
  DEFAULT_TAIL_KEY_IDS,
  OkmCatEngine,
  type KeyboardOrientation,
  type TailKeyMode,
} from './catEngine';
import { catAudio } from './audio';
import { catVoice } from './catVoice';
import { applyCatAvatar, currentCatIconColor } from './catAvatar';
import { pianoAudio } from './pianoAudio';
import { performanceMode } from './performanceMode';
import { praiseChat } from './praiseChat';
import { snackBag, randomFeedPhrase } from './snackBag';
import { typingRewards, type RewardEvent } from './typingRewards';
import { statReporter } from './statReporter';
import { applyAuthGate, getAuthStatus, renderAuthAccount, wireAuthAccountModule } from './authGate';
import { DEFAULT_BUILTIN_CATS, type CatSkinConfig } from './catSkins';
import {
  getKeyboardLayout,
  resolveKeyByVk,
  type KeyboardLayoutDef,
  type KeyboardLayoutId,
  type KeySpec,
} from './keyboardLayout';
import type { CollarColorId, OkmCatEngine3D } from './catEngine3d';

const isTauriRuntime = '__TAURI_INTERNALS__' in window;

type InvokeArgs = Parameters<typeof tauriInvoke>[1];
type InvokeOptions = Parameters<typeof tauriInvoke>[2];

// Tauri invoke 封装(浏览器预览时优雅降级)
function invoke<T>(cmd: string, args?: InvokeArgs, options?: InvokeOptions): Promise<T> {
  if (!isTauriRuntime) {
    const rejected = Promise.reject<T>(new Error(`Tauri IPC unavailable in browser preview: ${cmd}`));
    rejected.catch(() => {});
    return rejected;
  }
  return tauriInvoke<T>(cmd, args, options);
}

// Tauri 事件监听封装(浏览器预览时返回空取消函数)
function listen<T>(event: string, handler: EventCallback<T>): Promise<UnlistenFn> {
  if (!isTauriRuntime) {
    return Promise.resolve(() => {});
  }
  return tauriListen<T>(event, handler);
}

type DesktopRenderMode = '2d' | '3d';
type HeadphoneMode = 'auto' | 'on' | 'off';

interface AppSettings {
  x: number | null;
  y: number | null;
  scale: number;
  alwaysOnTop: boolean;
  clickThroughLocked: boolean;
  showKeyBubbles: boolean;
  soundEnabled: boolean;
  autostart: boolean;
  catBreed: string;
  mcpEnabled: boolean;
  mcpPort: number;
  keyboardLayout: KeyboardLayoutId;
  keyboardOrientation: KeyboardOrientation;
  privacyPasswordGuard: boolean;
  tailKeyMode: TailKeyMode;
  tailKeyIds: string[];
  obsEnabled?: boolean;
  obsPort?: number;
  obsHidePet?: boolean;
  renderMode?: DesktopRenderMode;
  collarColor?: CollarColorId;
  headphoneMode?: HeadphoneMode;
  performanceMode?: boolean;
  petPhrase?: string;
}

type InputEvent =
  | { kind: 'keyDown'; vk: number; scan: number; repeat: boolean }
  | { kind: 'keyUp'; vk: number; scan: number }
  | { kind: 'mouseDown'; button: string }
  | { kind: 'mouseUp'; button: string }
  | { kind: 'mouseWheel'; delta: number }
  | { kind: 'mouseMove'; x: number; y: number; nx: number; ny: number }
  | { kind: 'privacyTyping' };

interface WindowCursorInfo {
  relX: number;
  relY: number;
  insideWindow: boolean;
  overCat: boolean;
  altOverride?: boolean;
}

interface UpdateInfo {
  currentVersion: string;
  latestVersion: string;
  hasUpdate: boolean;
  releaseUrl: string;
  assetName: string | null;
  downloadUrl: string | null;
  assetSha256: string | null;
  assetSize: number | null;
  installKind: string;
  notesSummary: string;
}

interface UpdateProgressEvent {
  stage: string;
  message: string;
  info: UpdateInfo | null;
}

const DISMISSED_UPDATE_STORAGE_KEY = 'okmcat_dismissed_update_version';

// 判断当前是否 macOS 平台
function isMacPlatform(): boolean {
  return /Mac/i.test(navigator.platform) || /Macintosh/i.test(navigator.userAgent);
}

// 读取用户已忽略的版本号
function loadDismissedVersion(): string | null {
  try {
    const saved = window.localStorage.getItem(DISMISSED_UPDATE_STORAGE_KEY);
    return saved && saved.trim() ? saved.trim() : null;
  } catch {
    return null;
  }
}

// 保存用户忽略的版本号
function saveDismissedVersion(version: string): void {
  try {
    window.localStorage.setItem(DISMISSED_UPDATE_STORAGE_KEY, version);
  } catch {
  }
}

let appVersion = '2.0.0';
let latestUpdateInfo: UpdateInfo | null = null;
let updateBusy = false;
let dismissedVersion: string | null = loadDismissedVersion();
let currentToastKind: 'update' | 'transient' | null = null;
let toastAutoHideTimer: number | null = null;
let sliderDragging = false;
let altOverride = false;
let lastKnownLockState: boolean | null = null;
let syncWin7OverlayFn: ((focusMenu?: boolean) => void) | null = null;
let tailPickerOpen = false;
let tailPickerLoading = false;
let tailPickerSaving = false;
let tailPickerSelection = new Set<string>();
let tailPickerStatusOverride: string | null = null;
const ARROW_KEY_IDS = new Set(['up', 'down', 'left', 'right']);

const TAIL_MODE_LABELS: Record<TailKeyMode, string> = {
  smart: '智能第三只手',
  custom: '自定义按键',
  edge: '近尾边缘区',
  off: '仅摆动',
};

let settings: AppSettings = {
  x: null,
  y: null,
  scale: 1,
  alwaysOnTop: true,
  clickThroughLocked: false,
  showKeyBubbles: true,
  soundEnabled: true,
  autostart: false,
  catBreed: 'okcat',
  mcpEnabled: true,
  mcpPort: 27420,
  keyboardLayout: '65',
  keyboardOrientation: 'cat',
  privacyPasswordGuard: true,
  tailKeyMode: 'smart',
  tailKeyIds: [...DEFAULT_TAIL_KEY_IDS],
  renderMode: '3d',
  collarColor: 'red',
  headphoneMode: 'on',
  performanceMode: false,
  petPhrase: '我在',
};

let catList: CatSkinConfig[] = [...DEFAULT_BUILTIN_CATS];

const canvas = document.getElementById('pet-canvas') as HTMLCanvasElement;
const canvas3d = document.getElementById('pet-canvas-3d') as HTMLCanvasElement;
const menuEl = document.getElementById('context-menu') as HTMLDivElement;
const breedPillsEl = document.getElementById('breed-pills') as HTMLDivElement;
const scaleSliderEl = document.getElementById('scale-slider') as HTMLInputElement;
const scaleValueEl = document.getElementById('scale-value') as HTMLButtonElement;
const updateToastEl = document.getElementById('update-toast') as HTMLDivElement;
const updateToastTextEl = document.getElementById('update-toast-text') as HTMLSpanElement;
const btnToastInstallEl = document.getElementById('btn-toast-install') as HTMLButtonElement;
const btnToastUnlockEl = document.getElementById('btn-toast-unlock') as HTMLButtonElement;
const btnToastOpenEl = document.getElementById('btn-toast-open') as HTMLButtonElement;
const btnToastCloseEl = document.getElementById('btn-toast-close') as HTMLButtonElement;
const tailPickerBarEl = document.getElementById('tail-picker-bar') as HTMLDivElement;
const tailPickerTitleEl = document.getElementById('tail-picker-title') as HTMLSpanElement;
const tailPresetButtons = tailPickerBarEl.querySelectorAll<HTMLButtonElement>('.tail-picker-presets [data-tailpreset]');
const btnTailDoneEl = document.getElementById('btn-tail-done') as HTMLButtonElement;
const btnTailCancelEl = document.getElementById('btn-tail-cancel') as HTMLButtonElement;
const tailModeBadgeEl = document.getElementById('tail-mode-badge') as HTMLSpanElement;
const tailKeysCountEl = document.getElementById('tail-keys-count') as HTMLSpanElement;
const engine = new OkmCatEngine(canvas);
engine.setCatAppearance(DEFAULT_BUILTIN_CATS[0].id, DEFAULT_BUILTIN_CATS[0]);

let engine3d: OkmCatEngine3D | null = null;
let loading3dPromise: Promise<void> | null = null;
let webgl3dUnavailable = false;
let isWin7Ulw = false;
let active3d = false;
let privacyActive = false;
let gameActive = false;

// 按耳机模式与游戏状态决定是否佩戴耳机
function shouldWearHeadphonesNow(): boolean {
  const hm: HeadphoneMode =
    settings.headphoneMode === 'auto' || settings.headphoneMode === 'on'
      ? settings.headphoneMode
      : 'off';
  if (hm === 'on') return true;
  if (hm === 'off') return false;
  return gameActive;
}

// 判断当前是否应使用 3D 渲染
function wants3DNow(): boolean {
  return (
    settings.renderMode !== '2d' &&
    !tailPickerOpen &&
    !isWin7Ulw &&
    !webgl3dUnavailable
  );
}

let snackBagOpen = false;
// 统一计算摸头台词静音(零食袋/演奏/夸夸任一打开即静音)
function updateLoveMute(): void {
  catAudio.setLoveMuted(snackBagOpen || performanceMode.isActive() || praiseChat.isOpen());
}

// 把全部设置同步到 3D 引擎(皮肤/项圈/键盘/主题/毛线球)
function syncEngine3DState(): void {
  if (!engine3d) return;
  const activeCat = catList.find((c) => c.id === settings.catBreed) ?? catList[0];
  const kbLayout: KeyboardLayoutId = settings.keyboardLayout === '108' ? '108' : '65';
  const kbOrient: KeyboardOrientation = settings.keyboardOrientation === 'viewer' ? 'viewer' : 'cat';
  const tailMode: TailKeyMode =
    settings.tailKeyMode === 'custom' ||
    settings.tailKeyMode === 'edge' ||
    settings.tailKeyMode === 'off'
      ? settings.tailKeyMode
      : 'smart';
  const tailIds = Array.isArray(settings.tailKeyIds) ? settings.tailKeyIds : [...DEFAULT_TAIL_KEY_IDS];
  const collar: CollarColorId =
    settings.collarColor === 'red' ||
    settings.collarColor === 'blue' ||
    settings.collarColor === 'pink' ||
    settings.collarColor === 'green'
      ? settings.collarColor
      : 'none';

  engine3d.showKeyBubbles = settings.showKeyBubbles;
  engine3d.setRenderStyle('3d');
  if (activeCat) {
    engine3d.setCatSkin(activeCat);
  }
  engine3d.setCollar(collar);
  engine3d.setHeadphones(shouldWearHeadphonesNow());
  engine3d.setGameActive(gameActive);
  engine3d.setKeyboardConfig(kbLayout, kbOrient);
  engine3d.setTailKeyConfig(tailMode, tailIds);
  engine3d.setPrivacyMode(privacyActive);
  engine3d.setAudioPriority(performanceMode.isActive());
  engine3d.setTopReserved(performanceMode.isActive() ? performanceMode.getPanelBottom() : 0);
  const kbBody = KEYBOARD_BODY_THEME[activeCat?.id ?? ''];
  const kbDeep = kbBody?.deep || activeCat?.accentSideColor || activeCat?.accentColor || '#1b62b8';
  const kbTint = kbBody?.tint || activeCat?.accentColor || '#2f8de8';
  engine3d.setKeyboardTheme(kbDeep, kbTint);
  engine3d.setKeyboardDragon(activeCat?.id === 'ok-hesui');
  engine3d.setYarnTheme(
    COLLAR_DEEP_MAP[collar] ?? COLLAR_DEEP_MAP.none,
    COLLAR_TINT_MAP[collar] ?? COLLAR_TINT_MAP.none,
  );
  engine3d.resize();
}

const KEYBOARD_BODY_THEME: Record<string, { deep: string; tint: string }> = {
  'ok-hesui': { deep: '#7e1812', tint: '#c62e24' },
  tuxedo: { deep: '#23262c', tint: '#7d838f' },
  siamese: { deep: '#4a382c', tint: '#f3eadb' },
  okpanda: { deep: '#2a2e33', tint: '#a8b0b8' },
};

const COLLAR_TINT_MAP: Record<string, string> = {
  none: '#a9c3f0',
  red: '#ff9aa4',
  blue: '#7fb8ff',
  pink: '#ffb0d4',
  green: '#92e2ab',
};
const COLLAR_DEEP_MAP: Record<string, string> = {
  none: '#3a5f96',
  red: '#c93247',
  blue: '#2f66c8',
  pink: '#cc4a8a',
  green: '#2b9154',
};

// 按当前模式激活 2D 或 3D 渲染引擎(懒加载 3D)
function activateRenderEngine(): void {
  const want3d = wants3DNow();
  if (!want3d) {
    if (active3d) {
      engine3d?.stop();
      canvas3d.classList.add('hidden');
      canvas.classList.remove('hidden');
      engine.resize();
      engine.start();
      active3d = false;
    }
    return;
  }

  if (engine3d) {
    syncEngine3DState();
    if (!active3d) {
      engine.stop();
      canvas.classList.add('hidden');
      canvas3d.classList.remove('hidden');
      engine3d.resize();
      engine3d.start();
      active3d = true;
    }
    return;
  }

  if (!loading3dPromise) {
    loading3dPromise = import('./catEngine3d')
      .then(({ OkmCatEngine3D }) => {
        engine3d = new OkmCatEngine3D(canvas3d, { embedded: false });
        engine3d.onTailTip = (x, y, carrying) => snackBag.setTailAnchor(x, y, carrying);
        window.addEventListener('resize', () => engine3d?.resize());
        activateRenderEngine();
      })
      .catch((err) => {
        console.warn('3D WebGL unavailable, keeping 2D mode:', err);
        webgl3dUnavailable = true;
        active3d = false;
        canvas3d.classList.add('hidden');
        canvas.classList.remove('hidden');
        engine.start();
      })
      .finally(() => {
        loading3dPromise = null;
      });
  }
}

// 渲染菜单里的角色外观按钮
function renderBreedPills(): void {
  if (!breedPillsEl) return;
  breedPillsEl.innerHTML = '';
  for (const cat of catList) {
    const btn = document.createElement('button');
    btn.className = 'breed-pill';
    btn.dataset.breed = cat.id;
    const label = document.createElement('span');
    label.textContent = cat.name;
    btn.appendChild(label);
    const accent = cat.accentColor || '#3d8bff';
    btn.style.setProperty('--pill-accent', accent);
    btn.classList.toggle('active', cat.id === settings.catBreed);
    breedPillsEl.appendChild(btn);
  }
}

// 更新缩放滑块视觉
function updateScaleSliderVisual(scaleVal: number): void {
  const pctNum = Math.round(Math.max(20, Math.min(150, scaleVal * 100)));
  if (scaleSliderEl) {
    scaleSliderEl.value = String(pctNum);
    const fillPct = ((pctNum - 20) / (150 - 20)) * 100;
    scaleSliderEl.style.setProperty('--pct', `${fillPct.toFixed(1)}%`);
  }
  if (scaleValueEl) {
    scaleValueEl.textContent = `${pctNum}%`;
  }
}

// 把设置同步到主窗口内嵌菜单与全局主题变量(项圈/猫种色)
function syncMenuUI(): void {
  const setCheck = (id: string, on: boolean) => {
    const el = document.getElementById(id);
    if (el) el.textContent = on ? '✓' : '';
  };
  setCheck('chk-privacy', settings.privacyPasswordGuard !== false);
  setCheck('chk-bubbles', settings.showKeyBubbles);
  setCheck('chk-lock', settings.clickThroughLocked);
  setCheck('chk-sound', settings.soundEnabled);
  document.getElementById('perf-pill')?.classList.toggle('active', settings.performanceMode === true);
  setCheck('chk-top', settings.alwaysOnTop);
  setCheck('chk-autostart', settings.autostart);
  setCheck('chk-mcp', settings.mcpEnabled);

  if (!sliderDragging) {
    updateScaleSliderVisual(settings.scale);
  }

  const kbLayout: KeyboardLayoutId = settings.keyboardLayout === '108' ? '108' : '65';
  const kbOrient: KeyboardOrientation = settings.keyboardOrientation === 'viewer' ? 'viewer' : 'cat';
  const tailMode: TailKeyMode =
    settings.tailKeyMode === 'custom' ||
    settings.tailKeyMode === 'edge' ||
    settings.tailKeyMode === 'off'
      ? settings.tailKeyMode
      : 'smart';
  const tailIds = Array.isArray(settings.tailKeyIds) ? settings.tailKeyIds : [...DEFAULT_TAIL_KEY_IDS];

  document.querySelectorAll<HTMLButtonElement>('[data-kblayout]').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.kblayout === kbLayout);
  });
  document.querySelectorAll<HTMLButtonElement>('[data-kborient]').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.kborient === kbOrient);
  });
  document.querySelectorAll<HTMLButtonElement>('[data-tailmode]').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.tailmode === tailMode);
  });
  if (tailModeBadgeEl) {
    tailModeBadgeEl.textContent = TAIL_MODE_LABELS[tailMode];
  }
  if (tailKeysCountEl) {
    tailKeysCountEl.textContent = `${tailIds.length} 键`;
  }
  const activeCat = catList.find((c) => c.id === settings.catBreed) ?? catList[0];
  renderBreedPills();

  const renderMode: DesktopRenderMode = settings.renderMode === '2d' ? '2d' : '3d';
  const collarColor: CollarColorId =
    settings.collarColor === 'red' ||
    settings.collarColor === 'blue' ||
    settings.collarColor === 'pink' ||
    settings.collarColor === 'green'
      ? settings.collarColor
      : 'none';
  document.querySelectorAll<HTMLButtonElement>('[data-rendermode]').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.rendermode === renderMode);
  });
  document.querySelectorAll<HTMLButtonElement>('[data-collar]').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.collar === collarColor);
  });
  const tintHex = COLLAR_TINT_MAP[collarColor] ?? COLLAR_TINT_MAP.none;
  const deepHex = COLLAR_DEEP_MAP[collarColor] ?? COLLAR_DEEP_MAP.none;
  document.documentElement.style.setProperty('--menu-tint', tintHex);
  document.documentElement.style.setProperty('--menu-accent', deepHex);
  // 红色项圈启用「中华龙纹红」主题:鎏金描边 + 龙鳞纹底纹
  if (collarColor === 'red') {
    document.documentElement.dataset.menuTheme = 'dragon-red';
    document.documentElement.style.setProperty('--menu-gold', '#e8c56d');
  } else {
    delete document.documentElement.dataset.menuTheme;
  }
  const catBodyTheme = KEYBOARD_BODY_THEME[activeCat?.id ?? ''];
  document.documentElement.style.setProperty(
    '--cat-tint',
    catBodyTheme?.tint || activeCat?.accentColor || '#2f8de8',
  );
  document.documentElement.style.setProperty(
    '--cat-accent',
    catBodyTheme?.deep || activeCat?.accentSideColor || activeCat?.accentColor || '#1b62b8',
  );
  const avatarImg = document.querySelector<HTMLImageElement>('.account-avatar img');
  if (avatarImg) applyCatAvatar(avatarImg, currentCatIconColor());
  const hexToRgb = (h: string): string => {
    const m = h.replace('#', '');
    return `${parseInt(m.slice(0, 2), 16)}, ${parseInt(m.slice(2, 4), 16)}, ${parseInt(m.slice(4, 6), 16)}`;
  };
  performanceMode.setTheme(hexToRgb(tintHex), hexToRgb(deepHex));
  const pianoBodyHex =
    catBodyTheme?.deep || activeCat?.accentSideColor || activeCat?.accentColor || '#1b62b8';
  performanceMode.setBodyTheme(hexToRgb(pianoBodyHex));
  performanceMode.setFestive(activeCat?.id === 'ok-hesui');
  engine3d?.setYarnTheme(deepHex, tintHex);
  const collarRowEl = document.getElementById('collar-row');
  if (collarRowEl) {
    collarRowEl.classList.toggle('hidden', renderMode === '2d');
  }

  const headphoneMode: HeadphoneMode =
    settings.headphoneMode === 'auto' || settings.headphoneMode === 'on'
      ? settings.headphoneMode
      : 'off';
  document.querySelectorAll<HTMLButtonElement>('[data-headphonemode]').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.headphonemode === headphoneMode);
  });

  const headerEl = document.getElementById('menu-header');
  if (headerEl && activeCat) {
    const emoji = activeCat.emoji || '🐱';
    headerEl.textContent = `${emoji} OkmCat ${activeCat.name}`;
    headerEl.style.color = activeCat.accentColor || '#3d8bff';
  }

  engine.showKeyBubbles = settings.showKeyBubbles;
  engine.setCatAppearance(activeCat?.id || 'okcat', activeCat);
  engine.setHeadphones(shouldWearHeadphonesNow());
  engine.setKeyboardConfig(kbLayout, kbOrient);
  engine.setTailKeyConfig(tailMode, tailIds);
  if (!sliderDragging) {
    engine.setRenderScale(settings.scale);
  }
  catAudio.setEnabled(settings.soundEnabled);
  catAudio.setPetPhrase(settings.petPhrase ?? '我在');
  void catVoice.init();
  const phraseInput = document.getElementById('pet-phrase-input') as HTMLInputElement | null;
  if (phraseInput && document.activeElement !== phraseInput) {
    phraseInput.value = settings.petPhrase ?? '我在';
  }
  performanceMode.isPrivacy = () => privacyActive;
  performanceMode.onControlsBoundsChanged = (rect) => {
    if (!isTauriRuntime) return;
    void invoke('set_perf_overlay_bounds', {
      bounds: rect ? { controls: rect } : null,
    }).catch(() => {});
  };
  performanceMode.onSaveRequest = (url) => {
    if (isTauriRuntime) {
      void invoke('open_release_page', { url }).catch(() => {});
    } else {
      window.open(url, '_blank', 'noopener');
    }
  };
  performanceMode.onPanelBottomChanged = (px) => {
    engine.setTopReserved(px);
    engine3d?.setTopReserved(px);
    praiseChat.reposition();
  };
  performanceMode.onActiveChanged = (on) => {
    engine3d?.setAudioPriority(on);
    engine.setAudioPriority(on);
    catAudio.setExclusiveMute(on);
    if (on && praiseChat.isOpen()) window.setTimeout(() => performanceMode.minimizePanel(), 0);
    updateLoveMute();
  };
  praiseChat.onOpenChanged = (open) => {
    if (open) performanceMode.minimizePanel();
    updateLoveMute();
  };
  praiseChat.onCatReply = () => {
    typingRewards.notePraise();
    if (active3d && engine3d) engine3d.triggerCuriousDemo(2.8);
    else engine.triggerCuriousDemo(2800);
  };
  praiseChat.onBoundsChanged = (rect) => {
    if (!isTauriRuntime) return;
    void invoke('set_chat_overlay_bounds', {
      bounds: rect ? { panel: rect } : null,
    }).catch(() => {});
  };
  snackBag.onFeedRequest = (kind) => {
    catAudio.muteLoveFor(6000);
    statReporter.activity();
    if (!typingRewards.consume(kind)) {
      snackBag.say(
        kind === 'candy'
          ? '棒棒糖吃完啦…打 50 个字就能再赚一颗！'
          : '猫粮见底啦…打 100 个字就能再赚一碗！',
      );
      return;
    }
    typingRewards.noteFeed(kind);
    const phrase = randomFeedPhrase(kind);
    snackBag.say(phrase);
    if (active3d && engine3d) engine3d.triggerFeedDemo();
    else engine.triggerCuriousDemo(2200);
    catAudio.speakText(phrase);
  };
  typingRewards.onChanged = (stats) => snackBag.setStats(stats);
  snackBag.setStats(typingRewards.getStats());
  snackBag.onOpenChanged = (open) => {
    snackBagOpen = open;
    updateLoveMute();
    statReporter.markDirty();
  };
  performanceMode.onPlaybackStart = () => {
    typingRewards.noteSongPlayed();
    statReporter.activity();
  };
  snackBag.onBoundsChanged = (rect) => {
    if (!isTauriRuntime) return;
    void invoke('set_snack_overlay_bounds', {
      bounds: rect ? { area: rect } : null,
    }).catch(() => {});
  };
  performanceMode.setActive(settings.performanceMode === true);
  activateRenderEngine();
  if (tailPickerOpen) syncTailPickerSelection();
}

// 同步菜单开合状态到 Rust(窗口交互区域)
function syncWindowInteractiveState(): void {
  const open = !menuEl.classList.contains('hidden');
  void invoke('set_menu_open', { open });
}

// 上报尾巴选键模式的可点击区域
function syncTailPickerBounds(): void {
  if (!tailPickerOpen) {
    void invoke('set_tail_picker_bounds', { bounds: null });
    return;
  }

  const normalized = (rect: DOMRect) => [
    rect.left / window.innerWidth,
    rect.top / window.innerHeight,
    rect.right / window.innerWidth,
    rect.bottom / window.innerHeight,
  ];
  void invoke('set_tail_picker_bounds', {
    bounds: {
      toolbar: normalized(tailPickerBarEl.getBoundingClientRect()),
      keyboard: normalized(engine.getKeyboardClientBounds()),
      closeButton: normalized(btnTailCancelEl.getBoundingClientRect()),
    },
  });
}

// 同步尾巴选键的已选按键高亮
function syncTailPickerSelection(): void {
  const layout = getKeyboardLayout(settings.keyboardLayout);
  const visibleCount = layout.keys.filter(({ id }) => tailPickerSelection.has(id)).length;
  tailPickerTitleEl.textContent =
    tailPickerStatusOverride ?? `🐾 点键帽或敲键盘（已选 ${visibleCount} 键）`;
  for (const button of tailPresetButtons) {
    const presetKeys = getTailPresetKeys(button.dataset.tailpreset ?? '', layout);
    button.setAttribute('aria-pressed', String(isTailPresetSelected(presetKeys)));
  }
  engine.setTailPickerActive(true, tailPickerSelection);
  syncTailPickerBounds();
}

// 关闭右键菜单
function closeContextMenu(): void {
  if (!menuEl.classList.contains('hidden')) {
    menuEl.classList.add('hidden');
    syncWindowInteractiveState();
    syncWin7OverlayFn?.(false);
  }
  void invoke('close_context_menu');
}

// 在指定位置打开右键菜单
function openContextMenu(clientX: number, clientY: number): void {
  if (!menuEl.classList.contains('hidden')) {
    menuEl.classList.add('hidden');
    syncWindowInteractiveState();
    syncWin7OverlayFn?.(false);
  }
  void invoke('open_context_menu').catch(() => {
    menuEl.classList.remove('hidden');
    const mw = menuEl.offsetWidth || 236;
    const mh = menuEl.offsetHeight || 360;
    const left = Math.max(8, Math.min(window.innerWidth - mw - 8, clientX));
    const top = Math.max(8, Math.min(window.innerHeight - mh - 8, clientY));
    menuEl.style.left = `${left}px`;
    menuEl.style.top = `${top}px`;
    syncWindowInteractiveState();
    syncWin7OverlayFn?.(true);
  });
}

// 进入尾巴选键模式(键盘上直接点选)
async function openTailPicker(): Promise<void> {
  if (tailPickerOpen || tailPickerLoading) return;
  tailPickerLoading = true;
  try {
    if (isTauriRuntime) {
      settings = await invoke<AppSettings>('get_settings');
    }
    tailPickerSelection = new Set(settings.tailKeyIds ?? DEFAULT_TAIL_KEY_IDS);
    tailPickerStatusOverride = null;
    tailPickerOpen = true;
    closeContextMenu();
    tailPickerBarEl.classList.remove('hidden');
    syncMenuUI();
    requestAnimationFrame(() => syncWin7OverlayFn?.(true));
  } catch (error) {
    console.error('加载自定义尾巴按键失败', error);
  } finally {
    tailPickerLoading = false;
  }
}

// 退出尾巴选键模式
function closeTailPicker(): void {
  if (!tailPickerOpen || tailPickerSaving) return;
  tailPickerOpen = false;
  tailPickerStatusOverride = null;
  tailPickerSelection.clear();
  tailPickerBarEl.classList.add('hidden');
  canvas.classList.remove('tail-key-hover');
  engine.setTailPickerActive(false);
  syncTailPickerBounds();
  activateRenderEngine();
  syncWin7OverlayFn?.(false);
}

// 切换某个按键是否由尾巴负责
function toggleTailKeyId(specId: string): void {
  if (tailPickerSaving) return;
  if (!tailPickerSelection.delete(specId)) tailPickerSelection.add(specId);
  tailPickerStatusOverride = null;
  syncTailPickerSelection();
}

// 获取预设(智能/边缘)对应的按键集合
function getTailPresetKeys(presetKey: string, { keys, totalUnits, totalRows }: KeyboardLayoutDef): KeySpec[] {
  return keys.filter((key) => {
    switch (presetKey) {
      case 'office':
        return key.id === 'enter' || key.id === 'space';
      case 'rightFn':
        return ARROW_KEY_IDS.has(key.id) || key.id === 'numlk' || key.id.startsWith('np_');
      case 'edgeMods': {
        const top = key.rowY ?? key.row;
        const bottom = top + (key.rowSpan ?? 1);
        return key.uStart === 0 || key.uStart + key.uWidth >= totalUnits - 0.001 ||
          top === 0 || bottom >= totalRows - 0.001;
      }
      default:
        return false;
    }
  });
}

// 判断某预设的按键是否全部被选中
function isTailPresetSelected(keys: KeySpec[]): boolean {
  return keys.length > 0 && keys.every(({ id }) => tailPickerSelection.has(id));
}

// 应用尾巴按键预设
function applyTailPreset(presetKey: string): void {
  if (tailPickerSaving) return;
  if (presetKey === 'clear') {
    tailPickerSelection.clear();
  } else {
    const presetKeys = getTailPresetKeys(presetKey, getKeyboardLayout(settings.keyboardLayout));
    if (isTailPresetSelected(presetKeys)) {
      for (const { id } of presetKeys) tailPickerSelection.delete(id);
    } else {
      for (const { id } of presetKeys) tailPickerSelection.add(id);
    }
  }
  tailPickerStatusOverride = null;
  syncTailPickerSelection();
}

// 确认尾巴选键结果并保存
async function confirmTailPicker(): Promise<void> {
  if (!tailPickerOpen || tailPickerSaving) return;
  tailPickerSaving = true;
  btnTailDoneEl.disabled = true;
  btnTailCancelEl.disabled = true;
  try {
    if (isTauriRuntime) {
      settings = await invoke<AppSettings>('save_tail_picker_selection', {
        keyIds: [...tailPickerSelection],
      });
    } else {
      settings = {
        ...settings,
        tailKeyMode: 'custom',
        tailKeyIds: [...tailPickerSelection],
      };
      syncMenuUI();
    }
  } catch (error) {
    console.error('保存自定义尾巴按键失败', error);
    tailPickerStatusOverride = '保存失败，请重试';
    syncTailPickerSelection();
    return;
  } finally {
    tailPickerSaving = false;
    btnTailDoneEl.disabled = false;
    btnTailCancelEl.disabled = false;
  }
  closeTailPicker();
  syncMenuUI();
}

// 触发"求夸一下"(打开聊天面板)
function doPraiseMe(): void {
  praiseChat.toggle();
}

let lastAuthUser: string | null | undefined = undefined;

// 刷新登录状态;账号变化时切换数据桶并拉取云端档案
async function refreshAuthUI(): Promise<void> {
  const status = await getAuthStatus();
  renderAuthAccount(status);
  const user = status.loggedIn ? status.user : null;
  if (user !== lastAuthUser) {
    lastAuthUser = user;
    typingRewards.setUser(user);
    if (user) void pullCloudProfile();
  }
}

// 拉取当前账号云端快照并水合到统计与设置
async function pullCloudProfile(): Promise<void> {
  try {
    const raw = await invoke<string>('fetch_pet_sync');
    const resp = JSON.parse(raw) as { ok?: boolean; data?: Record<string, string> | null };
    if (!resp.ok || !resp.data) return;
    const d = resp.data;
    typingRewards.hydrateFromCloud(d);
    const patch: Partial<AppSettings> = {};
    if (d.cat_breed) patch.catBreed = d.cat_breed;
    if (['none', 'red', 'blue', 'pink', 'green'].includes(d.collar_color)) {
      patch.collarColor = d.collar_color as AppSettings['collarColor'];
    }
    if (d.pet_phrase) patch.petPhrase = d.pet_phrase;
    const scale = parseFloat(d.scale ?? '');
    if (Number.isFinite(scale) && scale >= 0.2 && scale <= 1.5) patch.scale = scale;
    if (d.render_mode === '2d' || d.render_mode === '3d') patch.renderMode = d.render_mode;
    if (d.keyboard_layout === '65' || d.keyboard_layout === '108') patch.keyboardLayout = d.keyboard_layout;
    if (d.keyboard_orientation === 'cat' || d.keyboard_orientation === 'viewer') {
      patch.keyboardOrientation = d.keyboard_orientation;
    }
    if (['smart', 'custom', 'edge', 'off'].includes(d.tail_key_mode)) {
      patch.tailKeyMode = d.tail_key_mode as AppSettings['tailKeyMode'];
    }
    if (['off', 'auto', 'on'].includes(d.headphone_mode)) {
      patch.headphoneMode = d.headphone_mode as AppSettings['headphoneMode'];
    }
    if (d.performance_mode === '0' || d.performance_mode === '1') {
      patch.performanceMode = d.performance_mode === '1';
    }
    if (Object.keys(patch).length > 0) {
      await applySettingsPatch(patch);
    }
  } catch {
  }
}

// 提交设置补丁到 Rust 并同步 UI
async function applySettingsPatch(patch: Partial<AppSettings>): Promise<void> {
  settings = { ...settings, ...patch };
  syncMenuUI();
  try {
    settings = await invoke<AppSettings>('update_settings', { patch: settings });
    syncMenuUI();
  } catch (err) {
    if (isTauriRuntime) console.error('保存设置失败', err);
  }
}

// 复制 MCP 配置(主窗口版)
async function copyMcpConfig(): Promise<void> {
  const hint = document.getElementById('mcp-copy-hint');
  try {
    const jsonText = await invoke<string>('get_mcp_config');
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(jsonText);
    } else {
      const ta = document.createElement('textarea');
      ta.value = jsonText;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    if (hint) {
      hint.textContent = '✓ 已复制';
      hint.classList.add('copied');
      setTimeout(() => {
        hint.textContent = 'AI 捏猫';
        hint.classList.remove('copied');
      }, 1800);
    }
  } catch (err) {
    console.error('Failed to copy MCP config:', err);
  }
}

// 创建桌面快捷方式(主窗口版)
async function createDesktopShortcut(): Promise<void> {
  const hint = document.getElementById('shortcut-hint');
  try {
    await invoke<string>('create_desktop_shortcut');
    if (hint) {
      hint.textContent = '✓ 已创建';
      hint.classList.add('copied');
      setTimeout(() => {
        hint.textContent = 'OkmCat';
        hint.classList.remove('copied');
      }, 1800);
    }
  } catch (err) {
    console.error('Failed to create desktop shortcut:', err);
  }
}

// 设置菜单底部更新提示文案
function setUpdateHint(text: string, mode: 'default' | 'ready' | 'error' = 'default'): void {
  const hint = document.getElementById('update-hint');
  if (!hint) return;
  hint.textContent = text;
  hint.classList.remove('update-ready', 'update-error');
  if (mode === 'ready') hint.classList.add('update-ready');
  else if (mode === 'error') hint.classList.add('update-error');
}

// 格式化"发现新版本"文案
function formatAvailableUpdateText(ver: string): string {
  return window.innerWidth < 250 ? `⬆ v${ver}` : `✨ 新版本 v${ver}`;
}

// 格式化锁定状态下的更新提示文案
function formatLockedToastText(startup = false): string {
  if (window.innerWidth < 260) {
    return '🔒 已锁定穿透';
  }
  if (isMacPlatform()) {
    return startup
      ? '🔒 已保持穿透（Option / 菜单栏解锁）'
      : '🔒 已锁定穿透（Option / 菜单栏解锁）';
  }
  return startup
    ? '🔒 已保持穿透（Alt / 托盘解锁）'
    : '🔒 已锁定穿透（Alt / 托盘解锁）';
}

// 显示待处理的更新提示
function showPendingUpdateToast(): boolean {
  if (
    updateBusy ||
    !latestUpdateInfo?.hasUpdate ||
    dismissedVersion === latestUpdateInfo.latestVersion
  ) {
    return false;
  }
  showUpdateToast(formatAvailableUpdateText(latestUpdateInfo.latestVersion), {
    showInstall: Boolean(latestUpdateInfo.downloadUrl),
    showOpen: !latestUpdateInfo.downloadUrl,
    kind: 'update',
  });
  return true;
}

// 隐藏更新提示气泡
function hideUpdateToast(restorePendingUpdate = false): void {
  if (toastAutoHideTimer !== null) {
    window.clearTimeout(toastAutoHideTimer);
    toastAutoHideTimer = null;
  }
  const prevKind = currentToastKind;
  currentToastKind = null;
  if (restorePendingUpdate && prevKind === 'transient' && showPendingUpdateToast()) {
    return;
  }
  if (!updateToastEl.classList.contains('hidden')) {
    updateToastEl.classList.add('hidden');
    void invoke('set_update_banner_open', { open: false });
    syncWin7OverlayFn?.(false);
  }
}

// 显示更新提示气泡(带按钮与进度)
function showUpdateToast(
  text: string,
  options: {
    showInstall?: boolean;
    showUnlock?: boolean;
    showOpen?: boolean;
    autoHideMs?: number;
    busy?: boolean;
    kind?: 'update' | 'transient';
  } = {},
): void {
  if (toastAutoHideTimer !== null) {
    window.clearTimeout(toastAutoHideTimer);
    toastAutoHideTimer = null;
  }
  currentToastKind = options.kind ?? 'transient';
  updateToastTextEl.textContent = text;
  btnToastInstallEl.classList.toggle('hidden', !options.showInstall);
  btnToastInstallEl.disabled = Boolean(options.busy);
  btnToastUnlockEl.classList.toggle('hidden', !options.showUnlock);
  btnToastOpenEl.classList.toggle('hidden', !options.showOpen);
  updateToastEl.classList.remove('hidden');
  void invoke('set_update_banner_open', { open: true });
  requestAnimationFrame(() => syncWin7OverlayFn?.(false));

  if (options.autoHideMs && options.autoHideMs > 0) {
    toastAutoHideTimer = window.setTimeout(() => {
      hideUpdateToast(true);
    }, options.autoHideMs);
  }
}

// 处理下载/安装更新进度事件
function handleUpdateProgressEvent(ev: UpdateProgressEvent, fromManual = false): void {
  if (ev.info) {
    latestUpdateInfo = ev.info;
    appVersion = ev.info.currentVersion || appVersion;
  }

  switch (ev.stage) {
    case 'checking':
      updateBusy = true;
      setUpdateHint('检测中...');
      showUpdateToast('🔍 正在检查新版本...', { busy: true, kind: 'transient' });
      break;
    case 'available':
      updateBusy = false;
      if (latestUpdateInfo?.hasUpdate) {
        const ver = latestUpdateInfo.latestVersion;
        setUpdateHint(`⬆ v${ver}`, 'ready');
        if (fromManual || dismissedVersion !== ver) {
          showUpdateToast(formatAvailableUpdateText(ver), {
            showInstall: Boolean(latestUpdateInfo.downloadUrl),
            showOpen: !latestUpdateInfo.downloadUrl,
            kind: 'update',
          });
        }
      }
      break;
    case 'up_to_date':
      updateBusy = false;
      setUpdateHint(`✓ v${appVersion}`);
      showUpdateToast(`✓ 已是最新版本 v${appVersion}`, { autoHideMs: 2600, kind: 'transient' });
      break;
    case 'downloading':
    case 'verifying':
    case 'installing':
      updateBusy = true;
      setUpdateHint('更新中...', 'ready');
      showUpdateToast(`⏳ ${ev.message}`, { busy: true, kind: 'transient' });
      break;
    case 'error':
      updateBusy = false;
      setUpdateHint('检查失败', 'error');
      showUpdateToast(`⚠ ${ev.message}`, {
        showOpen: true,
        autoHideMs: 5200,
        kind: 'transient',
      });
      break;
  }
}

// 开始下载并安装更新
async function triggerInstallUpdate(): Promise<void> {
  if (updateBusy || !latestUpdateInfo || !latestUpdateInfo.hasUpdate) return;
  updateBusy = true;
  closeContextMenu();
  showUpdateToast(`⏳ 正在下载 v${latestUpdateInfo.latestVersion}...`, { busy: true });
  setUpdateHint('下载中...', 'ready');
  try {
    await invoke('install_update', { info: latestUpdateInfo });
  } catch (err) {
    updateBusy = false;
    const msg = typeof err === 'string' ? err : String(err);
    setUpdateHint('更新失败', 'error');
    showUpdateToast(`⚠ ${msg}`, { showOpen: true, autoHideMs: 6500 });
  }
}

// 手动检查更新
async function triggerManualUpdateCheck(): Promise<void> {
  if (updateBusy) return;
  if (latestUpdateInfo?.hasUpdate && latestUpdateInfo.downloadUrl) {
    await triggerInstallUpdate();
    return;
  }
  updateBusy = true;
  setUpdateHint('检测中...');
  closeContextMenu();
  showUpdateToast('🔍 正在检查新版本...', { busy: true });
  try {
    const info = await invoke<UpdateInfo>('check_for_update');
    handleUpdateProgressEvent(
      {
        stage: info.hasUpdate ? 'available' : 'up_to_date',
        message: info.hasUpdate
          ? `发现新版本 v${info.latestVersion}`
          : `已是最新版本 v${info.currentVersion}`,
        info,
      },
      true,
    );
  } catch (err) {
    const msg = typeof err === 'string' ? err : String(err);
    handleUpdateProgressEvent({ stage: 'error', message: msg, info: null }, true);
  }
}

// 判断键码是否计入打字统计(字母数字等)
function isTypingVk(vk: number): boolean {
  return (
    (vk >= 0x41 && vk <= 0x5a) ||
    (vk >= 0x30 && vk <= 0x39) ||
    (vk >= 0x60 && vk <= 0x69) ||
    vk === 0x20 ||
    vk === 0x0d ||
    (vk >= 0xba && vk <= 0xc0) ||
    (vk >= 0xdb && vk <= 0xdf) ||
    vk === 0xe2
  );
}

// 处理打字奖励事件(赚零食/累/饿自动进食)
function handleTypingRewardEvents(events: RewardEvent[]): void {
  if (events.length === 0) return;
  const hungry = events.find((e) => e.kind === 'hungry');
  const tired = events.find((e) => e.kind === 'tired');
  const earnCandy = events.some((e) => e.kind === 'earnCandy');
  const earnFood = events.some((e) => e.kind === 'earnFood');

  if (hungry && hungry.kind === 'hungry') {
    if (hungry.ate) {
      const phrase = '打了好久字，肚子咕咕叫…吃碗猫粮回血！';
      snackBag.say(phrase);
      if (active3d && engine3d) engine3d.triggerFeedDemo();
      else engine.triggerCuriousDemo(2200);
      catAudio.speakText(phrase);
    } else {
      snackBag.say('肚子饿了…想吃猫粮，袋子却空了（打 100 个字赚一碗）');
    }
    return;
  }
  if (tired && tired.kind === 'tired') {
    if (tired.ate) {
      const phrase = '打了好多字有点累…吃颗棒棒糖提提神！';
      snackBag.say(phrase);
      if (active3d && engine3d) engine3d.triggerFeedDemo();
      else engine.triggerCuriousDemo(2200);
      catAudio.speakText(phrase);
    } else {
      snackBag.say('好累…想吃棒棒糖，袋子却空了（打 50 个字赚一颗）');
    }
    return;
  }
  if (earnCandy && earnFood) {
    snackBag.say('+1 🍭 +1 🍚 打字赚的零食进袋啦！');
  } else if (earnCandy) {
    snackBag.say('+1 🍭 打字赚了颗棒棒糖！');
  } else if (earnFood) {
    snackBag.say('+1 🍚 打字赚了一碗猫粮！');
  }
}

// 分发全局输入事件到引擎/钢琴/统计
function dispatchInputEvent(p: InputEvent): void {
  switch (p.kind) {
    case 'keyDown':
      if (!p.repeat && !privacyActive && isTypingVk(p.vk)) {
        statReporter.activity();
        handleTypingRewardEvents(typingRewards.onChar());
      }
      if (tailPickerOpen) {
        if (!p.repeat) {
          const spec = resolveKeyByVk(p.vk, settings.keyboardLayout);
          if (spec) {
            toggleTailKeyId(spec.id);
          }
        }
        break;
      }
      if (active3d && engine3d) engine3d.onKeyDown(p.vk, p.repeat);
      else engine.onKeyDown(p.vk, p.repeat);
      performanceMode.handleKeyDown(p.vk, p.repeat);
      break;
    case 'keyUp':
      performanceMode.handleKeyUp(p.vk);
      if (active3d || tailPickerOpen) engine3d?.onKeyUp(p.vk);
      if (!active3d) {
        engine.onKeyUp(p.vk);
      }
      break;
    case 'mouseMove':
      if (active3d && engine3d) engine3d.onGlobalMouseMove(p.nx, p.ny);
      else engine.onGlobalMouseMove(p.nx, p.ny);
      break;
    case 'mouseDown':
      if (active3d && engine3d) engine3d.onMouseDown(p.button);
      else engine.onMouseDown(p.button);
      break;
    case 'mouseUp':
      if (active3d && engine3d) engine3d.onMouseUp(p.button);
      else engine.onMouseUp(p.button);
      break;
    case 'mouseWheel':
      if (active3d && engine3d) engine3d.onMouseWheel();
      else engine.onMouseWheel();
      break;
    case 'privacyTyping':
      if (active3d && engine3d) engine3d.onPrivacyTyping();
      else engine.onPrivacyTyping();
      break;
  }
}

const DOM_CODE_TO_VK: Record<string, number> = {
  Escape: 0x1b,
  Digit1: 0x31,
  Digit2: 0x32,
  Digit3: 0x33,
  Digit4: 0x34,
  Digit5: 0x35,
  Digit6: 0x36,
  Digit7: 0x37,
  Digit8: 0x38,
  Digit9: 0x39,
  Digit0: 0x30,
  Minus: 0xbd,
  Equal: 0xbb,
  Backspace: 0x08,
  Tab: 0x09,
  BracketLeft: 0xdb,
  BracketRight: 0xdd,
  Backslash: 0xdc,
  CapsLock: 0x14,
  Semicolon: 0xba,
  Quote: 0xde,
  Enter: 0x0d,
  ShiftLeft: 0xa0,
  ShiftRight: 0xa1,
  Comma: 0xbc,
  Period: 0xbe,
  Slash: 0xbf,
  ControlLeft: 0xa2,
  ControlRight: 0xa3,
  MetaLeft: 0x5b,
  MetaRight: 0x5c,
  AltLeft: 0xa4,
  AltRight: 0xa5,
  Space: 0x20,
  ArrowLeft: 0x25,
  ArrowUp: 0x26,
  ArrowDown: 0x28,
  ArrowRight: 0x27,
  Insert: 0x2d,
  Delete: 0x2e,
  Home: 0x24,
  End: 0x23,
  PageUp: 0x21,
  PageDown: 0x22,
  Backquote: 0xc0,
  NumpadMultiply: 0x6a,
  NumpadAdd: 0x6b,
  NumpadSubtract: 0x6d,
  NumpadDecimal: 0x6e,
  NumpadDivide: 0x6f,
  Numpad0: 0x60,
  Numpad1: 0x61,
  Numpad2: 0x62,
  Numpad3: 0x63,
  Numpad4: 0x64,
  Numpad5: 0x65,
  Numpad6: 0x66,
  Numpad7: 0x67,
  Numpad8: 0x68,
  Numpad9: 0x69,
  NumpadEnter: 0x10d,
  F1: 0x70,
  F2: 0x71,
  F3: 0x72,
  F4: 0x73,
  F5: 0x74,
  F6: 0x75,
  F7: 0x76,
  F8: 0x77,
  F9: 0x78,
  F10: 0x79,
  F11: 0x7a,
  F12: 0x7b,
};

// 把浏览器 KeyboardEvent.code 映射为虚拟键码
function domCodeToVk(code: string): number | null {
  if (code.length === 4 && code.startsWith('Key')) {
    return code.charCodeAt(3);
  }
  return DOM_CODE_TO_VK[code] ?? null;
}

// 浏览器预览时注册页面内键鼠监听
function registerBrowserInputFallback(): void {
  window.addEventListener('keydown', (e) => {
    const vk = domCodeToVk(e.code);
    if (vk !== null) dispatchInputEvent({ kind: 'keyDown', vk, scan: 0, repeat: e.repeat });
  });
  window.addEventListener('keyup', (e) => {
    const vk = domCodeToVk(e.code);
    if (vk !== null) dispatchInputEvent({ kind: 'keyUp', vk, scan: 0 });
  });
  window.addEventListener('mousemove', (e) => {
    const nx = e.clientX / Math.max(1, window.innerWidth);
    const ny = e.clientY / Math.max(1, window.innerHeight);
    dispatchInputEvent({ kind: 'mouseMove', x: e.clientX, y: e.clientY, nx, ny });
    const is108 = settings.keyboardLayout === '108';
    const dx = (nx - (is108 ? 0.51 : 0.48)) / (is108 ? 0.21 : 0.25);
    const dy = (ny - (is108 ? 0.48 : 0.49)) / 0.27;
    const overCat = dx * dx + dy * dy <= 1;
    if (active3d && engine3d) engine3d.onWindowCursor(nx, ny, overCat);
    else engine.onWindowCursor(nx, ny, overCat);
    canvas.classList.toggle('pet-hover', overCat);
    canvas3d.classList.toggle('pet-hover', overCat);
  });
  const domButton = (button: number): string =>
    button === 1 ? 'middle' : button === 2 ? 'right' : 'left';
  window.addEventListener('mousedown', (e) => {
    dispatchInputEvent({ kind: 'mouseDown', button: domButton(e.button) });
  });
  window.addEventListener('mouseup', (e) => {
    dispatchInputEvent({ kind: 'mouseUp', button: domButton(e.button) });
  });
  window.addEventListener('wheel', () => dispatchInputEvent({ kind: 'mouseWheel', delta: 0 }), {
    passive: true,
  });
}

// 应用启动:加载设置与猫列表、绑定事件、启动引擎与定时器
async function bootstrap(): Promise<void> {
  engine.start();

  if (/Mac/i.test(navigator.platform) || /Macintosh/i.test(navigator.userAgent)) {
    const shortcutBtn = document.getElementById('btn-desktop-shortcut');
    if (shortcutBtn) shortcutBtn.style.display = 'none';
  }

  try {
    const [loadedSettings, loadedCats, loadedVer] = await Promise.all([
      invoke<AppSettings>('get_settings'),
      invoke<CatSkinConfig[]>('get_cats'),
      invoke<string>('get_app_version'),
    ]);
    settings = loadedSettings;
    lastKnownLockState = settings.clickThroughLocked;
    if (Array.isArray(loadedCats) && loadedCats.length > 0) {
      catList = loadedCats;
    }
    if (loadedVer) {
      appVersion = loadedVer;
      setUpdateHint(`v${appVersion}`);
    }
    syncMenuUI();
    // 启动时同步商城已购皮肤到本地自定义皮肤(需登录;有变化时后端会广播 okm-cats 自动刷新)
    void invoke<{ added: number; updated: number }>('sync_shop_skins').catch(() => {});
  } catch (err) {
    console.error('Failed to load settings or cats:', err);
    syncMenuUI();
  }

  await listen<UpdateProgressEvent>('okm-update-status', (ev) => {
    handleUpdateProgressEvent(ev.payload, false);
  });

  btnToastInstallEl.addEventListener('click', (e) => {
    e.stopPropagation();
    void triggerInstallUpdate();
  });

  btnToastUnlockEl.addEventListener('click', (e) => {
    e.stopPropagation();
    hideUpdateToast(false);
    void applySettingsPatch({ clickThroughLocked: false });
  });

  btnToastOpenEl.addEventListener('click', (e) => {
    e.stopPropagation();
    const url = latestUpdateInfo?.releaseUrl || 'https://github.com/XCM-huanyou/OkmCat/releases/latest';
    void invoke('open_release_page', { url });
  });

  btnToastCloseEl.addEventListener('click', (e) => {
    e.stopPropagation();
    if (currentToastKind === 'update' && latestUpdateInfo?.hasUpdate) {
      dismissedVersion = latestUpdateInfo.latestVersion;
      saveDismissedVersion(latestUpdateInfo.latestVersion);
      hideUpdateToast(false);
    } else {
      hideUpdateToast(true);
    }
  });

  window.addEventListener('resize', () => {
    if (
      !updateToastEl.classList.contains('hidden') &&
      currentToastKind === 'update' &&
      latestUpdateInfo?.hasUpdate &&
      !updateBusy
    ) {
      updateToastTextEl.textContent = formatAvailableUpdateText(latestUpdateInfo.latestVersion);
    }
  });

  if (scaleSliderEl) {
    scaleSliderEl.addEventListener('pointerdown', () => {
      sliderDragging = true;
    });
    scaleSliderEl.addEventListener('input', () => {
      sliderDragging = true;
      const nextScale = Math.max(0.2, Math.min(1.5, Number(scaleSliderEl.value) / 100));
      updateScaleSliderVisual(nextScale);
      engine.setRenderScale(nextScale);
    });
    const commitSliderScale = () => {
      sliderDragging = false;
      const nextScale = Math.max(0.2, Math.min(1.5, Number(scaleSliderEl.value) / 100));
      void applySettingsPatch({ scale: nextScale });
    };
    scaleSliderEl.addEventListener('change', commitSliderScale);
    scaleSliderEl.addEventListener('pointerup', () => {
      sliderDragging = false;
    });
  }

  if (scaleValueEl) {
    scaleValueEl.addEventListener('click', (e) => {
      e.stopPropagation();
      sliderDragging = false;
      updateScaleSliderVisual(1.0);
      void applySettingsPatch({ scale: 1.0 });
    });
  }

  await listen('okm-praise-me', () => {
    doPraiseMe();
  });

  wireAuthAccountModule(() => void refreshAuthUI());
  void refreshAuthUI();
  pianoAudio.preload();
  snackBag.mount();
  statReporter.start();

  const petSyncNow = (): void => {
    if (!isTauriRuntime) return;
    const snap = typingRewards.getSyncSnapshot();
    void tauriInvoke('report_pet_sync', {
      typedToday: snap.typedToday,
      typedTotal: snap.typedTotal,
      candy: snap.candy,
      food: snap.food,
      candyEarned: snap.candyEarned,
      foodEarned: snap.foodEarned,
      fedFood: snap.fedFood,
      fedCandy: snap.fedCandy,
      songs: snap.songs,
      praises: snap.praises,
    }).catch(() => {});
  };
  // 启动20秒后先同步一次, 之后每30分钟兜底, 不再只等猫睡着
  window.setTimeout(petSyncNow, 20000);
  window.setInterval(petSyncNow, 30 * 60 * 1000);

  let sleepSyncSent = false;
  window.setInterval(() => {
    const asleep = active3d && engine3d ? engine3d.getSleepStatus().asleep : false;
    if (!asleep) {
      sleepSyncSent = false;
      return;
    }
    if (sleepSyncSent) return;
    sleepSyncSent = true;
    petSyncNow();
  }, 15000);

  const petPhraseInput = document.getElementById('pet-phrase-input') as HTMLInputElement | null;
  petPhraseInput?.addEventListener('change', () => {
    const v = (petPhraseInput.value.trim() || '我在').slice(0, 12);
    void applySettingsPatch({ petPhrase: v });
  });
  petPhraseInput?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      petPhraseInput.blur();
    }
  });

  await listen<AppSettings>('okm-settings', (ev) => {
    const prevLock = lastKnownLockState;
    settings = ev.payload;
    lastKnownLockState = settings.clickThroughLocked;
    syncMenuUI();
    void refreshAuthUI();
    if (prevLock !== null && prevLock !== settings.clickThroughLocked) {
      if (settings.clickThroughLocked) {
        showUpdateToast(formatLockedToastText(false), {
          showUnlock: true,
          autoHideMs: 4200,
          kind: 'transient',
        });
      } else {
        showUpdateToast(
          window.innerWidth < 260 ? '🔓 已解锁穿透' : '🔓 已解除穿透，可直接拖动或右键',
          { autoHideMs: 2200, kind: 'transient' },
        );
      }
    }
  });

  await listen<CatSkinConfig[]>('okm-cats', (ev) => {
    if (Array.isArray(ev.payload) && ev.payload.length > 0) {
      catList = ev.payload;
      syncMenuUI();
    }
  });

  await listen('okm-open-tail-picker', () => {
    void openTailPicker();
  });

  await listen<number>('okm-scale-preview', (ev) => {
    if (typeof ev.payload === 'number' && Number.isFinite(ev.payload)) {
      engine.setRenderScale(Math.max(0.2, Math.min(1.5, ev.payload)));
    }
  });

  btnTailDoneEl.addEventListener('click', (e) => {
    e.stopPropagation();
    void confirmTailPicker();
  });

  btnTailCancelEl.addEventListener('click', (e) => {
    e.stopPropagation();
    closeTailPicker();
  });

  window.addEventListener('resize', () => {
    if (tailPickerOpen) syncTailPickerBounds();
  });
  tailPickerBarEl.addEventListener('animationend', () => {
    if (!tailPickerOpen) return;
    syncTailPickerBounds();
    syncWin7OverlayFn?.(false);
  });

  tailPickerBarEl.addEventListener('click', (e) => {
    const btn = (e.target as HTMLElement).closest<HTMLElement>('[data-tailpreset]');
    if (!btn) return;
    e.stopPropagation();
    const preset = btn.dataset.tailpreset;
    if (preset) applyTailPreset(preset);
  });

  await listen<InputEvent>('okm-input', (ev) => dispatchInputEvent(ev.payload));
  if (!isTauriRuntime) {
    registerBrowserInputFallback();
  }

  await listen<boolean>('okm-privacy', (ev) => {
    privacyActive = Boolean(ev.payload);
    engine.setPrivacyMode(privacyActive);
    engine3d?.setPrivacyMode(privacyActive);
  });

  try {
    gameActive = await invoke<boolean>('get_game_active');
    const wearNow = shouldWearHeadphonesNow();
    engine.setGameActive(gameActive);
    engine3d?.setGameActive(gameActive);
    engine.setHeadphones(wearNow);
    engine3d?.setHeadphones(wearNow);
  } catch {
  }

  await listen<{ active?: boolean; gameName?: string | null }>('okm-game-active', (ev) => {
    gameActive = Boolean(ev.payload?.active);
    const wearNow = shouldWearHeadphonesNow();
    engine.setGameActive(gameActive);
    engine3d?.setGameActive(gameActive);
    engine.setHeadphones(wearNow);
    engine3d?.setHeadphones(wearNow);
  });

  let lastPetHover = false;
  await listen<WindowCursorInfo>('okm-cursor', (ev) => {
    const c = ev.payload;
    altOverride = Boolean(c.altOverride);
    if (active3d && engine3d) engine3d.onWindowCursor(c.relX, c.relY, c.overCat);
    else engine.onWindowCursor(c.relX, c.relY, c.overCat);
    const interactive = !settings.clickThroughLocked || altOverride;
    const petHover = c.overCat && interactive;
    if (petHover !== lastPetHover) {
      lastPetHover = petHover;
      canvas.classList.toggle('pet-hover', petHover);
      canvas3d.classList.toggle('pet-hover', petHover);
    }
  });

  canvas.addEventListener('mousemove', (e) => {
    if (!tailPickerOpen) return;
    const hit = engine.hitTestKeyAtClientPoint(e.clientX, e.clientY);
    engine.setTailPickerHover(hit ? hit.id : null);
    canvas.classList.toggle('tail-key-hover', Boolean(hit));
  });

  canvas.addEventListener('mouseleave', () => {
    if (!tailPickerOpen) return;
    engine.setTailPickerHover(null);
    canvas.classList.remove('tail-key-hover');
  });

  const handleCanvasMouseDown = async (e: MouseEvent) => {
    if (e.button === 0) {
      closeContextMenu();
      if (tailPickerOpen) {
        const hit = engine.hitTestKeyAtClientPoint(e.clientX, e.clientY);
        if (hit) {
          e.preventDefault();
          e.stopPropagation();
          toggleTailKeyId(hit.id);
          return;
        }
      }
      if (settings.clickThroughLocked && !altOverride && !e.altKey) return;
      canvas.classList.add('pet-dragging');
      canvas3d.classList.add('pet-dragging');
      void invoke('set_dragging', { dragging: true });
      try {
        const nativeHandled = await invoke<boolean>('start_pet_drag').catch(() => false);
        if (!nativeHandled && isTauriRuntime) {
          await getCurrentWindow().startDragging();
        }
      } finally {
        canvas.classList.remove('pet-dragging');
        canvas3d.classList.remove('pet-dragging');
        engine.onMouseUp('left');
        engine3d?.onMouseUp('left');
        void invoke('set_dragging', { dragging: false });
        void invoke('save_window_pos');
      }
    }
  };
  canvas.addEventListener('mousedown', handleCanvasMouseDown);
  canvas3d.addEventListener('mousedown', handleCanvasMouseDown);

  const handleCanvasContextMenu = (e: MouseEvent) => {
    e.preventDefault();
    if (tailPickerSaving) return;
    if (tailPickerOpen) {
      closeTailPicker();
    }
    if (settings.clickThroughLocked && !altOverride && !e.altKey) return;
    openContextMenu(e.clientX, e.clientY);
  };
  canvas.addEventListener('contextmenu', handleCanvasContextMenu);
  canvas3d.addEventListener('contextmenu', handleCanvasContextMenu);

  window.addEventListener('keydown', (e) => {
    if (tailPickerOpen) {
      e.preventDefault();
    } else if (e.key === 'Escape') {
      closeContextMenu();
    }
  });

  menuEl.addEventListener('click', (e) => {
    const target = (e.target as HTMLElement).closest<HTMLElement>(
      '[data-action], [data-scale], [data-breed], [data-rendermode], [data-collar], [data-headphonemode], [data-kblayout], [data-kborient], [data-tailmode]',
    );
    if (!target) return;

    const headphoneAttr = target.dataset.headphonemode;
    if (headphoneAttr === 'auto' || headphoneAttr === 'on' || headphoneAttr === 'off') {
      void applySettingsPatch({ headphoneMode: headphoneAttr });
      return;
    }

    const renderModeAttr = target.dataset.rendermode;
    if (renderModeAttr === '2d' || renderModeAttr === '3d') {
      void applySettingsPatch({ renderMode: renderModeAttr });
      return;
    }

    const collarAttr = target.dataset.collar;
    if (
      collarAttr === 'none' ||
      collarAttr === 'red' ||
      collarAttr === 'blue' ||
      collarAttr === 'pink' ||
      collarAttr === 'green'
    ) {
      void applySettingsPatch({ collarColor: collarAttr });
      return;
    }

    const kbLayoutAttr = target.dataset.kblayout;
    if (kbLayoutAttr === '65' || kbLayoutAttr === '108') {
      void applySettingsPatch({ keyboardLayout: kbLayoutAttr });
      closeContextMenu();
      return;
    }

    const kbOrientAttr = target.dataset.kborient;
    if (kbOrientAttr === 'cat' || kbOrientAttr === 'viewer') {
      void applySettingsPatch({ keyboardOrientation: kbOrientAttr });
      closeContextMenu();
      return;
    }

    const tailModeAttr = target.dataset.tailmode;
    if (
      tailModeAttr === 'smart' ||
      tailModeAttr === 'custom' ||
      tailModeAttr === 'edge' ||
      tailModeAttr === 'off'
    ) {
      void applySettingsPatch({ tailKeyMode: tailModeAttr });
      return;
    }

    const breedAttr = target.dataset.breed;
    if (breedAttr) {
      void applySettingsPatch({ catBreed: breedAttr });
      closeContextMenu();
      return;
    }

    const scaleAttr = target.dataset.scale;
    if (scaleAttr) {
      void applySettingsPatch({ scale: Number(scaleAttr) });
      closeContextMenu();
      return;
    }

    switch (target.dataset.action) {
      case 'toggle-privacy':
        void applySettingsPatch({ privacyPasswordGuard: !(settings.privacyPasswordGuard !== false) });
        break;
      case 'toggle-bubbles':
        void applySettingsPatch({ showKeyBubbles: !settings.showKeyBubbles });
        break;
      case 'toggle-lock':
        void applySettingsPatch({ clickThroughLocked: !settings.clickThroughLocked });
        closeContextMenu();
        break;
      case 'toggle-sound':
        void applySettingsPatch({ soundEnabled: !settings.soundEnabled });
        break;
      case 'toggle-performance':
        void applySettingsPatch({ performanceMode: !(settings.performanceMode === true) });
        break;
      case 'praise-me':
        doPraiseMe();
        closeContextMenu();
        break;
      case 'toggle-top':
        void applySettingsPatch({ alwaysOnTop: !settings.alwaysOnTop });
        break;
      case 'toggle-autostart':
        void applySettingsPatch({ autostart: !settings.autostart });
        break;
      case 'toggle-mcp':
        void applySettingsPatch({ mcpEnabled: !settings.mcpEnabled });
        break;
      case 'copy-mcp':
        void copyMcpConfig();
        break;
      case 'desktop-shortcut':
        void createDesktopShortcut();
        break;
      case 'check-update':
        void triggerManualUpdateCheck();
        break;
      case 'open-tail-picker':
        void openTailPicker();
        break;
      case 'reset-pos':
        void invoke('reset_position');
        closeContextMenu();
        break;
      case 'quit':
        void invoke('quit_app');
        break;
    }
  });

  try {
    const useWin7Ulw = await invoke<boolean>('is_win7_ulw_mode');
    if (useWin7Ulw) {
      isWin7Ulw = true;
      activateRenderEngine();
      document.documentElement.classList.add('win7-ulw-mode');
      const petCtx = canvas.getContext('2d');
      let win7Visible = true;
      let frameBusy = false;
      let lastPresentMs = 0;
      let lastFrameKey = '';
      let lastOverlayKey = '';

      const syncWin7Overlay = (focusMenu = false) => {
        const dpr = Math.max(window.devicePixelRatio || 1, 1);
        const physW = Math.max(1, Math.round(window.innerWidth * dpr));
        const physH = Math.max(1, Math.round(window.innerHeight * dpr));
        const rects: number[] = [];

        if (menuEl && !menuEl.classList.contains('hidden')) {
          const r = menuEl.getBoundingClientRect();
          if (r.width > 2 && r.height > 2) {
            rects.push(
              Math.max(0, Math.floor(r.left * dpr)),
              Math.max(0, Math.floor(r.top * dpr)),
              Math.min(physW, Math.ceil(r.right * dpr)),
              Math.min(physH, Math.ceil(r.bottom * dpr)),
              Math.round(12 * dpr),
            );
          }
        }
        if (tailPickerBarEl && !tailPickerBarEl.classList.contains('hidden')) {
          const toolbar = tailPickerBarEl.getBoundingClientRect();
          const closeButton = btnTailCancelEl.getBoundingClientRect();
          const pickerRegions = [
            { rect: toolbar, radius: 13 },
            { rect: closeButton, radius: closeButton.width / 2 },
          ];
          for (const { rect, radius } of pickerRegions) {
            if (rect.width <= 2 || rect.height <= 2) continue;
            rects.push(
              Math.max(0, Math.floor(rect.left * dpr)),
              Math.max(0, Math.floor(rect.top * dpr)),
              Math.min(physW, Math.ceil(rect.right * dpr)),
              Math.min(physH, Math.ceil(rect.bottom * dpr)),
              Math.round(radius * dpr),
            );
          }
        }
        if (updateToastEl && !updateToastEl.classList.contains('hidden')) {
          const r = updateToastEl.getBoundingClientRect();
          if (r.width > 2 && r.height > 2) {
            const top = Math.max(0, Math.floor(r.top * dpr));
            const bot = Math.min(physH, Math.ceil(r.bottom * dpr));
            rects.push(
              Math.max(0, Math.floor(r.left * dpr)),
              top,
              Math.min(physW, Math.ceil(r.right * dpr)),
              bot,
              Math.max(8, Math.round((bot - top) / 2)),
            );
          }
        }

        const key = rects.join(',');
        if (!focusMenu && key === lastOverlayKey) return;
        lastOverlayKey = key;
        void invoke('win7_sync_overlay', { rects, focusMenu });
      };
      syncWin7OverlayFn = syncWin7Overlay;

      await listen<{ x: number; y: number }>('okm-win7-contextmenu', (ev) => {
        openContextMenu(ev.payload.x, ev.payload.y);
      });
      await listen('okm-win7-close-menu', () => {
        closeContextMenu();
      });
      await listen<boolean>('okm-win7-visibility', (ev) => {
        win7Visible = Boolean(ev.payload);
        if (win7Visible) {
          lastFrameKey = '';
        }
      });

      const presentWin7Frame = () => {
        if (!win7Visible || frameBusy || !petCtx) return;
        const now = performance.now();
        if (now - lastPresentMs < 28) return;
        const w = canvas.width;
        const h = canvas.height;
        if (w < 8 || h < 8) return;

        const imgData = petCtx.getImageData(0, 0, w, h);
        const u32 = new Uint32Array(
          imgData.data.buffer,
          imgData.data.byteOffset,
          imgData.data.byteLength >>> 2,
        );
        let hash = 2166136261 >>> 0;
        hash = Math.imul(hash ^ w, 16777619) >>> 0;
        hash = Math.imul(hash ^ h, 16777619) >>> 0;
        for (let i = 0; i < u32.length; i++) {
          hash = Math.imul(hash ^ u32[i], 16777619) >>> 0;
        }
        const key = `${w}x${h}:${hash}`;
        if (key === lastFrameKey) return;

        lastFrameKey = key;
        lastPresentMs = now;
        frameBusy = true;
        const payload = new Uint8Array(
          imgData.data.buffer,
          imgData.data.byteOffset,
          imgData.data.byteLength,
        );
        void invoke('win7_present_frame', payload, {
          headers: { 'x-w': String(w), 'x-h': String(h) },
        }).finally(() => {
          frameBusy = false;
        });
      };

      engine.onAfterRender = presentWin7Frame;
      setTimeout(presentWin7Frame, 30);
      setInterval(() => syncWin7Overlay(false), 200);
    }
  } catch {
  }

  if (settings.clickThroughLocked && !(settings.obsEnabled && settings.obsHidePet)) {
    showUpdateToast(formatLockedToastText(true), {
      showUnlock: true,
      autoHideMs: 5200,
      kind: 'transient',
    });
  }

  try {
    const cachedUpd = await invoke<UpdateInfo | null>('get_cached_update_info');
    if (cachedUpd?.hasUpdate) {
      latestUpdateInfo = cachedUpd;
      setUpdateHint(`⬆ v${cachedUpd.latestVersion}`, 'ready');
      if (updateToastEl.classList.contains('hidden')) {
        showPendingUpdateToast();
      }
    }
  } catch {
  }
}

void bootstrap();
