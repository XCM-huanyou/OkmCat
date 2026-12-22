// 创作者: SUYUHUAN
// 创作灵感: 一次孤独时光的理解
// 联系方式: 18928465260@163.com

import {
  DEFAULT_TAIL_KEY_IDS,
  OkmCatEngine,
  TAIL_KEY_PRESETS,
  type KeyboardOrientation,
  type TailKeyMode,
} from '../../src/catEngine';
import { catAudio } from '../../src/audio';
import { performanceMode } from '../../src/performanceMode';
import { getPraiseReply, showPraiseBubble } from '../../src/praiseBot';
import { resolveKeyByVk, type KeyboardLayoutId } from '../../src/keyboardLayout';
import { BUILTIN_WEB_CATS } from './builtinCats';
import {
  OKMCAT_I18N,
  applyStaticI18n,
  detectInitialLocale,
  persistLocale,
  type Locale,
} from './i18n';
import { keyboardEventToVk } from './webKeyMap';
import type { CollarColorId, OkmCatEngine3D } from '../../src/catEngine3d';

const LOCAL_MIRROR_VERSION = 'v2.2.11';
const LOCAL_MIRROR_VER_NUM = '2.2.11';
const MACOS_MIRROR_VERSION = 'v2.2.11';

let currentLocale: Locale = detectInitialLocale();
let i18n = OKMCAT_I18N[currentLocale];
const localeListeners: Array<() => void> = [];
let activeReleaseTag = LOCAL_MIRROR_VERSION;
let activeReleaseAssets: ReleaseAssetMap | null = null;

function setLocale(next: Locale, shouldPersist: boolean): void {
  currentLocale = next;
  i18n = applyStaticI18n(next);
  if (shouldPersist) persistLocale(next);
  if (activeReleaseAssets) {
    applyReleaseUI(activeReleaseTag, activeReleaseAssets);
  }
  localeListeners.forEach((fn) => fn());
}

interface ReleaseAssetMap {
  win65: { name: string; primaryUrl: string; ghUrl: string; sizeText: string };
  macos: { name: string; primaryUrl: string; ghUrl: string; sizeText: string };
}

function buildDefaultAssets(): ReleaseAssetMap {
  const localBase = `/okmcat/releases/${LOCAL_MIRROR_VERSION}`;
  const ghBase = `https://github.com/XCM-huanyou/OkmCat/releases/download/${LOCAL_MIRROR_VERSION}`;
  const macLocalBase = `/okmcat/releases/${MACOS_MIRROR_VERSION}`;
  const macGhBase = `https://github.com/XCM-huanyou/OkmCat/releases/download/${MACOS_MIRROR_VERSION}`;
  const n65 = `OkmCat-${LOCAL_MIRROR_VER_NUM}-x64-setup.exe`;
  const nMac = `OkmCat-${MACOS_MIRROR_VERSION}-macos-universal.dmg`;
  return {
    win65: { name: n65, primaryUrl: `${localBase}/${n65}`, ghUrl: `${ghBase}/${n65}`, sizeText: '2.35 MB' },
    macos: { name: nMac, primaryUrl: `${macLocalBase}/${nMac}`, ghUrl: `${macGhBase}/${nMac}`, sizeText: '5.93 MB' },
  };
}

function formatBytesMB(bytes: number): string {
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function applyReleaseUI(tag: string, assets: ReleaseAssetMap): void {
  activeReleaseTag = tag;
  activeReleaseAssets = assets;

  const navPill = document.getElementById('nav-ver-pill');
  if (navPill) navPill.textContent = tag;

  const heroVer = document.getElementById('hero-release-label');
  if (heroVer) heroVer.textContent = i18n.fmt.latestVersion(tag);

  const isMac = /Mac|iPhone|iPad/i.test(navigator.platform || navigator.userAgent);
  const heroBtn = document.getElementById('hero-primary-dl') as HTMLAnchorElement | null;
  const heroLabel = document.getElementById('hero-primary-dl-label');
  if (heroBtn && heroLabel) {
    if (isMac) {
      heroBtn.href = assets.macos.primaryUrl;
      heroLabel.textContent = i18n.fmt.heroDownloadMac(assets.macos.sizeText);
    } else {
      heroBtn.href = assets.win65.primaryUrl;
      heroLabel.textContent = i18n.fmt.heroDownloadWin(assets.win65.sizeText);
    }
  }

  (Object.keys(assets) as Array<keyof ReleaseAssetMap>).forEach((key) => {
    const item = assets[key];
    const nameEl = document.querySelector(`[data-asset-name="${key}"]`);
    const sizeEl = document.querySelector(`[data-asset-size="${key}"]`);
    const primaryEl = document.querySelector(`[data-dl-primary="${key}"]`) as HTMLAnchorElement | null;
    const ghEl = document.querySelector(`[data-dl-gh="${key}"]`) as HTMLAnchorElement | null;
    if (nameEl) nameEl.textContent = item.name;
    if (sizeEl) sizeEl.textContent = item.sizeText;
    if (primaryEl) primaryEl.href = item.primaryUrl;
    if (ghEl) {
      ghEl.href = item.ghUrl;
      ghEl.dataset.filename = item.name;
      ghEl.dataset.version = tag;
    }
  });
}

interface LiveStatsPayload {
  total_downloads?: number;
  qianyi_downloads?: number;
  today_downloads?: number;
  github_downloads?: number;
  combined_downloads?: number;
  updated_at_cst?: string;
}

function formatCount(n: number): string {
  return Math.max(0, Math.floor(n)).toLocaleString('en-US');
}

function refreshLiveDownloadStats(): void {
  void fetch('/okmcat/api/stats', { cache: 'no-cache' })
    .then((r) => (r.ok ? (r.json() as Promise<LiveStatsPayload>) : null))
    .then((data) => {
      if (!data) return;
      const qianyiDl =
        typeof data.qianyi_downloads === 'number'
          ? data.qianyi_downloads
          : typeof data.total_downloads === 'number'
            ? data.total_downloads
            : 0;
      const githubDl = typeof data.github_downloads === 'number' ? data.github_downloads : 0;
      const combinedDl =
        typeof data.combined_downloads === 'number' ? data.combined_downloads : qianyiDl + githubDl;
      const todayDl = typeof data.today_downloads === 'number' ? data.today_downloads : 0;

      if (combinedDl > 0) {
        const sep = document.getElementById('site-dl-sep');
        const txt = document.getElementById('site-dl-text');
        if (sep && txt) {
          sep.style.display = '';
          txt.style.display = '';
          txt.textContent = i18n.fmt.totalDownloads(formatCount(combinedDl));
        }
      }

      const totalEl = document.getElementById('live-dl-total');
      const ghEl = document.getElementById('live-dl-github');
      const qyEl = document.getElementById('live-dl-qianyi');
      const todayEl = document.getElementById('live-dl-today');
      const updatedEl = document.getElementById('live-stats-updated');

      if (totalEl) totalEl.textContent = `${formatCount(combinedDl)}`;
      if (ghEl) ghEl.textContent = `${formatCount(githubDl)}`;
      if (qyEl) qyEl.textContent = `${formatCount(qianyiDl)}`;
      if (todayEl) todayEl.textContent = formatCount(todayDl);
      if (updatedEl) {
        const timePart =
          typeof data.updated_at_cst === 'string' && data.updated_at_cst.length >= 19
            ? data.updated_at_cst.slice(11, 19)
            : new Date().toTimeString().slice(0, 8);
        updatedEl.textContent = i18n.fmt.statsUpdated(timePart);
      }
    })
    .catch(() => {});
}

function initDownloadTracking(): void {
  document.querySelectorAll<HTMLAnchorElement>('[data-dl-gh]').forEach((link) => {
    link.addEventListener('click', () => {
      const filename = link.dataset.filename || '';
      const version = link.dataset.version || LOCAL_MIRROR_VERSION;
      if (!filename) return;
      const body = JSON.stringify({ filename, version });
      try {
        if (navigator.sendBeacon) {
          navigator.sendBeacon('/okmcat/api/track-outbound', new Blob([body], { type: 'application/json' }));
        } else {
          void fetch('/okmcat/api/track-outbound', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body,
            keepalive: true,
          });
        }
      } catch {
      }
    });
  });
}

interface GhAssetInfo {
  name: string;
  browser_download_url: string;
  size: number;
}

interface GhMetaCache {
  at: number;
  stars: number | null;
  tag: string | null;
  assets: GhAssetInfo[];
  blockedUntil?: number;
}

const GH_META_CACHE_KEY = 'okmcat_gh_meta_v1';
const GH_META_TTL_MS = 6 * 60 * 60 * 1000;

function readGhMetaCache(): GhMetaCache | null {
  try {
    const raw = window.localStorage.getItem(GH_META_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as GhMetaCache;
    return parsed && typeof parsed.at === 'number' ? parsed : null;
  } catch {
    return null;
  }
}

function writeGhMetaCache(meta: GhMetaCache): void {
  try {
    window.localStorage.setItem(GH_META_CACHE_KEY, JSON.stringify(meta));
  } catch {
  }
}

function applyGhMeta(meta: GhMetaCache): void {
  const tag = meta.tag ?? undefined;
  const ghAssets = Array.isArray(meta.assets) ? meta.assets : [];
  if (tag && tag !== LOCAL_MIRROR_VERSION && ghAssets.length >= 2) {
    const defaults = buildDefaultAssets();
    const find = (pred: (n: string) => boolean) => ghAssets.find((a) => pred(a.name));
    const a65 = find((n) => n.endsWith('-x64-setup.exe') && !n.includes('108key'));
    const aMac = find((n) => n.endsWith('-macos-universal.dmg'));

    const updated: ReleaseAssetMap = {
      win65: a65
        ? { name: a65.name, primaryUrl: a65.browser_download_url, ghUrl: a65.browser_download_url, sizeText: formatBytesMB(a65.size) }
        : defaults.win65,
      macos: aMac
        ? { name: aMac.name, primaryUrl: aMac.browser_download_url, ghUrl: aMac.browser_download_url, sizeText: formatBytesMB(aMac.size) }
        : defaults.macos,
    };
    applyReleaseUI(tag, updated);
  }
}

async function syncGithubMetadata(): Promise<void> {
  const cached = readGhMetaCache();
  if (cached) {
    applyGhMeta(cached);
    const fresh = Date.now() - cached.at < GH_META_TTL_MS;
    const blocked = typeof cached.blockedUntil === 'number' && Date.now() < cached.blockedUntil;
    if (fresh || blocked) return;
  }

  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 4500);
  try {
    const [repoRes, relRes] = await Promise.all([
      fetch('https://api.github.com/repos/XCM-huanyou/OkmCat', { signal: controller.signal }),
      fetch('https://api.github.com/repos/XCM-huanyou/OkmCat/releases/latest', { signal: controller.signal }),
    ]);

    if (repoRes.status === 403 || relRes.status === 403) {
      const resetHeader = repoRes.headers.get('x-ratelimit-reset') ?? relRes.headers.get('x-ratelimit-reset');
      const resetMs = resetHeader ? Number(resetHeader) * 1000 : NaN;
      writeGhMetaCache({
        at: cached?.at ?? 0,
        stars: cached?.stars ?? null,
        tag: cached?.tag ?? null,
        assets: cached?.assets ?? [],
        blockedUntil: Number.isFinite(resetMs) ? resetMs : Date.now() + 60 * 60 * 1000,
      });
      return;
    }

    const next: GhMetaCache = { at: Date.now(), stars: null, tag: null, assets: [] };
    if (repoRes.ok) {
      const repo = await repoRes.json();
      if (typeof repo.stargazers_count === 'number') next.stars = repo.stargazers_count;
    }
    if (relRes.ok) {
      const rel = await relRes.json();
      if (typeof rel.tag_name === 'string') next.tag = rel.tag_name;
      if (Array.isArray(rel.assets)) {
        next.assets = rel.assets.map((a: GhAssetInfo) => ({
          name: a.name,
          browser_download_url: a.browser_download_url,
          size: a.size,
        }));
      }
    }
    writeGhMetaCache(next);
    applyGhMeta(next);
  } catch {
  } finally {
    window.clearTimeout(timer);
  }
}

function initPlayground(): void {
  const canvas = document.getElementById('okmcat-canvas') as HTMLCanvasElement | null;
  const canvas3d = document.getElementById('okmcat-canvas-3d') as HTMLCanvasElement | null;
  const viewport = document.getElementById('canvas-viewport') as HTMLDivElement | null;
  if (!canvas || !viewport) return;

  const engine = new OkmCatEngine(canvas, { embedded: true });
  let engine3d: OkmCatEngine3D | null = null;
  let loading3d: Promise<void> | null = null;
  let webgl3dBlocked = false;
  let active3d = false;
  let preferredRenderMode: '3d' | '2d' = '3d';
  let currentCollar: CollarColorId = 'red';
  let headphonesOn = true;
  let orbitMode = false;
  let orbitDragging = false;
  let lastOrbitX = 0;
  let lastOrbitY = 0;

  let currentLayout: KeyboardLayoutId = '65';
  let currentOrient: KeyboardOrientation = 'cat';
  let currentSkinId = 'okcat';
  let currentTailMode: TailKeyMode = 'smart';
  let currentTailKeyIds: string[] = [...DEFAULT_TAIL_KEY_IDS];
  let tailPickerOpen = false;
  let tailPickerHintOverride: (() => string) | null = null;
  let autoDemoRunning = true;
  let autoDemoTimer: number | null = null;

  const statusPill = document.getElementById('stage-status-pill');
  const stageHint = document.getElementById('stage-hint');
  const webTailPickerBar = document.getElementById('web-tail-picker-bar');
  const webTailPickerTitle = document.getElementById('web-tail-picker-title');
  const btnWebTailPicker = document.getElementById('btn-web-tail-picker');
  const btnWebTailDone = document.getElementById('btn-web-tail-done');
  const webCollarRow = document.getElementById('web-collar-row');
  const btnWebHeadphones = document.getElementById('btn-web-headphones');
  const btnWebOrbit = document.getElementById('btn-web-orbit');

  // 首次进入默认装扮: 戴上耳机 + 红色毛线项圈(同步按钮高亮与2D引擎状态)
  engine.setHeadphones(headphonesOn);
  btnWebHeadphones?.classList.toggle('active', headphonesOn);
  document.querySelectorAll<HTMLButtonElement>('[data-web-collar]').forEach((b) => {
    b.classList.toggle('active', b.dataset.webCollar === currentCollar);
  });

  const KEYBOARD_BODY_THEME: Record<string, { deep: string; tint: string }> = {
    'ok-hesui': { deep: '#7e1812', tint: '#c62e24' },
    tuxedo: { deep: '#23262c', tint: '#7d838f' },
    siamese: { deep: '#4a382c', tint: '#f3eadb' },
    okpanda: { deep: '#2a2e33', tint: '#a8b0b8' },
  };

  const getActiveSkin = () => BUILTIN_WEB_CATS.find((c) => c.id === currentSkinId) ?? BUILTIN_WEB_CATS[0];

  const wants3D = () =>
    Boolean(canvas3d) &&
    preferredRenderMode === '3d' &&
    !tailPickerOpen &&
    !webgl3dBlocked;

  const sync3DState = () => {
    if (!engine3d) return;
    engine3d.showKeyBubbles = engine.showKeyBubbles;
    engine3d.setRenderStyle('3d');
    engine3d.setCatSkin(getActiveSkin());
    engine3d.setCollar(currentCollar);
    engine3d.setHeadphones(headphonesOn);
    engine3d.setKeyboardConfig(currentLayout, currentOrient);
    engine3d.setTailKeyConfig(currentTailMode, currentTailKeyIds);
    engine3d.setPrivacyMode(engine.privacyMode);
    const activeSkin = getActiveSkin();
    const kbBody = KEYBOARD_BODY_THEME[activeSkin.id];
    const kbDeep = kbBody?.deep || activeSkin.accentSideColor || activeSkin.accentColor || '#1b62b8';
    const kbTint = kbBody?.tint || activeSkin.accentColor || '#2f8de8';
    engine3d.setKeyboardTheme(kbDeep, kbTint);
    engine3d.setKeyboardDragon(activeSkin.id === 'ok-hesui');
  };

  const syncRenderEngine = () => {
    const use3d = wants3D();
    document.querySelectorAll<HTMLButtonElement>('[data-web-rendermode]').forEach((b) => {
      b.classList.toggle('active', b.dataset.webRendermode === preferredRenderMode);
    });
    webCollarRow?.classList.toggle('hidden', !use3d);
    btnWebOrbit?.classList.toggle('hidden', !use3d);
    if (!use3d) {
      orbitMode = false;
      orbitDragging = false;
      btnWebOrbit?.classList.remove('active');
      viewport.classList.remove('orbit-active', 'orbit-dragging');
      if (active3d) {
        engine3d?.stop();
        canvas3d?.classList.add('hidden');
        canvas.classList.remove('hidden');
        engine.resize();
        engine.start();
        active3d = false;
      }
      return;
    }

    if (engine3d && canvas3d) {
      sync3DState();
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

    if (canvas3d && !loading3d) {
      loading3d = import('../../src/catEngine3d')
        .then(({ OkmCatEngine3D }) => {
          engine3d = new OkmCatEngine3D(canvas3d, { embedded: true });
          sync3DState();
          syncRenderEngine();
        })
        .catch(() => {
          webgl3dBlocked = true;
          preferredRenderMode = '2d';
          syncRenderEngine();
        })
        .finally(() => {
          loading3d = null;
        });
    }
  };

  const updateStatusPill = () => {
    if (!statusPill) return;
    const layoutText = i18n.fmt.layout(currentLayout);
    const orientText = i18n.fmt.orient(currentOrient);
    const modeTag = wants3D() ? '3D' : '2D';
    statusPill.textContent = `${modeTag} · ${layoutText} · ${orientText} · ${i18n.tailModeShort[currentTailMode]}`;
  };

  const syncTailUI = () => {
    engine.setTailKeyConfig(currentTailMode, currentTailKeyIds);
    engine3d?.setTailKeyConfig(currentTailMode, currentTailKeyIds);
    document.querySelectorAll<HTMLButtonElement>('[data-web-tailmode]').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.webTailmode === currentTailMode);
    });
    if (btnWebTailPicker) {
      btnWebTailPicker.classList.toggle('active', tailPickerOpen);
      btnWebTailPicker.querySelector('.chip-label')!.textContent = i18n.fmt.tailPickerBtn(tailPickerOpen, currentTailKeyIds.length);
    }
    if (webTailPickerBar) {
      webTailPickerBar.classList.toggle('hidden', !tailPickerOpen);
    }
    if (stageHint) {
      stageHint.style.display = tailPickerOpen ? 'none' : '';
    }
    if (webTailPickerTitle) {
      webTailPickerTitle.textContent = tailPickerHintOverride
        ? tailPickerHintOverride()
        : i18n.fmt.tailPickerTitleDefault(currentTailKeyIds.length);
    }
    updateStatusPill();
  };

  const setTailPickerOpen = (open: boolean) => {
    tailPickerOpen = open;
    tailPickerHintOverride = null;
    if (open) {
      if (autoDemoRunning) stopAutoDemo();
      currentTailMode = 'custom';
    } else {
      viewport.classList.remove('tail-key-hover');
    }
    engine.setTailPickerActive(open);
    syncRenderEngine();
    syncTailUI();
  };

  const toggleWebTailKey = (specId: string, label?: string) => {
    const idx = currentTailKeyIds.indexOf(specId);
    let added = false;
    if (idx >= 0) {
      currentTailKeyIds.splice(idx, 1);
    } else {
      currentTailKeyIds.push(specId);
      added = true;
    }
    currentTailMode = 'custom';
    const keyText = label || specId.toUpperCase();
    const count = currentTailKeyIds.length;
    tailPickerHintOverride = () =>
      added ? i18n.fmt.tailKeyAdded(keyText, count) : i18n.fmt.tailKeyRemoved(keyText, count);
    syncTailUI();
    if (added) {
      engine.previewTailTap(specId);
    }
  };

  engine.setCatAppearance(BUILTIN_WEB_CATS[0].id, BUILTIN_WEB_CATS[0]);
  engine.setKeyboardConfig(currentLayout, currentOrient);
  engine.start();
  syncTailUI();
  syncRenderEngine();

  const ro = new ResizeObserver(() => {
    engine.resize();
    engine3d?.resize();
  });
  ro.observe(viewport);

  document.querySelectorAll<HTMLButtonElement>('[data-web-rendermode]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const m = btn.dataset.webRendermode === '2d' ? '2d' : '3d';
      preferredRenderMode = m;
      if (m === '3d' && tailPickerOpen) {
        setTailPickerOpen(false);
      }
      syncRenderEngine();
      updateStatusPill();
    });
  });

  btnWebHeadphones?.addEventListener('click', () => {
    headphonesOn = !headphonesOn;
    btnWebHeadphones.classList.toggle('active', headphonesOn);
    engine.setHeadphones(headphonesOn);
    engine3d?.setHeadphones(headphonesOn);
  });

  document.querySelectorAll<HTMLButtonElement>('[data-web-collar]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const raw = btn.dataset.webCollar;
      const c: CollarColorId =
        raw === 'red' || raw === 'blue' || raw === 'pink' || raw === 'green' ? raw : 'none';
      currentCollar = c;
      engine3d?.setCollar(c);
      document.querySelectorAll<HTMLButtonElement>('[data-web-collar]').forEach((b) => {
        b.classList.toggle('active', b.dataset.webCollar === c);
      });
    });
  });

  btnWebOrbit?.addEventListener('click', () => {
    if (!active3d) return;
    orbitMode = !orbitMode;
    btnWebOrbit.classList.toggle('active', orbitMode);
    viewport.classList.toggle('orbit-active', orbitMode);
    if (!orbitMode) {
      orbitDragging = false;
      viewport.classList.remove('orbit-dragging');
      engine3d?.resetOrbit();
    }
  });

  const skinHost = document.getElementById('skin-pills');
  const syncSkinLabels = () => {
    if (!skinHost) return;
    skinHost.querySelectorAll<HTMLButtonElement>('.skin-btn').forEach((btn) => {
      const id = btn.dataset.skinId || '';
      const skin = BUILTIN_WEB_CATS.find((c) => c.id === id);
      if (skin) {
        const displayName = i18n.skins[skin.id] || skin.name;
        btn.innerHTML = `<i class="skin-dot" style="background:${skin.furColor || '#3d8bff'}"></i>`;
        const nameEl = document.createElement('span');
        nameEl.textContent = displayName;
        btn.appendChild(nameEl);
      }
    });
  };
  if (skinHost) {
    BUILTIN_WEB_CATS.forEach((skin) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `skin-btn${skin.id === currentSkinId ? ' active' : ''}`;
      btn.dataset.skinId = skin.id;
      btn.innerHTML = `<i class="skin-dot" style="background:${skin.furColor || '#3d8bff'}"></i>`;
        const nameEl2 = document.createElement('span');
        nameEl2.textContent = i18n.skins[skin.id] || skin.name;
        btn.appendChild(nameEl2);
      btn.addEventListener('click', () => {
        currentSkinId = skin.id;
        engine.setCatAppearance(skin.id, skin);
        engine.setHeadphones(headphonesOn);
        engine3d?.setCatSkin(skin);
        performanceMode.setFestive(skin.id === 'ok-hesui');
        document.documentElement.style.setProperty(
          '--menu-tint',
          skin.id === 'ok-hesui' ? '#e8b84b' : '#60a5ff',
        );
        document.documentElement.style.setProperty(
          '--menu-accent',
          skin.id === 'ok-hesui' ? '#bf2d1f' : '#3d8bff',
        );
        engine3d?.setHeadphones(headphonesOn);
        syncRenderEngine();
        updateStatusPill();
        skinHost.querySelectorAll('.skin-btn').forEach((el) => {
          el.classList.toggle('active', (el as HTMLElement).dataset.skinId === skin.id);
        });
      });
      skinHost.appendChild(btn);
    });
  }

  const setLayout = (layout: KeyboardLayoutId) => {
    currentLayout = layout;
    engine.setKeyboardConfig(currentLayout, currentOrient);
    engine3d?.setKeyboardConfig(currentLayout, currentOrient);
    document.querySelectorAll('[data-layout]').forEach((el) => {
      el.classList.toggle('active', (el as HTMLElement).dataset.layout === layout);
    });
    updateStatusPill();
  };

  const setOrient = (orient: KeyboardOrientation) => {
    currentOrient = orient;
    engine.setKeyboardConfig(currentLayout, currentOrient);
    engine3d?.setKeyboardConfig(currentLayout, currentOrient);
    document.querySelectorAll('[data-orient]').forEach((el) => {
      el.classList.toggle('active', (el as HTMLElement).dataset.orient === orient);
    });
    updateStatusPill();
  };

  document.querySelectorAll('[data-layout]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const val = (btn as HTMLElement).dataset.layout === '108' ? '108' : '65';
      setLayout(val);
    });
  });

  document.querySelectorAll('[data-orient]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const val = (btn as HTMLElement).dataset.orient === 'viewer' ? 'viewer' : 'cat';
      setOrient(val);
    });
  });

  document.querySelectorAll<HTMLButtonElement>('[data-web-tailmode]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const val = btn.dataset.webTailmode;
      if (val === 'smart' || val === 'custom' || val === 'edge' || val === 'off') {
        currentTailMode = val;
        if (val !== 'custom' && tailPickerOpen) {
          setTailPickerOpen(false);
        } else {
          syncTailUI();
        }
      }
    });
  });

  btnWebTailPicker?.addEventListener('click', () => {
    setTailPickerOpen(!tailPickerOpen);
  });

  btnWebTailDone?.addEventListener('click', (e) => {
    e.stopPropagation();
    setTailPickerOpen(false);
  });

  webTailPickerBar?.addEventListener('pointerdown', (e) => {
    e.stopPropagation();
  });

  webTailPickerBar?.addEventListener('click', (e) => {
    const presetBtn = (e.target as HTMLElement).closest<HTMLElement>('[data-web-tailpreset]');
    if (!presetBtn) return;
    e.stopPropagation();
    const preset = presetBtn.dataset.webTailpreset;
    if (preset === 'office') {
      currentTailKeyIds = [...TAIL_KEY_PRESETS.office.ids];
      const count = currentTailKeyIds.length;
      tailPickerHintOverride = () => i18n.fmt.tailPresetApplied('office', count);
    } else if (preset === 'rightFn') {
      currentTailKeyIds = [...TAIL_KEY_PRESETS.rightFn.ids];
      const count = currentTailKeyIds.length;
      tailPickerHintOverride = () => i18n.fmt.tailPresetApplied('rightFn', count);
    } else if (preset === 'edgeMods') {
      currentTailKeyIds = [...TAIL_KEY_PRESETS.edgeMods.ids];
      const count = currentTailKeyIds.length;
      tailPickerHintOverride = () => i18n.fmt.tailPresetApplied('edgeMods', count);
    } else if (preset === 'clear') {
      currentTailKeyIds = [];
      tailPickerHintOverride = () => i18n.fmt.tailCleared();
    }
    currentTailMode = 'custom';
    syncTailUI();
    if (currentTailKeyIds.length > 0) {
      engine.previewTailTap(currentTailKeyIds[0]);
    }
  });

  const try108Btn = document.getElementById('try-108-btn');
  if (try108Btn) {
    try108Btn.addEventListener('click', () => {
      setLayout('108');
      setOrient('viewer');
      document.getElementById('playground')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      startAutoDemo();
    });
  }

  document.querySelectorAll('[data-backdrop]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const mode = (btn as HTMLElement).dataset.backdrop === 'light' ? 'light' : 'dark';
      viewport.classList.toggle('backdrop-light', mode === 'light');
      viewport.classList.toggle('backdrop-dark', mode === 'dark');
      document.querySelectorAll('[data-backdrop]').forEach((b) => {
        b.classList.toggle('active', (b as HTMLElement).dataset.backdrop === mode);
      });
    });
  });

  const btnBubbles = document.getElementById('btn-bubbles');
  if (btnBubbles) {
    btnBubbles.addEventListener('click', () => {
      engine.showKeyBubbles = !engine.showKeyBubbles;
      if (engine3d) engine3d.showKeyBubbles = engine.showKeyBubbles;
      btnBubbles.classList.toggle('active', engine.showKeyBubbles);
    });
  }

  let purrEnabled = true;
  const btnPurr = document.getElementById('btn-purr');
  if (btnPurr) {
    btnPurr.addEventListener('click', () => {
      purrEnabled = !purrEnabled;
      catAudio.setEnabled(purrEnabled);
      btnPurr.classList.toggle('active', purrEnabled);
    });
  }

  const btnPrivacy = document.getElementById('btn-privacy-demo');
  const pwdInput = document.getElementById('web-pwd-test') as HTMLInputElement | null;
  let manualPrivacyPinned = false;
  let pwdInputFocused = false;
  const syncPrivacyState = () => {
    const active = manualPrivacyPinned || pwdInputFocused;
    engine.setPrivacyMode(active);
    engine3d?.setPrivacyMode(active);
    if (btnPrivacy) {
      btnPrivacy.classList.toggle('active', active);
      btnPrivacy.querySelector('.chip-label')!.textContent = i18n.fmt.privacyBtn(active);
    }
  };
  if (btnPrivacy) {
    btnPrivacy.addEventListener('click', () => {
      manualPrivacyPinned = !manualPrivacyPinned;
      if (manualPrivacyPinned && autoDemoRunning) stopAutoDemo();
      syncPrivacyState();
    });
  }
  if (pwdInput) {
    pwdInput.addEventListener('focus', () => {
      pwdInputFocused = true;
      if (autoDemoRunning) stopAutoDemo();
      syncPrivacyState();
    });
    pwdInput.addEventListener('blur', () => {
      pwdInputFocused = false;
      syncPrivacyState();
    });
    pwdInput.addEventListener('keydown', () => {
      engine.onPrivacyTyping();
      engine3d?.onPrivacyTyping();
    });
  }

  const ensureCatForEmotion = () => {
    if (autoDemoRunning) stopAutoDemo();
    if (manualPrivacyPinned) {
      manualPrivacyPinned = false;
      syncPrivacyState();
    }
  };
  document.getElementById('btn-curious-demo')?.addEventListener('click', () => {
    ensureCatForEmotion();
    engine.triggerCuriousDemo(3600);
    engine3d?.triggerCuriousDemo(3.6);
  });
  document.getElementById('btn-cross-demo')?.addEventListener('click', () => {
    ensureCatForEmotion();
    engine.triggerCrossDemo();
    engine3d?.triggerCrossDemo();
  });
  document.getElementById('btn-sleep-demo')?.addEventListener('click', () => {
    ensureCatForEmotion();
    engine.triggerSleepDemo();
    engine3d?.triggerSleepDemo();
  });
  performanceMode.isPrivacy = () => engine.privacyMode;
  performanceMode.onSaveRequest = (url) => {
    window.open(url, '_blank', 'noopener');
  };
  performanceMode.onPanelBottomChanged = (px) => {
    engine.setTopReserved(px);
    engine3d?.setTopReserved(px);
  };
  const syncPerfLabels = () => {
    performanceMode.setLabels({
      title: i18n.text['pg.perfPanelTitle'] ?? '🎹 演奏模式',
      record: i18n.text['pg.perfRecord'] ?? '录制演奏',
      play: i18n.text['pg.perfPlay'] ?? '播放演奏',
      stop: i18n.text['pg.perfStop'] ?? '停止',
      hide: i18n.text['pg.perfHide'] ?? '隐藏面板',
      show: i18n.text['pg.perfShow'] ?? '显示面板',
    });
  };
  syncPerfLabels();
  localeListeners.push(syncPerfLabels);
  document.getElementById('btn-perform-demo')?.addEventListener('click', () => {
    const next = !performanceMode.isActive();
    if (next) ensureCatForEmotion();
    performanceMode.setActive(next);
    document.getElementById('btn-perform-demo')?.classList.toggle('active', next);
  });
  document.getElementById('try-perform-btn')?.addEventListener('click', () => {
    document.getElementById('playground')?.scrollIntoView({ behavior: 'smooth' });
    if (!performanceMode.isActive()) {
      document.getElementById('btn-perform-demo')?.click();
    }
  });

  const chatLog = document.getElementById('chat-log');
  const chatInput = document.getElementById('chat-input') as HTMLInputElement | null;
  const appendChat = (who: 'me' | 'cat', text: string) => {
    if (!chatLog) return;
    const row = document.createElement('div');
    row.className = `chat-msg ${who}`;
    const bubble = document.createElement('span');
    bubble.className = 'chat-bubble';
    bubble.textContent = who === 'cat' ? `🐱 ${text}` : text;
    row.appendChild(bubble);
    chatLog.appendChild(row);
    while (chatLog.children.length > 30) chatLog.removeChild(chatLog.firstChild!);
    chatLog.scrollTop = chatLog.scrollHeight;
  };
  const sendChat = (raw?: string) => {
    const text = (raw ?? chatInput?.value ?? '').trim();
    if (!text) return;
    if (chatInput) chatInput.value = '';
    appendChat('me', text);
    const reply = getPraiseReply(text);
    window.setTimeout(() => {
      appendChat('cat', reply.text);
      showPraiseBubble(reply.text);
      catAudio.speakText(reply.text);
      ensureCatForEmotion();
      engine.triggerCuriousDemo(2600);
      engine3d?.triggerCuriousDemo(2.6);
    }, 380);
  };
  document.getElementById('btn-chat-send')?.addEventListener('click', () => sendChat());
  chatInput?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      sendChat();
    }
  });
  document.querySelectorAll<HTMLButtonElement>('[data-chat-quick]').forEach((btn) => {
    btn.addEventListener('click', () => sendChat(btn.dataset.chatQuick ?? ''));
  });
  appendChat('cat', i18n.text['pg.chatHello'] ?? '你好呀！想被夸什么？');

  const scaleSlider = document.getElementById('web-scale-slider') as HTMLInputElement | null;
  const scaleValBtn = document.getElementById('web-scale-val');
  const applyScalePct = (pct: number) => {
    const clamped = Math.max(20, Math.min(150, Math.round(pct)));
    engine.setRenderScale(clamped / 100);
    engine3d?.setRenderScale(clamped / 100);
    if (scaleSlider) scaleSlider.value = String(clamped);
    if (scaleValBtn) scaleValBtn.textContent = `${clamped}%`;
  };
  if (scaleSlider) {
    scaleSlider.addEventListener('input', () => applyScalePct(Number(scaleSlider.value)));
  }
  if (scaleValBtn) {
    scaleValBtn.addEventListener('click', () => applyScalePct(100));
  }

  const btnAutoDemo = document.getElementById('btn-auto-demo');
  const DEMO_SCRIPT: Array<{ type: 'key'; vk: number; hold: number; gap: number } | { type: 'mouse'; btn: 'left' | 'right'; hold: number; gap: number }> = [
    { type: 'key', vk: 0x4b, hold: 90, gap: 165 },
    { type: 'key', vk: 0x55, hold: 85, gap: 155 },
    { type: 'key', vk: 0x52, hold: 90, gap: 160 },
    { type: 'key', vk: 0x4f, hold: 85, gap: 170 },
    { type: 'key', vk: 0x43, hold: 90, gap: 160 },
    { type: 'key', vk: 0x41, hold: 85, gap: 155 },
    { type: 'key', vk: 0x54, hold: 95, gap: 220 },
    { type: 'key', vk: 0x20, hold: 90, gap: 260 },
    { type: 'mouse', btn: 'left', hold: 240, gap: 360 },
    { type: 'mouse', btn: 'right', hold: 240, gap: 420 },
    { type: 'key', vk: 0x48, hold: 80, gap: 150 },
    { type: 'key', vk: 0x49, hold: 85, gap: 180 },
    { type: 'key', vk: 0x0d, hold: 110, gap: 680 },
  ];
  let demoStep = 0;

  const stopAutoDemo = () => {
    autoDemoRunning = false;
    if (autoDemoTimer !== null) {
      window.clearTimeout(autoDemoTimer);
      autoDemoTimer = null;
    }
    if (btnAutoDemo) {
      btnAutoDemo.classList.remove('active');
      btnAutoDemo.querySelector('.chip-label')!.textContent = i18n.fmt.autoDemoBtn(false);
    }
  };

  const runDemoTick = () => {
    if (!autoDemoRunning) return;
    const item = DEMO_SCRIPT[demoStep % DEMO_SCRIPT.length];
    demoStep += 1;
    if (item.type === 'key') {
      engine.onKeyDown(item.vk, false);
      engine3d?.onKeyDown(item.vk, false);
      window.setTimeout(() => {
        engine.onKeyUp(item.vk);
        engine3d?.onKeyUp(item.vk);
      }, item.hold);
    } else {
      engine.onMouseDown(item.btn);
      engine3d?.onMouseDown(item.btn);
      window.setTimeout(() => {
        engine.onMouseUp(item.btn);
        engine3d?.onMouseUp(item.btn);
      }, item.hold);
    }
    autoDemoTimer = window.setTimeout(runDemoTick, item.gap);
  };

  const startAutoDemo = () => {
    if (autoDemoTimer !== null) window.clearTimeout(autoDemoTimer);
    autoDemoRunning = true;
    if (btnAutoDemo) {
      btnAutoDemo.classList.add('active');
      btnAutoDemo.querySelector('.chip-label')!.textContent = i18n.fmt.autoDemoBtn(true);
    }
    autoDemoTimer = window.setTimeout(runDemoTick, 240);
  };

  localeListeners.push(() => {
    syncSkinLabels();
    syncTailUI();
    syncPrivacyState();
    if (btnAutoDemo) {
      btnAutoDemo.querySelector('.chip-label')!.textContent = i18n.fmt.autoDemoBtn(autoDemoRunning);
    }
  });

  if (btnAutoDemo) {
    btnAutoDemo.addEventListener('click', () => {
      if (autoDemoRunning) stopAutoDemo();
      else startAutoDemo();
    });
  }

  const btnMouseDemo = document.getElementById('btn-mouse-demo');
  if (btnMouseDemo) {
    btnMouseDemo.addEventListener('click', () => {
      stopAutoDemo();
      engine.onMouseDown('left');
      engine3d?.onMouseDown('left');
      window.setTimeout(() => {
        engine.onMouseUp('left');
        engine3d?.onMouseUp('left');
        window.setTimeout(() => {
          engine.onMouseDown('right');
          engine3d?.onMouseDown('right');
          window.setTimeout(() => {
            engine.onMouseUp('right');
            engine3d?.onMouseUp('right');
          }, 320);
        }, 120);
      }, 320);
    });
  }

  window.addEventListener('keydown', (e) => {
    const tag = (e.target as HTMLElement | null)?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;
    if (engine.privacyMode) {
      if (autoDemoRunning) stopAutoDemo();
      engine.onPrivacyTyping();
      engine3d?.onPrivacyTyping();
      return;
    }
    const vk = keyboardEventToVk(e);
    if (vk !== null) {
      if (autoDemoRunning) stopAutoDemo();
      if (tailPickerOpen) {
        if (['Space', 'Tab', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
          e.preventDefault();
        }
        if (!e.repeat) {
          const spec = resolveKeyByVk(vk, currentLayout);
          if (spec) {
            toggleWebTailKey(spec.id, spec.bubble || spec.label);
          }
        }
        return;
      }
      engine.onKeyDown(vk, e.repeat);
      engine3d?.onKeyDown(vk, e.repeat);
      performanceMode.handleKeyDown(vk, e.repeat);
    }
  });

  window.addEventListener('keyup', (e) => {
    if (tailPickerOpen) return;
    const vk = keyboardEventToVk(e);
    if (vk !== null) {
      engine.onKeyUp(vk);
      engine3d?.onKeyUp(vk);
      performanceMode.handleKeyUp(vk);
    }
  });

  window.addEventListener('pointermove', (e) => {
    if (active3d && orbitMode && orbitDragging) {
      const dx = e.clientX - lastOrbitX;
      const dy = e.clientY - lastOrbitY;
      lastOrbitX = e.clientX;
      lastOrbitY = e.clientY;
      engine3d?.addOrbitDelta(-dx * 0.45, dy * 0.30);
      return;
    }

    const rect = viewport.getBoundingClientRect();
    if (rect.width < 4 || rect.height < 4) return;
    const insideViewport =
      e.clientX >= rect.left &&
      e.clientX <= rect.right &&
      e.clientY >= rect.top &&
      e.clientY <= rect.bottom;

    if (active3d && engine3d) {
      const overHead = engine3d.onPointerMove(e.clientX, e.clientY, insideViewport, !orbitMode);
      viewport.classList.toggle('petting', overHead && !orbitMode);
      return;
    }

    if (tailPickerOpen) {
      if (insideViewport) {
        const hit = engine.hitTestKeyAtClientPoint(e.clientX, e.clientY);
        engine.setTailPickerHover(hit ? hit.id : null);
        viewport.classList.toggle('tail-key-hover', Boolean(hit));
      } else {
        engine.setTailPickerHover(null);
        viewport.classList.remove('tail-key-hover');
      }
      viewport.classList.remove('petting');
      return;
    }

    const { w: lw, h: lh } = engine.getLogicalSize();
    const fit = Math.min((rect.width * 0.86) / lw, (rect.height * 0.86) / lh);
    const drawW = lw * fit;
    const drawH = lh * fit;
    const ox = (rect.width - drawW) * 0.5;
    const oy = (rect.height - drawH) * 0.52;
    const relX = (e.clientX - rect.left - ox) / Math.max(1, drawW);
    const relY = (e.clientY - rect.top - oy) / Math.max(1, drawH);

    const overHead =
      insideViewport && relX >= 0.30 && relX <= 0.72 && relY >= 0.14 && relY <= 0.52;
    viewport.classList.toggle('petting', overHead);
    engine.onWindowCursor(relX, relY, overHead);
    engine.onPointerSpeedSample(e.clientX / 1440, e.clientY / 1440);

    if (insideViewport) {
      const nx = Math.max(0, Math.min(1, (e.clientX - rect.left) / Math.max(1, rect.width)));
      const ny = Math.max(0, Math.min(1, (e.clientY - rect.top) / Math.max(1, rect.height)));
      engine.onGlobalMouseMove(nx, ny);
    }
  });

  viewport.addEventListener('pointerleave', () => {
    viewport.classList.remove('petting');
    viewport.classList.remove('tail-key-hover');
    engine.setTailPickerHover(null);
  });

  viewport.addEventListener('pointerdown', (e) => {
    if (active3d && orbitMode) {
      orbitDragging = true;
      lastOrbitX = e.clientX;
      lastOrbitY = e.clientY;
      viewport.classList.add('orbit-dragging');
      viewport.setPointerCapture(e.pointerId);
      return;
    }
    if (autoDemoRunning) stopAutoDemo();
    if (tailPickerOpen && e.button === 0) {
      const hit = engine.hitTestKeyAtClientPoint(e.clientX, e.clientY);
      if (hit) {
        e.preventDefault();
        toggleWebTailKey(hit.id, hit.bubble || hit.label);
        return;
      }
    }
    const btnName = e.button === 2 ? 'right' : e.button === 1 ? 'middle' : 'left';
    engine.onMouseDown(btnName);
    engine3d?.onMouseDown(btnName);
  });

  window.addEventListener('pointerup', (e) => {
    if (orbitDragging) {
      orbitDragging = false;
      viewport.classList.remove('orbit-dragging');
      return;
    }
    const btnName = e.button === 2 ? 'right' : e.button === 1 ? 'middle' : 'left';
    engine.onMouseUp(btnName);
    engine3d?.onMouseUp(btnName);
  });

  viewport.addEventListener('contextmenu', (e) => {
    e.preventDefault();
  });

  viewport.addEventListener('wheel', () => {
    engine.onMouseWheel();
    engine3d?.onMouseWheel();
  }, { passive: true });

  startAutoDemo();
}

function initMcpCodeTabs(): void {
  let active: 'win' | 'mac' | 'http' = 'win';
  const codeEl = document.getElementById('mcp-code');
  const copyBtn = document.getElementById('copy-mcp-btn');

  const render = (key: 'win' | 'mac' | 'http') => {
    active = key;
    if (codeEl) codeEl.innerHTML = i18n.mcpSnippets[key].html;
  };
  render('win');
  localeListeners.push(() => render(active));

  document.querySelectorAll('[data-mcp-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const raw = (btn as HTMLElement).dataset.mcpTab;
      const key: 'win' | 'mac' | 'http' = raw === 'mac' || raw === 'http' ? raw : 'win';
      document.querySelectorAll('[data-mcp-tab]').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      render(key);
    });
  });

  // 下载区「安装帮助」分类标签页切换(Windows / macOS / Linux / 游戏与直播)
  document.querySelectorAll('[data-help-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const key = (btn as HTMLElement).dataset.helpTab || 'win';
      document.querySelectorAll('[data-help-tab]').forEach((b) => {
        const active = b === btn;
        b.classList.toggle('active', active);
        b.setAttribute('aria-selected', active ? 'true' : 'false');
      });
      document.querySelectorAll<HTMLElement>('[data-help-panel]').forEach((panel) => {
        panel.hidden = panel.dataset.helpPanel !== key;
      });
    });
  });

  if (copyBtn) {
    copyBtn.addEventListener('click', () => {
      navigator.clipboard.writeText(i18n.mcpSnippets[active].raw).then(() => {
        copyBtn.textContent = i18n.fmt.copied();
        window.setTimeout(() => {
          copyBtn.textContent = i18n.fmt.copyConfig();
        }, 1600);
      });
    });
  }

  const xattrBtn = document.getElementById('copy-xattr-btn');
  if (xattrBtn) {
    xattrBtn.addEventListener('click', () => {
      navigator.clipboard.writeText('xattr -cr /Applications/OkmCat.app && open /Applications/OkmCat.app').then(() => {
        xattrBtn.textContent = i18n.fmt.copied();
        window.setTimeout(() => {
          xattrBtn.textContent = i18n.fmt.copyCmd();
        }, 1600);
      });
    });
  }

  document.querySelectorAll('.prompt-chip').forEach((chip) => {
    chip.addEventListener('click', () => {
      const prompt = (chip as HTMLElement).dataset.prompt || '';
      const em = chip.querySelector('em');
      navigator.clipboard.writeText(prompt).then(() => {
        if (em) {
          em.textContent = i18n.fmt.copied();
          window.setTimeout(() => {
            em.textContent = i18n.fmt.copyShort();
          }, 1500);
        }
      });
    });
  });
}

function initPolish(): void {
  document.querySelectorAll('.stage-card').forEach((card) => {
    card.addEventListener('pointermove', (e) => {
      const ev = e as PointerEvent;
      const rect = card.getBoundingClientRect();
      (card as HTMLElement).style.setProperty('--mx', `${ev.clientX - rect.left}px`);
      (card as HTMLElement).style.setProperty('--my', `${ev.clientY - rect.top}px`);
    });
  });

  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) entry.target.classList.add('visible');
      });
    },
    { threshold: 0.01 }
  );
  document.querySelectorAll('.reveal').forEach((el) => observer.observe(el));

  if (window.location.hash) {
    const target = document.querySelector(window.location.hash);
    if (target) {
      target.classList.add('visible');
      target.closest('.reveal')?.classList.add('visible');
    }
  }
}

function initLanguageSwitcher(): void {
  document.querySelectorAll<HTMLButtonElement>('[data-lang]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const lang = btn.dataset.lang;
      if (lang === 'zh' || lang === 'en' || lang === 'ja') {
        setLocale(lang, true);
      }
    });
  });
}

interface GrowthPoint {
  ts: number;
  label: string;
  short: string;
  downloads: number;
  cdn_downloads?: number;
  stars: number;
}

interface GrowthSeries {
  total_downloads: number;
  cdn_downloads: number;
  github_downloads: number;
  today_downloads: number;
  stars: number;
  forks: number;
  step_hours: number;
  updated_at_cst: string;
  points: GrowthPoint[];
}

function niceAxisMax(v: number): number {
  if (v <= 10) return Math.max(4, Math.ceil(v / 2) * 2);
  const exp = Math.pow(10, Math.floor(Math.log10(v)));
  const norm = v / exp;
  const step =
    norm <= 1.2 ? 1.2
    : norm <= 1.5 ? 1.5
    : norm <= 2 ? 2
    : norm <= 2.5 ? 2.5
    : norm <= 3 ? 3
    : norm <= 4 ? 4
    : norm <= 5 ? 5
    : norm <= 6 ? 6
    : norm <= 8 ? 8
    : 10;
  return Math.max(v, Math.ceil(step * exp));
}

function fmtCompactNum(v: number): string {
  if (v >= 10000) return `${(v / 1000).toFixed(1)}k`;
  if (v >= 1000) return v % 100 === 0 ? `${Math.round(v / 1000)}k` : `${(v / 1000).toFixed(2)}k`;
  return String(v);
}

function buildSmoothCurvePath(coords: Array<[number, number]>): string {
  if (coords.length === 0) return '';
  if (coords.length === 1) return `M ${coords[0][0].toFixed(1)} ${coords[0][1].toFixed(1)}`;
  const parts = [`M ${coords[0][0].toFixed(1)} ${coords[0][1].toFixed(1)}`];
  for (let i = 0; i < coords.length - 1; i++) {
    const p0 = coords[Math.max(0, i - 1)];
    const p1 = coords[i];
    const p2 = coords[i + 1];
    const p3 = coords[Math.min(coords.length - 1, i + 2)];
    const c1x = p1[0] + (p2[0] - p0[0]) / 6;
    const c2x = p2[0] - (p3[0] - p1[0]) / 6;
    const loY = Math.min(p1[1], p2[1]);
    const hiY = Math.max(p1[1], p2[1]);
    const c1y = Math.max(loY, Math.min(hiY, p1[1] + (p2[1] - p0[1]) / 6));
    const c2y = Math.max(loY, Math.min(hiY, p2[1] - (p3[1] - p1[1]) / 6));
    parts.push(`C ${c1x.toFixed(1)} ${c1y.toFixed(1)}, ${c2x.toFixed(1)} ${c2y.toFixed(1)}, ${p2[0].toFixed(1)} ${p2[1].toFixed(1)}`);
  }
  return parts.join(' ');
}

function initThemeToggle(): void {
  const KEY = 'okmcat-theme';
  const root = document.documentElement;
  const btn = document.getElementById('btn-theme-toggle');
  let theme: 'light' | 'dark' = root.dataset.theme === 'light' ? 'light' : 'dark';

  // 联动试玩画布桌布:复用已有「深色/浅色桌布」按钮的切换逻辑
  const applyBackdrop = (t: 'light' | 'dark') => {
    document.querySelectorAll<HTMLElement>('[data-backdrop]').forEach((b) => {
      if (b.dataset.backdrop === t) b.click();
    });
  };
  const setTheme = (t: 'light' | 'dark', animate: boolean) => {
    root.dataset.theme = t;
    if (animate) {
      root.classList.add('theme-anim');
      window.setTimeout(() => root.classList.remove('theme-anim'), 450);
    }
  };

  // 初次进入即为白天时,把画布桌布一并切到浅色
  if (theme === 'light') applyBackdrop('light');

  btn?.addEventListener('click', () => {
    theme = theme === 'dark' ? 'light' : 'dark';
    try {
      localStorage.setItem(KEY, theme);
    } catch {
    }
    setTheme(theme, true);
    applyBackdrop(theme);
  });
}

applyReleaseUI(LOCAL_MIRROR_VERSION, buildDefaultAssets());
initDownloadTracking();
initPlayground();
initMcpCodeTabs();
initLanguageSwitcher();
setLocale(currentLocale, false);
initPolish();
initThemeToggle();
void syncGithubMetadata();
