// 创作者: SUYUHUAN
// 创作灵感: 一次孤独时光的理解
// 联系方式: 18928465260@163.com

import type { TailKeyMode } from '../../src/catEngine';

export type Locale = 'zh' | 'en' | 'ja';

export const LANG_STORAGE_KEY = 'qianyi_lang';

export function normalizeLocale(raw: string | null | undefined): Locale | null {
  if (!raw) return null;
  const v = raw.trim().toLowerCase();
  if (v === 'zh' || v.startsWith('zh-')) return 'zh';
  if (v === 'en' || v.startsWith('en-')) return 'en';
  if (v === 'ja' || v === 'jp' || v.startsWith('ja-')) return 'ja';
  return null;
}

export function detectInitialLocale(): Locale {
  try {
    const param = new URLSearchParams(window.location.search).get('lang');
    const fromQuery = normalizeLocale(param);
    if (fromQuery) {
      localStorage.setItem(LANG_STORAGE_KEY, fromQuery);
      return fromQuery;
    }
    const saved = normalizeLocale(localStorage.getItem(LANG_STORAGE_KEY));
    if (saved) return saved;
  } catch {
  }
  const nav = normalizeLocale(navigator.language);
  return nav ?? 'en';
}

export function persistLocale(locale: Locale): void {
  try {
    localStorage.setItem(LANG_STORAGE_KEY, locale);
    const url = new URL(window.location.href);
    if (url.searchParams.has('lang')) {
      url.searchParams.set('lang', locale);
      window.history.replaceState(null, '', url.toString());
    }
  } catch {
  }
}

export interface OkmCatI18nBundle {
  htmlLang: string;
  docTitle: string;
  metaDesc: string;
  text: Record<string, string>;
  html: Record<string, string>;
  placeholders: Record<string, string>;
  titles: Record<string, string>;
  ariaLabels: Record<string, string>;
  alts: Record<string, string>;
  downloads: Record<string, string>;
  prompts: Record<string, string>;
  skins: Record<string, string>;
  tailModeShort: Record<TailKeyMode, string>;
  mcpSnippets: Record<'win' | 'mac' | 'http', { raw: string; html: string }>;
  fmt: {
    latestVersion: (tag: string) => string;
    heroDownloadWin: (size: string) => string;
    heroDownloadMac: (size: string) => string;
    layout: (id: '65' | '108') => string;
    orient: (o: 'cat' | 'viewer') => string;
    tailPickerBtn: (open: boolean, count: number) => string;
    tailPickerTitleDefault: (count: number) => string;
    tailKeyAdded: (key: string, count: number) => string;
    tailKeyRemoved: (key: string, count: number) => string;
    tailPresetApplied: (preset: 'office' | 'rightFn' | 'edgeMods', count: number) => string;
    tailCleared: () => string;
    autoDemoBtn: (running: boolean) => string;
    privacyBtn: (active: boolean) => string;
    copied: () => string;
    copyConfig: () => string;
    copyCmd: () => string;
    copyShort: () => string;
    totalDownloads: (count: string) => string;
    statsUpdated: (timePart: string) => string;
  };
}

export const OKMCAT_I18N: Record<Locale, OkmCatI18nBundle> = {
  zh: {
    htmlLang: 'zh-CN',
    docTitle: 'OK猫 OkmCat · 桌面打字宠物',
    metaDesc:
      'OK猫是一只住在你桌面上的蓝色小猫：你敲键盘它挥爪，你动鼠标它握鼠。3D / 2D 双引擎，免费开源，支持 Windows / macOS / Linux。',
    text: {
      'nav.back': '← OkmCat',
      'nav.playground': '在线试玩',
      'nav.download': '立即下载',
      'nav.features': '核心特性',
      'nav.mcp': 'AI 捏猫',
      'hero.eyebrow': 'Windows · macOS · Linux · Open Source',
      'hero.allPlatforms': '全部平台与版本',
      'hero.ghSource': 'GitHub 源码 ›',
      'hero.spec1Lbl': '安装包体积',
      'hero.spec2Val': '7 款 + MCP',
      'hero.spec2Lbl': '猫咪 · AI 定制',
      'hero.spec3Val': 'Win / Mac / Linux',
      'hero.spec3Lbl': '桌面全平台',
      'pg.title': '真猫实演 · 敲键盘、摸猫头，它都在',
      'help.tabGame': '游戏与直播',
      'pg.mode3d': '3D 立体',
      'pg.mode2d': '2D 经典',
      'pg.bgDark': '深色桌布',
      'pg.bgLight': '浅色桌布',
      'pg.hintKey': '敲键盘',
      'pg.hintMouse': '点左/右键',
      'pg.hintPet': '来回摸猫头',
      'pg.done': '完成',
      'pg.presetOffice': '回车空格',
      'pg.presetRightFn': '方向/小键盘',
      'pg.presetEdgeMods': '外侧功能键',
      'pg.presetClear': '清空',
      'pg.lblSkin': '切换皮肤',
      'pg.layout65': '65% 紧凑',
      'pg.layout108': '108 全尺寸',
      'pg.orientCat': '面向猫咪',
      'pg.orientViewer': '面向观众',
      'pg.btnMouse': '左右键',
      'pg.btnCurious': '好奇眼',
      'pg.btnCross': '尾巴捶桌',
      'pg.btnSleep': '打瞌睡',
      'pg.btnPerform': '演奏',
      'pg.perfPanelTitle': '🎹 演奏模式',
      'pg.perfRecord': '录制演奏',
      'pg.perfPlay': '播放演奏',
      'pg.perfStop': '停止',
      'pg.perfClear': '清除录音',
      'pg.perfHide': '隐藏面板（打字仍可演奏）',
      'pg.perfShow': '显示演奏面板',
      'nav.perform': '演奏',
      'hero.performBtn': '体验演奏模式',
      'perf.eyebrow': '键盘演奏 · 全新功能',
      'perf.title': '打字，即演奏',
      'perf.sub':
        '按下演奏模式，字母与数字即刻化作琴键。<br />乐谱随指尖缓缓流动，整段心事可以录下来，反复回听。',
      'perf.f1t': '真实钢琴音色',
      'perf.f1b': '泛音合成与击锤瞬态，力度响应与音高摆位',
      'perf.f2t': '实时滚动乐谱',
      'perf.f2b': '高音谱号五线谱，音符、升号、加线一目了然',
      'perf.f3t': '录制与回放',
      'perf.f3b': '一键录下整段演奏，随时原样重播',
      'perf.cta': '立即试玩演奏',
      'perf.keys': 'Z / Q 排 = 白键 · S / 数字排 = 黑键',
      'pg.lblChat': '夸夸聊天',
      'pg.lblActions': '互动演示',
      'pg.lblKeyboard': '键盘',
      'pg.chatPlaceholder': '夸我、哄我、说说今天的事… 我都在听',
      'pg.chatSend': '发送',
      'pg.chatQ1': '快夸我一下',
      'pg.chatQ2': '我有点难过',
      'pg.chatQ3': '我考试过啦',
      'pg.chatQ4': '加班好晚',
      'pg.chatHello': '你好呀！我是 OK猫，想被夸什么？直接告诉我～',
      'pg.btnBubbles': '气泡',
      'pg.btnPurr': '说我在·呼噜',
      'pg.btnHeadphones': '电竞耳机',
      'pg.btnOrbit': '360° 旋转',
      'pg.lblCollar': '毛线项圈',
      'pg.collarNone': '无',
      'pg.collarRed': '红',
      'pg.collarBlue': '蓝',
      'pg.collarPink': '粉',
      'pg.collarGreen': '绿',
      'pg.lblTail': '尾巴拍键',
      'pg.tailSmart': '智能第三只手',
      'pg.tailCustom': '自定义',
      'pg.tailEdge': '近尾边缘',
      'pg.tailOff': '仅摆动',
      'pg.lblPwd': '密码测试',
      'pg.lblScale': '无级缩放',
      'dl.eyebrow': 'Direct Downloads · Cloudflare Edge CDN',
      'dl.title': '带一只猫回家',
      'dl.winName': 'Windows 65% 经典安装版',
      'dl.winSub': 'Windows 10 / 11 (x64)',
      'dl.winTag': '推荐',
      'dl.primaryBtn': '高速直链下载',
      'dl.ghBtn': 'GitHub 官方源 ›',
      'dl.macName': 'macOS 通用版（M 芯片 & Intel）',
      'dl.macSub': 'macOS 10.15+ (Catalina 及以上) Universal DMG',
      'dl.tipWinTitle': 'Windows 浏览器提示「通常不会下载 .exe / 保护你的电脑」怎么办？',
      'dl.tipMacTitle': 'macOS 首次打开说明（仅需一次 · 无需开着终端）',
      'dl.copyCmd': '复制命令',
      'dl.tipWv2Title': 'Windows 提示「Could not find the WebView2 Runtime」怎么办？',
      'dl.tipWv2Btn': '下载微软 WebView2 运行环境 ›',
      'dl.win7Title': 'Windows 7 SP1（64 位）专属兼容绿包版（内置 WebView2 109）',
      'dl.win7Btn': '下载 Win7 兼容绿包版（178.99 MB）',
      'dl.win7Gh': 'GitHub 官方源（Win7 绿包）›',
      'dl.linuxTitle': 'Linux / Ubuntu 22.04+ / 银河麒麟 V11+ / 优麒麟（x86_64 & ARM64）',
      'dl.linuxX64Deb': 'x86_64 .deb（2.39 MB）',
      'dl.linuxArmDeb': 'ARM64 飞腾/麒麟 .deb（2.35 MB）',
      'dl.linuxX64AppImage': 'x86_64 AppImage（77.53 MB）›',
      'dl.linuxArmAppImage': 'ARM64 AppImage（75.70 MB）›',
      'dl.tipGameTitle': '游戏全屏 / OBS 直播怎么显示 OK猫？',
      'feat.title': '细节里，藏着温柔',
      'feat.kbSpec1Val': '108 键',
      'feat.kbSpec1Lbl': '完整 F 区与数字小键盘',
      'feat.kbSpec2Val': '双视角',
      'feat.kbSpec2Lbl': '面向猫咪 / 面向观众',
      'feat.kbSpec3Val': '真键值',
      'feat.kbSpec3Lbl': '独立区分主回车与 Num↵',
      'feat.kbTryBtn': '在上方画布试玩 108 键 ↑',
      'feat.mouseSpec1Lbl': '左右中键完全独立高亮',
      'feat.mouseSpec2Lbl': '自动更新摘要校验',
      'feat.mouseSpec3Val': '一键升级',
      'feat.mouseSpec3Lbl': 'Win / Mac 静默重启',
      'bento.1Title': '设置，一屏看完',
      'bento.1Body': '右键唤出全部设置：外观、键盘、直播源与系统选项，20%–150% 随你心意缩放。',
      'bento.2Title': '摸摸头，说爱你',
      'bento.2Body': '指尖掠过猫头，它便舒服地眯起眼，软软地说一声「我在」，再送上满足的呼噜。',
      'bento.3Title': '你输密码，它闭上眼',
      'bento.3Body': '自动识别密码输入框，立刻闭眼、藏起所有按键 —— 你的秘密，它替你守护。',
      'bento.4Title': '无声，也不费电',
      'bento.4Body': '游戏时自动隐身省电；平时它只是静静陪着，几乎不占你任何东西。',
      'mcp.p1Text': '帮我用 OkmCat MCP 捏一只英短蓝猫并切过去',
      'mcp.p2Text': '按这张我家猫的照片，给我定制一只专属桌宠！',
      'mcp.p3Text': '把桌宠缩放到 85%，切到 108 键面向观众',
      'mcp.copyShort': '复制',
      'mcp.tabHttp': '本机 HTTP',
      'mcp.footerMeta': '支持 7 个内置工具 · 0.4s 热重载',
      'mcp.copyCfg': '复制配置',
      'footer.home': 'OkmCat 主页',
      'footer.releases': '所有版本 (Releases)',
    },
    html: {
      'hero.title': '把一只猫放进桌面<br /><span>让每次敲字都有回应</span>',
      'hero.sub':
        '你敲下的每个字，它都认真回应；你动鼠标，它轻轻握住。<br />一只透明置顶的蓝色小猫 —— 轻量、安静、不打扰，像深夜工位上一位沉默的老友。',
      'dl.sub':
        '下载安装，它就住进你的桌面。<br />Windows / macOS / Linux，永远免费。',
      'dl.winDesc':
        '下载安装即可使用，自动创建桌面图标与开始菜单入口。',
      'dl.macDesc':
        '兼容 Apple Silicon 与 Intel Mac（macOS 10.15+），打开 .dmg 拖入「应用程序」即可。',
      'dl.tipWinBody':
        '由于本项目为免费开源软件、未购买商业 EV 代码签名证书，Edge 浏览器在下载新版本 <code>.exe</code> 时可能会弹出「通常不会下载」提示（全部源码已在 GitHub 公开，可放心使用）：<br /><strong>① Edge 浏览器保留步骤</strong>：鼠标移到下载记录上 → 点右侧<strong>三个点 <code>···</code></strong> → 点<strong>「保留」</strong> → 弹窗显示「删除」按钮时，点击旁边的<strong>下箭头 <code>▾</code>（显示更多）</strong> → 选择<strong>「仍然保留」</strong>即可下载完成（Chrome 请按 <code>Ctrl + J</code> 打开下载页 → 点「保留危险文件」→「仍然保留」）。<br /><strong>② 双击安装若弹出蓝框「Windows 已保护你的电脑」</strong>：点击<strong>「更多信息」</strong> → 点击<strong>「仍要运行」</strong>即可完成安装。',
      'dl.tipMacBody':
        '由于本项目为免费开源未公证应用，首次拖入「应用程序」后若提示「无法验证开发者」或「已损坏」，<strong>请勿进入包内容用终端运行</strong>，只需打开一次终端粘贴执行右侧命令即可彻底解除隔离（跑完可关闭终端，后续直接双击图标打开）。全局键鼠响应请在<strong>「系统设置 → 隐私与安全性」</strong>中同时勾选<strong>「辅助功能」与「输入监控」</strong>里的 <code>OkmCat</code>，即开即生效（兼容 Karabiner-Elements）。',
      'dl.tipWv2Body':
        '常见于较老 Win10 / LTSC 精简版、卸过 Edge 浏览器或直接运行绿色单文件版的电脑（<strong>Win7 用户请直接下载下方专属兼容绿包版</strong>）。优先推荐安装上方<strong>正式安装版（setup.exe）</strong>，或点击右侧下载微软官方 WebView2 引导程序（1.8 MB），<strong>右键 → 以管理员身份运行</strong>装完即可全机生效。',
      'dl.win7Body':
        '专为 Windows 7 SP1 64 位单独编译适配（原生 PE 6.01，零 Win8/Win10 DLL 依赖，内置微软官方最后一版支持 Win7 的 <strong>WebView2 109.0.1518.78</strong> 离线内核，并启用 Win7 原生 256 级逐像素透明抗锯齿渲染，无论是否开启 Aero 均无白底框与锯齿）。下载后请先<strong>全部解压</strong>，保持 <code>OkmCat.exe</code> 与 <code>WebView2Runtime</code> 同目录，直接双击运行即可。',
      'dl.linuxBody':
        '原生支持 X11 全局键鼠监听（免 root）与 Wayland <code>evdev</code> 降级、透明无边框置顶、鼠标穿透（按住 <code>Alt</code> 临时拖动）及开机自启。需要 <strong><code>glibc &gt;= 2.34</code></strong>（基于 Ubuntu 22.04+ / Debian 12+ / 银河麒麟 V11+，暂不支持基于 Ubuntu 20.04 / <code>glibc 2.31</code> 的银河麒麟 V10 SP1）。优先推荐下载轻量 <strong>.deb 安装包（2.4 MB）</strong>（需 <code>libwebkit2gtk-4.1-0</code>，双击或 <code>sudo apt install ./OkmCat-*.deb</code>）；无管理员权限可直接运行 <strong>.AppImage 绿色版</strong>（<code>chmod +x</code> 后双击）。',
      'dl.tipGameBody':
        '<strong>① 单机与常规游戏</strong>：在 Win10/11 全屏优化（FSO）或「无边框窗口化」下内置持续 Z 序置顶守卫且绝不抢焦点；建议开启「锁定鼠标穿透」（按住 <code>Alt</code> 键随时临时拖动或右键解锁）。若游戏以管理员权限运行导致无法捕获键鼠，右键系统托盘点<strong>「以管理员身份重启（捕获游戏键鼠）」</strong>即可。<br /><strong>② OBS 直播 / 录屏（原生免抠像）</strong>：右键小猫或系统托盘点<strong>「复制 OBS 透明源地址」</strong>（自动开启本机 <code>http://127.0.0.1:27421/obs</code>，默认关闭零开销），在 OBS 添加「浏览器」来源即可直接获得原生 Alpha 透明通道（无需绿幕抠像，支持「仅 OBS 显示」隐藏桌面猫，密码防偷窥同步生效）。<br /><strong>③ 强内核反作弊网游</strong>（无畏契约、三角洲行动等）：建议游玩前右键系统托盘点一下<strong>「暂停监听并隐藏（游戏反作弊护航）」</strong>，彻底卸载钩子保护账号安全。',
      'feat.kbHeadline': '65% 的轻巧<br />108 键的从容',
      'feat.kbBody':
        '紧凑与全尺寸，一键切换；键盘的朝向，由你定义。',
      'feat.mouseHeadline': '你的每次点击<br />它都接得住',
      'feat.mouseBody':
        '左右键独立高亮、滚轮反馈，新版本静默更新、无感升级。',
      'mcp.headline': '发张自家猫的照片<br />让 AI 0.4 秒捏进你的桌面',
      'mcp.body':
        'OkmCat 原生内置 <strong>Stdio</strong> 与 <strong>本机 Streamable HTTP（<code>127.0.0.1:27420</code>）</strong> 双模式 MCP 服务端，无需安装 Node.js 或 Python。右键猫咪点「复制 MCP 配置」粘贴进 <strong>Claude Desktop / Cursor / Antigravity / Windsurf</strong>，即可用自然语言捏出任何毛色、虎斑、三花、胎记斑块与主题高亮，实时热更新无需重启。',
      'footer.credit': 'OkmCat · MIT 开源 · 一次孤独时光的理解',
    },
    placeholders: {
      'pg.pwdPlaceholder': '点此输入密码：猫咪自动闭眼且隐藏按键…',
    },
    titles: {
      'theme.title': '切换白天 / 黑夜模式',
      'pg.autoDemoTitle': '自动演示打字与鼠标点击',
      'pg.mouseTitle': '演示独立左/右键点击',
      'pg.curiousTitle': '触发逗猫棒好奇大圆瞳（也可快速甩动鼠标自然触发）',
      'pg.crossTitle': '触发飞机耳 + 尾巴三连捶桌（也可乱拍键盘自然触发）',
      'pg.sleepTitle': '触发趴下打瞌睡冒 Zzz（敲任意键抖头醒来）',
      'pg.performTitle': '开启键盘演奏：Z/Q 排为白键、S/数字排为黑键，打字实时弹出滚动乐谱',
      'pg.bubblesTitle': '开关悬浮按键气泡',
      'pg.purrTitle': '开关摸头音效（说我在+呼噜声）',
      'pg.headphonesTitle': '开关电竞耳机（桌面端支持检测到游戏自动戴上）',
      'pg.orbitTitle': '开启后在画布上拖动可 360° 旋转查看 3D 立体模型',
      'pg.tailSmartTitle': '平时双手打字，两手忙不过来或打完回车时自动出尾',
      'pg.tailCustomTitle': '只拍你亲手勾选的按键',
      'pg.tailEdgeTitle': '近尾外侧边缘区（不拆 WASD）',
      'pg.tailOffTitle': '尾巴只自然摆动，不拍键',
      'pg.tailPickerTitle': '直接在上方键盘点击键帽或敲实体键盘自定义尾巴按键',
      'pg.privacyTitle': '手动切换密码防偷窥演示',
      'pg.scaleResetTitle': '点击重置为 100%',
    },
    ariaLabels: {
      'theme.aria': '切换白天 / 黑夜模式',
      'nav.backAria': '返回OkmCat 主页',
      'nav.mainAria': '主导航',
      'pg.modeAria': '3D / 2D 模式切换',
      'pg.backdropAria': '预览桌布背景',
      'pg.canvas2dAria': 'OkmCat 2D 实时交互试玩画布',
      'pg.canvas3dAria': 'OkmCat 3D 实时交互试玩画布',
      'pg.tailPickerAria': '自定义尾巴按键',
      'pg.skinGroupAria': '选择桌宠皮肤',
      'pg.layoutAria': '键盘配列',
      'pg.orientAria': '键盘视角',
      'pg.collarAria': '毛线项圈颜色',
      'pg.tailModeAria': '尾巴拍键模式',
      'pg.pwdAria': '密码防偷窥演示输入框',
      'pg.scaleAria': '缩放比例 20% 到 150%',
      'help.aria': '安装帮助分类',
    },
    alts: {
      'hero.iconAlt': 'OkmCat 图标',
      'feat.kbImgAlt': 'OkmCat 65% 与 108 键全尺寸及双视角对比展示',
      'feat.mouseImgAlt': 'OkmCat 独立鼠标左右键识别与内置新版本提醒展示',
    },
    downloads: {
    },
    prompts: {
      'mcp.p1': '帮我用 OkmCat MCP 新增一只英短蓝猫，琥珀色大眼睛、浅灰蓝键盘高亮，并立刻切过去',
      'mcp.p2': '看这张我家猫的照片，用 OkmCat MCP 按它的花色、耳尖和斑块位置给我定制一只专属桌宠！',
      'mcp.p3': '把 OkmCat 缩放到 85%，切换为 108 键全尺寸键盘和面向观众视角',
    },
    skins: {
      okcat: 'OK蓝猫',
      okwhite: 'OK白猫',
      'orange-tabby': 'OK大橘',
      calico: 'OK三花',
      tuxedo: 'OK奶牛',
      siamese: 'OK暹罗',
    },
    tailModeShort: {
      smart: '尾巴：智能',
      custom: '尾巴：自定义',
      edge: '尾巴：边缘',
      off: '尾巴：仅摆动',
    },
    mcpSnippets: {
      win: {
        raw: `{\n  "mcpServers": {\n    "okmcat": {\n      "command": "C:\\\\Users\\\\<你的用户名>\\\\AppData\\\\Local\\\\OkmCat\\\\OkmCat.exe",\n      "args": ["--mcp"]\n    }\n  }\n}`,
        html: `<span class="c-dim">// Windows Stdio 模式（Claude / Cursor / Antigravity 通用）</span>\n{\n  <span class="c-key">"mcpServers"</span>: {\n    <span class="c-key">"okmcat"</span>: {\n      <span class="c-key">"command"</span>: <span class="c-str">"C:\\\\Users\\\\&lt;你的用户名&gt;\\\\AppData\\\\Local\\\\OkmCat\\\\OkmCat.exe"</span>,\n      <span class="c-key">"args"</span>: [<span class="c-str">"--mcp"</span>]\n    }\n  }\n}`,
      },
      mac: {
        raw: `{\n  "mcpServers": {\n    "okmcat": {\n      "command": "/Applications/OkmCat.app/Contents/MacOS/OkmCat",\n      "args": ["--mcp"]\n    }\n  }\n}`,
        html: `<span class="c-dim">// macOS Stdio 模式（零依赖直连 App 内置二进制）</span>\n{\n  <span class="c-key">"mcpServers"</span>: {\n    <span class="c-key">"okmcat"</span>: {\n      <span class="c-key">"command"</span>: <span class="c-str">"/Applications/OkmCat.app/Contents/MacOS/OkmCat"</span>,\n      <span class="c-key">"args"</span>: [<span class="c-str">"--mcp"</span>]\n    }\n  }\n}`,
      },
      http: {
        raw: `{\n  "mcpServers": {\n    "okmcat": {\n      "url": "http://127.0.0.1:27420/mcp"\n    }\n  }\n}`,
        html: `<span class="c-dim">// 本机 Streamable HTTP 模式（桌宠运行时直接连接）</span>\n{\n  <span class="c-key">"mcpServers"</span>: {\n    <span class="c-key">"okmcat"</span>: {\n      <span class="c-key">"url"</span>: <span class="c-str">"http://127.0.0.1:27420/mcp"</span>\n    }\n  }\n}`,
      },
    },
    fmt: {
      latestVersion: (tag) => `最新版本 ${tag}`,
      heroDownloadWin: (size) => `免费下载 Windows 版（${size}）`,
      heroDownloadMac: (size) => `免费下载 macOS 通用版（${size}）`,
      layout: (id) => (id === '108' ? '108 全尺寸' : '65% 紧凑'),
      orient: (o) => (o === 'viewer' ? '面向观众' : '面向猫咪'),
      tailPickerBtn: (open, count) =>
        open ? `✓ 正在点选（已选 ${count} 键）` : `点选尾巴按键（${count}）`,
      tailPickerTitleDefault: (count) => `直接点击下方键帽或敲实体键盘开关（已选 ${count} 键）`,
      tailKeyAdded: (key, count) => `已加「${key}」· 共 ${count} 键（点完成开始打字测试）`,
      tailKeyRemoved: (key, count) => `已取消「${key}」· 共 ${count} 键`,
      tailPresetApplied: (preset, count) => {
        const names = { office: '回车空格', rightFn: '方向/小键盘', edgeMods: '外侧功能键' };
        return `已套用「${names[preset]}」（${count} 键）`;
      },
      tailCleared: () => '已清空全部尾巴按键（点键帽或敲键添加）',
      autoDemoBtn: (running) => (running ? '停止演示' : '自动演示'),
      privacyBtn: (active) => (active ? '密码防偷窥中' : '密码防偷窥'),
      copied: () => '已复制 ✓',
      copyConfig: () => '复制配置',
      copyCmd: () => '复制命令',
      copyShort: () => '复制',
      totalDownloads: (count) => `累计下载 ${count} 次`,
      statsUpdated: (timePart) => `更新于 ${timePart} (UTC+8) · 每 30 秒自动刷新`,
    },
  },

  en: {
    htmlLang: 'en',
    docTitle: 'OK Cat · Desktop Typing Pet',
    metaDesc:
      'A little blue cat living on your desktop: it types when you type and holds your mouse. Dual 3D / 2D engines, free and open source, for Windows / macOS / Linux.',
    text: {
      'nav.back': '← OkmCat',
      'nav.playground': 'Playground',
      'nav.download': 'Download',
      'nav.features': 'Features',
      'nav.mcp': 'AI MCP',
      'hero.eyebrow': 'Windows · macOS · Linux · Open Source',
      'hero.allPlatforms': 'All Platforms',
      'hero.ghSource': 'GitHub Source ›',
      'hero.spec1Lbl': 'Installer size',
      'hero.spec2Val': '7 Skins + MCP',
      'hero.spec2Lbl': 'Cats · AI Studio',
      'hero.spec3Val': 'Win / Mac / Linux',
      'hero.spec3Lbl': 'All desktops',
      'pg.title': 'The real cat, live · type or pet, it is here',
      'help.tabGame': 'Gaming & OBS',
      'pg.mode3d': '3D Mode',
      'pg.mode2d': '2D Classic',
      'pg.bgDark': 'Dark Desk',
      'pg.bgLight': 'Light Desk',
      'pg.hintKey': 'Type',
      'pg.hintMouse': 'L/R Click',
      'pg.hintPet': 'Pet Head',
      'pg.done': 'Done',
      'pg.presetOffice': 'Enter & Space',
      'pg.presetRightFn': 'Arrows & Numpad',
      'pg.presetEdgeMods': 'Outer Modifiers',
      'pg.presetClear': 'Clear',
      'pg.lblSkin': 'Skin',
      'pg.layout65': '65% Compact',
      'pg.layout108': '108 Full-Size',
      'pg.orientCat': 'Cat View',
      'pg.orientViewer': 'Viewer View',
      'pg.btnMouse': 'L/R Click',
      'pg.btnCurious': 'Curious',
      'pg.btnCross': 'Tail Thump',
      'pg.btnSleep': 'Sleep',
      'pg.btnPerform': 'Perform',
      'pg.perfPanelTitle': '🎹 Performance',
      'pg.perfRecord': 'Record performance',
      'pg.perfPlay': 'Play recording',
      'pg.perfStop': 'Stop',
      'pg.perfClear': 'Clear recording',
      'pg.perfHide': 'Hide panel (typing still plays)',
      'pg.perfShow': 'Show performance panel',
      'nav.perform': 'Perform',
      'hero.performBtn': 'Try Performance',
      'perf.eyebrow': 'Keyboard Performance · New',
      'perf.title': 'Type. It plays.',
      'perf.sub': 'Flip on perform mode and letters become keys.<br />The staff scrolls with your fingertips — record the whole piece and play it back, again and again.',
      'perf.f1t': 'Real piano tone',
      'perf.f1b': 'Additive partials, hammer transient, velocity & stereo placement',
      'perf.f2t': 'Live scrolling score',
      'perf.f2b': 'Treble staff with note names, sharps and ledger lines',
      'perf.f3t': 'Record & replay',
      'perf.f3b': 'Capture a whole take and play it back anytime',
      'perf.cta': 'Try Performance',
      'perf.keys': 'Z / Q rows = white keys · S / number rows = sharps',
      'pg.lblChat': 'Praise Chat',
      'pg.lblActions': 'Interactions',
      'pg.lblKeyboard': 'Keyboard',
      'pg.chatPlaceholder': 'Praise me, comfort me, tell me about your day… I am listening',
      'pg.chatSend': 'Send',
      'pg.chatQ1': 'Praise me',
      'pg.chatQ2': 'I feel down',
      'pg.chatQ3': 'I passed my exam',
      'pg.chatQ4': 'Late overtime again',
      'pg.chatHello': "Hi! I'm OK Cat — tell me what to praise you for~",
      'pg.btnBubbles': 'Bubbles',
      'pg.btnPurr': "I'm Here",
      'pg.btnHeadphones': 'Headset',
      'pg.btnOrbit': '360° Orbit',
      'pg.lblCollar': 'Yarn Collar',
      'pg.collarNone': 'None',
      'pg.collarRed': 'Red',
      'pg.collarBlue': 'Blue',
      'pg.collarPink': 'Pink',
      'pg.collarGreen': 'Green',
      'pg.lblTail': 'Tail Keys',
      'pg.tailSmart': 'Smart 3rd Hand',
      'pg.tailCustom': 'Custom',
      'pg.tailEdge': 'Edge Only',
      'pg.tailOff': 'Wag Only',
      'pg.lblPwd': 'Password',
      'pg.lblScale': 'Scale',
      'dl.eyebrow': 'Direct Downloads · Cloudflare Edge CDN',
      'dl.title': 'Take a cat home',
      'dl.winName': 'Windows 65% Classic Installer',
      'dl.winSub': 'Windows 10 / 11 (x64)',
      'dl.winTag': 'Recommended',
      'dl.primaryBtn': 'Fast Direct Download',
      'dl.ghBtn': 'GitHub Official Mirror ›',
      'dl.macName': 'macOS Universal (Apple Silicon & Intel)',
      'dl.macSub': 'macOS 10.15+ (Catalina or later) Universal DMG',
      'dl.tipWinTitle': 'Browser says "isn\'t commonly downloaded" or Windows SmartScreen pops up?',
      'dl.tipMacTitle': 'macOS First-Launch Guide (One-Time Setup)',
      'dl.copyCmd': 'Copy Command',
      'dl.tipWv2Title': 'Seeing "Could not find the WebView2 Runtime" on Windows?',
      'dl.tipWv2Btn': 'Download Microsoft WebView2 Runtime ›',
      'dl.win7Title': 'Windows 7 SP1 (64-bit) Dedicated Portable (Bundled WebView2 109)',
      'dl.win7Btn': 'Download Win7 Portable (178.99 MB)',
      'dl.win7Gh': 'GitHub Official Mirror (Win7) ›',
      'dl.linuxTitle': 'Linux / Ubuntu 22.04+ / Debian 12+ / KylinOS V11+ (x86_64 & ARM64)',
      'dl.linuxX64Deb': 'x86_64 .deb (2.39 MB)',
      'dl.linuxArmDeb': 'ARM64 .deb (2.35 MB)',
      'dl.linuxX64AppImage': 'x86_64 AppImage (77.53 MB) ›',
      'dl.linuxArmAppImage': 'ARM64 AppImage (75.70 MB) ›',
      'dl.tipGameTitle': 'Fullscreen Games, OBS Streaming & Anti-Cheat Guide',
      'feat.title': 'Gentleness lives in the details',
      'feat.kbSpec1Val': '108 Keys',
      'feat.kbSpec1Lbl': 'Full F-Row & Numpad',
      'feat.kbSpec2Val': 'Dual View',
      'feat.kbSpec2Lbl': 'Cat-Facing / Viewer-Facing',
      'feat.kbSpec3Val': 'True Keys',
      'feat.kbSpec3Lbl': 'Distinct Enter vs Num↵',
      'feat.kbTryBtn': 'Try 108-Key Layout Above ↑',
      'feat.mouseSpec1Lbl': 'Independent L / R / Scroll Glow',
      'feat.mouseSpec2Lbl': 'SHA-256 Verified Updates',
      'feat.mouseSpec3Val': '1-Click Update',
      'feat.mouseSpec3Lbl': 'Silent Win & Mac Upgrade',
      'bento.1Title': 'All settings, one panel',
      'bento.1Body': 'Right-click for every setting — looks, keyboard, OBS source, system — scaled 20%–150% your way.',
      'bento.2Title': 'Pet it, hear "I love you"',
      'bento.2Body': 'Glide your cursor across its head and it squints in bliss, softly says "I am here", and purrs.',
      'bento.3Title': 'It closes its eyes for passwords',
      'bento.3Body': 'It spots password fields instantly — eyes closed, keys hidden. Your secrets stay yours.',
      'bento.4Title': 'Silent, and battery-kind',
      'bento.4Body': 'It dozes into power-saving mode while you game; the rest of the time it simply keeps you company.',
      'mcp.p1Text': 'Create a British Shorthair blue cat via OkmCat MCP and switch to it',
      'mcp.p2Text': 'Look at this photo of my cat and design a matching OkmCat skin!',
      'mcp.p3Text': 'Scale OkmCat to 85% and switch to 108-key viewer perspective',
      'mcp.copyShort': 'Copy',
      'mcp.tabHttp': 'Local HTTP',
      'mcp.footerMeta': '7 Built-in Tools · 0.4s Live Hot-Reload',
      'mcp.copyCfg': 'Copy Config',
      'footer.home': 'OkmCat Home',
      'footer.releases': 'All Releases',
    },
    html: {
      'hero.title': 'Put a cat on your desktop<br /><span>Let every keystroke be answered</span>',
      'hero.sub':
        'Every word you type, it answers with a paw; every move of your mouse, it gently holds.<br />A transparent, always-on-top blue cat — light, quiet and unobtrusive, like an old friend beside your desk late at night.',
      'dl.sub':
        'Download, install — and it moves into your desktop.<br />Windows / macOS / Linux, free forever.',
      'dl.winDesc':
        'Installs in seconds, with desktop and Start Menu shortcuts.',
      'dl.macDesc':
        'Universal build for Apple Silicon and Intel (macOS 10.15+). Drag into Applications.',
      'dl.tipWinBody':
        'Because OkmCat is free open-source software without a commercial EV code-signing certificate, Edge/Chrome may show a download warning (100% source code is public on GitHub):<br /><strong>① Edge</strong>: Hover the download → click <strong><code>···</code></strong> → <strong>Keep</strong> → click the down arrow <strong><code>▾</code> (Show more)</strong> → <strong>Keep anyway</strong> (Chrome: press <code>Ctrl + J</code> → Keep dangerous file → Keep anyway).<br /><strong>② Windows SmartScreen</strong>: Click <strong>More info</strong> → <strong>Run anyway</strong>.',
      'dl.tipMacBody':
        'Because this open-source app is not Apple-notarized, if macOS says "cannot be verified" or "damaged" on first launch, run the command on the right once in Terminal to remove the quarantine attribute. Then enable <code>OkmCat</code> in <strong>System Settings → Privacy &amp; Security → Accessibility &amp; Input Monitoring</strong> (Karabiner-Elements compatible).',
      'dl.tipWv2Body':
        'Occurs on older stripped Windows 10 / LTSC installs without Microsoft Edge WebView2 (<strong>Windows 7 users should use the Win7 Portable pack below</strong>). Install the official 1.8 MB Microsoft WebView2 bootstrapper via <strong>Right-click → Run as administrator</strong>.',
      'dl.win7Body':
        'Compiled natively as PE 6.01 for Windows 7 SP1 x64 with zero Win8/Win10 DLL dependencies. Bundles Microsoft’s final Win7 offline <strong>WebView2 109.0.1518.78</strong> runtime and native 256-level per-pixel anti-aliased transparency (zero white box with or without Aero). Extract all files and run <code>OkmCat.exe</code> next to <code>WebView2Runtime</code>.',
      'dl.linuxBody':
        'Native rootless X11 <code>XRecord</code> global hooks with Wayland <code>evdev</code> fallback, borderless transparency, click-through (hold <code>Alt</code> to drag) & autostart. Requires <strong><code>glibc &gt;= 2.34</code></strong> (Ubuntu 22.04+ / Debian 12+ / KylinOS V11+; not compatible with Ubuntu 20.04 / <code>glibc 2.31</code>). Use lightweight <strong>.deb (2.4 MB)</strong> (requires <code>libwebkit2gtk-4.1-0</code>) or portable <strong>.AppImage</strong>.',
      'dl.tipGameBody':
        '<strong>① Fullscreen &amp; Borderless Games</strong>: Built-in non-focus-stealing topmost guard for FSO &amp; borderless windows; enable Click-Through Lock (hold <code>Alt</code> anytime to move). For admin games, use tray → <strong>Restart as Administrator</strong>.<br /><strong>② OBS Streaming (Zero Chroma-Key)</strong>: Right-click pet or tray → <strong>Copy OBS Transparent Source URL</strong> (starts local <code>http://127.0.0.1:27421/obs</code>, off by default with zero overhead) and add as an OBS Browser Source for native Alpha transparency + OBS-Only mode + synced password guard.<br /><strong>③ Kernel Anti-Cheat Games</strong> (Valorant, etc.): Use tray → <strong>Pause Hook &amp; Hide (Anti-Cheat Safe Mode)</strong> before launching to fully unload global hooks.',
      'feat.kbHeadline': 'The lightness of 65%<br />The poise of 108 keys',
      'feat.kbBody':
        'Compact or full-size, one tap to switch; the keyboard faces whoever you choose.',
      'feat.mouseHeadline': 'Every click,<br />caught',
      'feat.mouseBody':
        'Independent left/right highlights, scroll feedback, and silent self-updates.',
      'mcp.headline': 'Share a Photo of Your Cat<br />AI Sculpts It in 0.4 Seconds',
      'mcp.body':
        'OkmCat ships with both <strong>Stdio</strong> and <strong>Local Streamable HTTP (<code>127.0.0.1:27420</code>)</strong> MCP servers inside the single binary—no Node.js or Python needed. Click "Copy MCP Config" and paste into <strong>Claude Desktop / Cursor / Antigravity / Windsurf</strong> to design any coat, tabby stripes, calico patches, or eye colors with instant hot-reload.',
      'footer.credit': 'OkmCat · MIT Open Source · born from understanding a lonely moment',
    },
    placeholders: {
      'pg.pwdPlaceholder': 'Type a password here: cat closes eyes & hides keys…',
    },
    titles: {
      'theme.title': 'Toggle day / night mode',
      'pg.autoDemoTitle': 'Toggle automatic typing & mouse demo',
      'pg.mouseTitle': 'Demo independent L/R mouse clicks',
      'pg.curiousTitle': 'Trigger curious wide pupils (or flick cursor quickly)',
      'pg.crossTitle': 'Trigger airplane ears + 3-beat tail desk-thump (or mash keys)',
      'pg.sleepTitle': 'Trigger sleepy loaf with floating Zzz (press any key to wake)',
      'pg.performTitle': 'Keyboard performance: Z/Q rows play white keys, S/number rows play sharps, with live scrolling sheet music',
      'pg.bubblesTitle': 'Toggle floating keycap bubbles',
      'pg.purrTitle': 'Toggle petting sounds ("I\'m here" + purring)',
      'pg.headphonesTitle': 'Toggle gaming headset (desktop app auto-equips when a game is detected)',
      'pg.orbitTitle': 'Enable to drag on the canvas and rotate the 3D model 360°',
      'pg.tailSmartTitle': 'Paws type normally; tail assists as a 3rd hand when busy or on fast Enter',
      'pg.tailCustomTitle': 'Tail taps only the keys you select',
      'pg.tailEdgeTitle': 'Outer tail-side edge keys only (protects WASD)',
      'pg.tailOffTitle': 'Tail wags naturally without pressing keys',
      'pg.tailPickerTitle': 'Click keycaps on the keyboard above or press physical keys to toggle',
      'pg.privacyTitle': 'Toggle password privacy guard demo',
      'pg.scaleResetTitle': 'Click to reset to 100%',
    },
    ariaLabels: {
      'theme.aria': 'Toggle day / night mode',
      'nav.backAria': 'Back to OkmCat home',
      'nav.mainAria': 'Main navigation',
      'pg.modeAria': '3D / 2D render mode',
      'pg.backdropAria': 'Preview desk backdrop',
      'pg.canvas2dAria': 'OkmCat 2D live interactive playground canvas',
      'pg.canvas3dAria': 'OkmCat 3D live interactive playground canvas',
      'pg.tailPickerAria': 'Customize tail keys',
      'pg.skinGroupAria': 'Choose pet skin',
      'pg.layoutAria': 'Keyboard layout',
      'pg.orientAria': 'Keyboard perspective',
      'pg.collarAria': 'Yarn collar color',
      'pg.tailModeAria': 'Tail key-patting mode',
      'pg.pwdAria': 'Password privacy guard demo input',
      'pg.scaleAria': 'Scale from 20% to 150%',
      'help.aria': 'Installation help categories',
    },
    alts: {
      'hero.iconAlt': 'OkmCat app icon',
      'feat.kbImgAlt': 'OkmCat 65% compact vs 108-key full-size and dual perspective showcase',
      'feat.mouseImgAlt': 'OkmCat independent L/R mouse highlights and in-app auto-updater showcase',
    },
    downloads: {
    },
    prompts: {
      'mcp.p1': 'Use OkmCat MCP to create a British Shorthair blue cat with amber eyes and ice-blue keycaps, and switch to it now',
      'mcp.p2': 'Look at this photo of my cat and design a custom OkmCat desktop pet matching its fur pattern and markings!',
      'mcp.p3': 'Scale OkmCat to 85% and switch to the 108-key full-size viewer-facing keyboard',
    },
    skins: {
      okcat: 'OK Blue Cat',
      okwhite: 'OK White Cat',
      'orange-tabby': 'Ginger',
      calico: 'Calico',
      tuxedo: 'Tuxedo',
      siamese: 'Siamese',
    },
    tailModeShort: {
      smart: 'Tail: Smart',
      custom: 'Tail: Custom',
      edge: 'Tail: Edge',
      off: 'Tail: Wag Only',
    },
    mcpSnippets: {
      win: {
        raw: `{\n  "mcpServers": {\n    "okmcat": {\n      "command": "C:\\\\Users\\\\<YourUsername>\\\\AppData\\\\Local\\\\OkmCat\\\\OkmCat.exe",\n      "args": ["--mcp"]\n    }\n  }\n}`,
        html: `<span class="c-dim">// Windows Stdio Mode (Claude / Cursor / Antigravity)</span>\n{\n  <span class="c-key">"mcpServers"</span>: {\n    <span class="c-key">"okmcat"</span>: {\n      <span class="c-key">"command"</span>: <span class="c-str">"C:\\\\Users\\\\&lt;YourUsername&gt;\\\\AppData\\\\Local\\\\OkmCat\\\\OkmCat.exe"</span>,\n      <span class="c-key">"args"</span>: [<span class="c-str">"--mcp"</span>]\n    }\n  }\n}`,
      },
      mac: {
        raw: `{\n  "mcpServers": {\n    "okmcat": {\n      "command": "/Applications/OkmCat.app/Contents/MacOS/OkmCat",\n      "args": ["--mcp"]\n    }\n  }\n}`,
        html: `<span class="c-dim">// macOS Stdio Mode (zero dependencies, built into app binary)</span>\n{\n  <span class="c-key">"mcpServers"</span>: {\n    <span class="c-key">"okmcat"</span>: {\n      <span class="c-key">"command"</span>: <span class="c-str">"/Applications/OkmCat.app/Contents/MacOS/OkmCat"</span>,\n      <span class="c-key">"args"</span>: [<span class="c-str">"--mcp"</span>]\n    }\n  }\n}`,
      },
      http: {
        raw: `{\n  "mcpServers": {\n    "okmcat": {\n      "url": "http://127.0.0.1:27420/mcp"\n    }\n  }\n}`,
        html: `<span class="c-dim">// Local Streamable HTTP Mode (connect while OkmCat is running)</span>\n{\n  <span class="c-key">"mcpServers"</span>: {\n    <span class="c-key">"okmcat"</span>: {\n      <span class="c-key">"url"</span>: <span class="c-str">"http://127.0.0.1:27420/mcp"</span>\n    }\n  }\n}`,
      },
    },
    fmt: {
      latestVersion: (tag) => `Latest ${tag}`,
      heroDownloadWin: (size) => `Download for Windows (${size})`,
      heroDownloadMac: (size) => `Download for macOS (${size})`,
      layout: (id) => (id === '108' ? '108 Full-Size' : '65% Compact'),
      orient: (o) => (o === 'viewer' ? 'Viewer View' : 'Cat View'),
      tailPickerBtn: (open, count) =>
        open ? `✓ Picking (${count} selected)` : `Pick Tail Keys (${count})`,
      tailPickerTitleDefault: (count) => `Click keycaps below or press physical keys (${count} selected)`,
      tailKeyAdded: (key, count) => `Added "${key}" · ${count} keys (click Done to test)`,
      tailKeyRemoved: (key, count) => `Removed "${key}" · ${count} keys`,
      tailPresetApplied: (preset, count) => {
        const names = { office: 'Enter & Space', rightFn: 'Arrows & Numpad', edgeMods: 'Outer Modifiers' };
        return `Applied "${names[preset]}" (${count} keys)`;
      },
      tailCleared: () => 'Cleared all tail keys (click keycaps or press keys to add)',
      autoDemoBtn: (running) => (running ? 'Stop Demo' : 'Auto Demo'),
      privacyBtn: (active) => (active ? 'Privacy Active' : 'Privacy Guard'),
      copied: () => 'Copied ✓',
      copyConfig: () => 'Copy Config',
      copyCmd: () => 'Copy Command',
      copyShort: () => 'Copy',
      totalDownloads: (count) => `${count} total downloads`,
      statsUpdated: (timePart) => `Updated ${timePart} (UTC+8) · auto-refreshes every 30s`,
    },
  },

  ja: {
    htmlLang: 'ja',
    docTitle: 'OK猫 · デスクトップタイピングペット',
    metaDesc:
      'デスクトップに住む青い子猫。キーボードを叩けば肉球で連打、マウスを動かせば追いかけます。3D / 2D デュアルエンジン、無料・オープンソース。',
    text: {
      'nav.back': '← OkmCat',
      'nav.playground': '体験版',
      'nav.download': 'ダウンロード',
      'nav.features': '主な機能',
      'nav.mcp': 'AI カスタム',
      'hero.eyebrow': 'Windows · macOS · Linux · Open Source',
      'hero.allPlatforms': '全プラットフォーム',
      'hero.ghSource': 'GitHub ソース ›',
      'hero.spec1Lbl': 'インストーラーサイズ',
      'hero.spec2Val': '7 種 + MCP',
      'hero.spec2Lbl': '猫 · AI 制作',
      'hero.spec3Val': 'Win / Mac / Linux',
      'hero.spec3Lbl': '全デスクトップ',
      'pg.title': '本物の猫、実演中 · キーを打って、頭を撫でて',
      'help.tabGame': 'ゲーム・配信',
      'pg.mode3d': '3D モード',
      'pg.mode2d': '2D クラシック',
      'pg.bgDark': 'ダーク壁紙',
      'pg.bgLight': 'ライト壁紙',
      'pg.hintKey': 'キー入力',
      'pg.hintMouse': '左右クリック',
      'pg.hintPet': '頭をなでる',
      'pg.done': '完了',
      'pg.presetOffice': 'Enter・Space',
      'pg.presetRightFn': '方向・テンキー',
      'pg.presetEdgeMods': '外側修飾キー',
      'pg.presetClear': 'クリア',
      'pg.lblSkin': 'スキン',
      'pg.layout65': '65% コンパクト',
      'pg.layout108': '108 フルサイズ',
      'pg.orientCat': '猫目線',
      'pg.orientViewer': '視聴者目線',
      'pg.btnMouse': '左右クリック',
      'pg.btnCurious': '好奇心',
      'pg.btnCross': 'しっぽ叩き',
      'pg.btnSleep': 'うたた寝',
      'pg.btnPerform': '演奏',
      'pg.perfPanelTitle': '🎹 演奏モード',
      'pg.perfRecord': '演奏を録音',
      'pg.perfPlay': '録音を再生',
      'pg.perfStop': '停止',
      'pg.perfClear': '録音をクリア',
      'pg.perfHide': 'パネルを隠す（打鍵演奏はそのまま）',
      'pg.perfShow': '演奏パネルを表示',
      'nav.perform': '演奏',
      'hero.performBtn': '演奏してみる',
      'perf.eyebrow': 'キーボード演奏 · 新機能',
      'perf.title': '打鍵が、そのまま演奏に。',
      'perf.sub': '演奏モードを押せば、文字と数字が鍵盤に変わる。<br />楽譜は指先に流れ、演奏はそのまま録音して何度でも聞き返せる。',
      'perf.f1t': '本物のピアノ音色',
      'perf.f1b': '倍音合成とハンマー瞬態、ベロシティと定位に対応',
      'perf.f2t': 'リアルタイム楽譜',
      'perf.f2b': 'ト音記号の五線譜に音符・シャープ・加線を表示',
      'perf.f3t': '録音と再生',
      'perf.f3b': '演奏を録音していつでもそのまま再生',
      'perf.cta': '演奏を試す',
      'perf.keys': 'Z / Q 段 = 白鍵 · S / 数字段 = 黒鍵',
      'pg.lblChat': 'ほめほめチャット',
      'pg.lblActions': 'インタラクション',
      'pg.lblKeyboard': 'キーボード',
      'pg.chatPlaceholder': '褒めて、甘やかして、今日あったことを話して… 聞いてるよ',
      'pg.chatSend': '送信',
      'pg.chatQ1': 'ほめて',
      'pg.chatQ2': 'ちょっと落ち込んでる',
      'pg.chatQ3': '試験に受かった！',
      'pg.chatQ4': '残業が遅い',
      'pg.chatHello': 'こんにちは！OK猫だよ。何をほめてほしい？',
      'pg.btnBubbles': 'バブル',
      'pg.btnPurr': 'いるよ·ゴロ',
      'pg.btnHeadphones': 'ヘッドセット',
      'pg.btnOrbit': '360° 回転',
      'pg.lblCollar': '毛糸の首輪',
      'pg.collarNone': 'なし',
      'pg.collarRed': '赤',
      'pg.collarBlue': '青',
      'pg.collarPink': 'ピンク',
      'pg.collarGreen': '緑',
      'pg.lblTail': 'しっぽ打鍵',
      'pg.tailSmart': 'スマート第3の手',
      'pg.tailCustom': 'カスタム',
      'pg.tailEdge': '端エリア',
      'pg.tailOff': '揺らすだけ',
      'pg.lblPwd': 'パスワード',
      'pg.lblScale': '拡大縮小',
      'dl.eyebrow': 'Direct Downloads · Cloudflare Edge CDN',
      'dl.title': '猫を迎えに行こう',
      'dl.winName': 'Windows 65% インストーラー版',
      'dl.winSub': 'Windows 10 / 11 (x64)',
      'dl.winTag': 'おすすめ',
      'dl.primaryBtn': '高速ダイレクトDL',
      'dl.ghBtn': 'GitHub 公式ミラー ›',
      'dl.macName': 'macOS ユニバーサル版（M チップ & Intel）',
      'dl.macSub': 'macOS 10.15+ (Catalina 以降) Universal DMG',
      'dl.tipWinTitle': '警告や SmartScreen が表示されたら？',
      'dl.tipMacTitle': 'macOS 初回起動ガイド（初回のみ・常時ターミナル不要）',
      'dl.copyCmd': 'コマンドをコピー',
      'dl.tipWv2Title': 'Windows で「Could not find the WebView2 Runtime」が出たら？',
      'dl.tipWv2Btn': 'Microsoft WebView2 をダウンロード ›',
      'dl.win7Title': 'Windows 7 SP1（64bit）専用ポータブル版（WebView2 109 同梱）',
      'dl.win7Btn': 'Win7 ポータブル版をダウンロード（178.99 MB）',
      'dl.win7Gh': 'GitHub 公式ミラー（Win7 版）›',
      'dl.linuxTitle': 'Linux / Ubuntu 22.04+ / Debian 12+ / KylinOS V11+（x86_64 & ARM64）',
      'dl.linuxX64Deb': 'x86_64 .deb（2.39 MB）',
      'dl.linuxArmDeb': 'ARM64 .deb（2.35 MB）',
      'dl.linuxX64AppImage': 'x86_64 AppImage（77.53 MB）›',
      'dl.linuxArmAppImage': 'ARM64 AppImage（75.70 MB）›',
      'dl.tipGameTitle': 'OBS 配信・アンチチート案内',
      'feat.title': '優しさは、細部に宿る',
      'feat.kbSpec1Val': '108 キー',
      'feat.kbSpec1Lbl': 'F 列＆テンキー完全搭載',
      'feat.kbSpec2Val': '2 視点切替',
      'feat.kbSpec2Lbl': '猫目線 / 視聴者目線',
      'feat.kbSpec3Val': '完全識別',
      'feat.kbSpec3Lbl': 'メイン Enter と Num↵ を独立認識',
      'feat.kbTryBtn': '上の体験版で 108 キーを試す ↑',
      'feat.mouseSpec1Lbl': '左右中クリック完全独立発光',
      'feat.mouseSpec2Lbl': 'SHA-256 自動検証更新',
      'feat.mouseSpec3Val': '1 クリック更新',
      'feat.mouseSpec3Lbl': 'Win / Mac 自動再起動アップデート',
      'bento.1Title': '設定はワンパネル',
      'bento.1Body': '右クリックですべての設定へ。外観・キーボード・OBS・システム、20%–150% で自由自在。',
      'bento.2Title': '撫でると、「愛してる」',
      'bento.2Body': 'カーソルを頭に滑らせると、気持ちよさそうに目を細め、やわらかな声で「いるよ」と言って、喉を鳴らす。',
      'bento.3Title': 'パスワード中は目を閉じる',
      'bento.3Body': 'パスワード欄を見つけると、すぐ目を閉じてキーを隠す —— 秘密はちゃんと守る。',
      'bento.4Title': '静かで、電池にも優しい',
      'bento.4Body': 'ゲーム中は自動で省電力モードに。普段はただそばにいて、ほとんど何も奪わない。',
      'mcp.p1Text': 'OkmCat MCP でブリティッシュショートヘアを作って切り替えて',
      'mcp.p2Text': '猫の写真に合わせて専用ペットを作って！',
      'mcp.p3Text': '85% に縮小して 108 キー・視聴者目線に切り替えて',
      'mcp.copyShort': 'コピー',
      'mcp.tabHttp': 'ローカル HTTP',
      'mcp.footerMeta': '内蔵 7 ツール対応 · 0.4 秒ホットリロード',
      'mcp.copyCfg': '設定をコピー',
      'footer.home': 'OkmCat ホーム',
      'footer.releases': '全リリース (Releases)',
    },
    html: {
      'hero.title': 'デスクトップに猫を迎えよう<br /><span>どんな入力にも応えてくれる</span>',
      'hero.sub':
        '打つ文字ひとつひとつに肉球で応え、動かすマウスをそっと握る。<br />透明でいつも手前にいる青い子猫 —— 軽くて静か、邪魔をしない。深夜のデスクにそっと寄り添う、古い友人のような存在です。',
      'dl.sub':
        'ダウンロードしてインストールすれば、すぐデスクトップの仲間に。<br />Windows / macOS / Linux、ずっと無料。',
      'dl.winDesc':
        'インストールするだけ。デスクトップとスタートメニューにショートカットを作成します。',
      'dl.macDesc':
        'Apple Silicon / Intel 対応（macOS 10.15+）。.dmg を「アプリケーション」へドラッグ。',
      'dl.tipWinBody':
        '無料オープンソースで商用コード署名がないため、ダウンロード時に警告が表示される場合があります（全ソースコードは GitHub で公開済み）：<br /><strong>① Edge</strong>：履歴にカーソルを合わせ <strong><code>···</code></strong> → <strong>保存</strong> → <strong><code>▾</code>（詳細表示）</strong> → <strong>保持する</strong>（Chrome は <code>Ctrl + J</code> → 危険なファイルを保存 → 保持）。<br /><strong>② SmartScreen の青い画面</strong>：<strong>詳細情報</strong> → <strong>実行</strong> をクリックしてください。',
      'dl.tipMacBody':
        '未公証アプリのため初回起動時に「開発元を確認できない」等と出た場合は、ターミナルで右のコマンドを一度だけ実行して隔離属性を解除してください。その後、<strong>システム設定 → プライバシーとセキュリティ</strong> で <strong>アクセシビリティ</strong> と <strong>入力監視</strong> の両方に <code>OkmCat</code> を許可すれば即時動作します（Karabiner-Elements 併用可）。',
      'dl.tipWv2Body':
        '古い Win10 / LTSC 環境で WebView2 が未導入の場合に表示されます（<strong>Windows 7 は下の専用ポータブル版をご利用ください</strong>）。右の Microsoft 公式 1.8 MB インストーラーを <strong>右クリック → 管理者として実行</strong> で導入してください。',
      'dl.win7Body':
        'Windows 7 SP1 64bit 専用 PE 6.01 ネイティブビルド。Win7 最終版オフライン <strong>WebView2 109.0.1518.78</strong> を同梱し、Aero 有無を問わず白枠ゼロの 256 段階透過レンダリングを実現。すべて展開し <code>OkmCat.exe</code> と <code>WebView2Runtime</code> を同フォルダで起動してください。',
      'dl.linuxBody':
        'root 不要の X11 <code>XRecord</code> 監視と Wayland <code>evdev</code> フォールバック、透過最前面・クリック透過（<code>Alt</code> ドラッグ）・自動起動に対応。<strong><code>glibc &gt;= 2.34</code></strong>（Ubuntu 22.04+ / Debian 12+ / KylinOS V11+）が必要です。軽量な <strong>.deb（2.4 MB）</strong>（要 <code>libwebkit2gtk-4.1-0</code>）または <strong>.AppImage</strong> をお選びください。',
      'dl.tipGameBody':
        '<strong>① フルスクリーン＆ボーダレスゲーム</strong>：フォーカスを奪わない最前面ガードを内蔵（マウス透過ロック＋<code>Alt</code> 一時解除推奨）。管理者権限ゲームではトレイから <strong>管理者として再起動</strong> できます。<br /><strong>② OBS 透過配信（クロマキー不要）</strong>：右クリックまたはトレイから <strong>OBS 透過ソース URL をコピー</strong>（<code>http://127.0.0.1:27421/obs</code>、初期 OFF で負荷ゼロ）。OBS のブラウザソースに追加するだけで透過表示＆「OBS のみ表示」＆パスワード保護連動に対応します。<br /><strong>③ カーネル型アンチチート搭載ゲーム</strong>（VALORANT 等）：プレイ前にトレイの <strong>監視を一時停止して非表示</strong> をオンにすると安全にフックを解除できます。',
      'feat.kbHeadline': '65% の軽やかさ<br />108 キーの余裕',
      'feat.kbBody':
        'コンパクトもフルサイズも、ワンタップで切り替え。キーボードの向きも、あなた次第。',
      'feat.mouseHeadline': 'どんなクリックも<br />受け止める',
      'feat.mouseBody':
        '左右ボタンの独立ハイライト、ホイール反応、サイレント自動更新。',
      'mcp.headline': '愛猫の写真から<br />AI が 0.4 秒でデスクトップへ再現',
      'mcp.body':
        'Node.js も Python も不要。単体アプリに <strong>Stdio</strong> と <strong>ローカル Streamable HTTP（<code>127.0.0.1:27420</code>）</strong> MCP サーバーを内蔵しています。右クリック「MCP 設定をコピー」を <strong>Claude Desktop / Cursor / Antigravity / Windsurf</strong> に貼るだけで、毛色や柄・瞳の色を自然言語で自由作成できます。',
      'footer.credit': 'OkmCat · MIT オープンソース · ひとりの孤独な時間への理解から',
    },
    placeholders: {
      'pg.pwdPlaceholder': 'ここにパスワードを入力：猫は目閉じで入力を隠します…',
    },
    titles: {
      'theme.title': '昼・夜モードの切替',
      'pg.autoDemoTitle': '自動タイピング＆クリックデモの切替',
      'pg.mouseTitle': '左右独立クリックのデモ',
      'pg.curiousTitle': '好奇心のまん丸瞳をトリガー（素早いマウス移動でも発動）',
      'pg.crossTitle': 'イカ耳＋しっぽ 3 連机叩きをトリガー（連打でも発動）',
      'pg.sleepTitle': '香箱座りうたた寝 Zzz をトリガー（キー入力で起床）',
      'pg.performTitle': 'キーボード演奏：Z/Q 段が白鍵、S/数字段が黒鍵。入力に合わせて楽譜がスクロール表示',
      'pg.bubblesTitle': 'キーバブル表示のオン/オフ',
      'pg.purrTitle': 'なでなで音效（「いるよ」+ゴロゴロ音）のオン/オフ',
      'pg.headphonesTitle': 'ゲーミングヘッドセットのオン/オフ（デスクトップ版はゲーム起動時に自動装着）',
      'pg.orbitTitle': 'オンにするとキャンバス上をドラッグして 3D モデルを 360° 回転できます',
      'pg.tailSmartTitle': '通常は両前足で打ち、忙しい時や高速 Enter でしっぽが自動補佐',
      'pg.tailCustomTitle': '自分で選んだキーだけしっぽで叩く',
      'pg.tailEdgeTitle': 'しっぽ側の外側端キーのみ（WASD 保護）',
      'pg.tailOffTitle': 'しっぽは自然に揺らすだけ（キーは叩かない）',
      'pg.tailPickerTitle': '上のキーボードをクリック、または実キーボードを押してしっぽキーを選択',
      'pg.privacyTitle': 'パスワード自動目隠しデモを切替',
      'pg.scaleResetTitle': 'クリックで 100% にリセット',
    },
    ariaLabels: {
      'theme.aria': '昼・夜モードの切替',
      'nav.backAria': 'OkmCat ホームへ戻る',
      'nav.mainAria': 'メインナビゲーション',
      'pg.modeAria': '3D / 2D 表示モード切替',
      'pg.backdropAria': 'プレビュー背景切替',
      'pg.canvas2dAria': 'OkmCat 2D リアルタイム体験キャンバス',
      'pg.canvas3dAria': 'OkmCat 3D リアルタイム体験キャンバス',
      'pg.tailPickerAria': 'しっぽキーのカスタム設定',
      'pg.skinGroupAria': 'ペットスキンを選択',
      'pg.layoutAria': 'キーボード配列',
      'pg.orientAria': 'キーボード視点',
      'pg.collarAria': '毛糸の首輪のカラー',
      'pg.tailModeAria': 'しっぽ打鍵モード',
      'pg.pwdAria': 'パスワード自動保護デモ入力欄',
      'pg.scaleAria': '拡大縮小 20%〜150%',
      'help.aria': 'インストールヘルプの分類',
    },
    alts: {
      'hero.iconAlt': 'OkmCat アプリアイコン',
      'feat.kbImgAlt': 'OkmCat 65% コンパクト・108 フルサイズおよび 2 視点比較プレビュー',
      'feat.mouseImgAlt': 'OkmCat マウス左右独立ハイライトとアプリ内自動更新プレビュー',
    },
    downloads: {
    },
    prompts: {
      'mcp.p1': 'OkmCat MCP を使って、琥珀色の瞳とアイスブルーのキーハイライトを持つブリティッシュショートヘアを作ってすぐ切り替えて',
      'mcp.p2': 'このうちの猫の写真を見て、OkmCat MCP で毛色と模様を再現した専用デスクトップペットを作って！',
      'mcp.p3': 'OkmCat を 85% に縮小して、108 キー・視聴者目線に切り替えて',
    },
    skins: {
      okcat: 'OKブルー猫',
      okwhite: 'OK白猫',
      'orange-tabby': '茶トラ',
      calico: '三毛猫',
      tuxedo: 'ハチワレ',
      siamese: 'シャム猫',
    },
    tailModeShort: {
      smart: 'しっぽ：スマート',
      custom: 'しっぽ：カスタム',
      edge: 'しっぽ：端のみ',
      off: 'しっぽ：揺れのみ',
    },
    mcpSnippets: {
      win: {
        raw: `{\n  "mcpServers": {\n    "okmcat": {\n      "command": "C:\\\\Users\\\\<ユーザー名>\\\\AppData\\\\Local\\\\OkmCat\\\\OkmCat.exe",\n      "args": ["--mcp"]\n    }\n  }\n}`,
        html: `<span class="c-dim">// Windows Stdio モード（Claude / Cursor / Antigravity 共通）</span>\n{\n  <span class="c-key">"mcpServers"</span>: {\n    <span class="c-key">"okmcat"</span>: {\n      <span class="c-key">"command"</span>: <span class="c-str">"C:\\\\Users\\\\&lt;ユーザー名&gt;\\\\AppData\\\\Local\\\\OkmCat\\\\OkmCat.exe"</span>,\n      <span class="c-key">"args"</span>: [<span class="c-str">"--mcp"</span>]\n    }\n  }\n}`,
      },
      mac: {
        raw: `{\n  "mcpServers": {\n    "okmcat": {\n      "command": "/Applications/OkmCat.app/Contents/MacOS/OkmCat",\n      "args": ["--mcp"]\n    }\n  }\n}`,
        html: `<span class="c-dim">// macOS Stdio モード（外部依存なし・アプリ内蔵バイナリ直結）</span>\n{\n  <span class="c-key">"mcpServers"</span>: {\n    <span class="c-key">"okmcat"</span>: {\n      <span class="c-key">"command"</span>: <span class="c-str">"/Applications/OkmCat.app/Contents/MacOS/OkmCat"</span>,\n      <span class="c-key">"args"</span>: [<span class="c-str">"--mcp"</span>]\n    }\n  }\n}`,
      },
      http: {
        raw: `{\n  "mcpServers": {\n    "okmcat": {\n      "url": "http://127.0.0.1:27420/mcp"\n    }\n  }\n}`,
        html: `<span class="c-dim">// ローカル Streamable HTTP モード（OkmCat 起動中に直接接続）</span>\n{\n  <span class="c-key">"mcpServers"</span>: {\n    <span class="c-key">"okmcat"</span>: {\n      <span class="c-key">"url"</span>: <span class="c-str">"http://127.0.0.1:27420/mcp"</span>\n    }\n  }\n}`,
      },
    },
    fmt: {
      latestVersion: (tag) => `最新版 ${tag}`,
      heroDownloadWin: (size) => `Windows 版を無料ダウンロード（${size}）`,
      heroDownloadMac: (size) => `macOS 版を無料ダウンロード（${size}）`,
      layout: (id) => (id === '108' ? '108 フルサイズ' : '65% コンパクト'),
      orient: (o) => (o === 'viewer' ? '視聴者目線' : '猫目線'),
      tailPickerBtn: (open, count) =>
        open ? `✓ 選択中（${count} キー）` : `しっぽキー選択（${count}）`,
      tailPickerTitleDefault: (count) => `下のキーをクリック、または実キーボードで切替（${count} キー選択中）`,
      tailKeyAdded: (key, count) => `「${key}」を追加・計 ${count} キー（完了でテスト）`,
      tailKeyRemoved: (key, count) => `「${key}」を解除・計 ${count} キー`,
      tailPresetApplied: (preset, count) => {
        const names = { office: 'Enter・Space', rightFn: '方向・テンキー', edgeMods: '外側修飾キー' };
        return `「${names[preset]}」を適用（${count} キー）`;
      },
      tailCleared: () => 'しっぽキーをすべてクリアしました（キーを押して追加）',
      autoDemoBtn: (running) => (running ? 'デモ停止' : '自動デモ'),
      privacyBtn: (active) => (active ? '目隠し保護中' : 'パスワード保護'),
      copied: () => 'コピー済み ✓',
      copyConfig: () => '設定をコピー',
      copyCmd: () => 'コマンドをコピー',
      copyShort: () => 'コピー',
      totalDownloads: (count) => `累計 ${count} ダウンロード`,
      statsUpdated: (timePart) => `${timePart} (UTC+8) 更新 · 30 秒ごとに自動更新`,
    },
  },
};

export function applyStaticI18n(locale: Locale): OkmCatI18nBundle {
  const bundle = OKMCAT_I18N[locale];
  document.documentElement.lang = bundle.htmlLang;
  document.title = bundle.docTitle;
  const descEl = document.querySelector<HTMLMetaElement>('meta[name="description"]');
  if (descEl) descEl.content = bundle.metaDesc;

  document.querySelectorAll<HTMLElement>('[data-i18n]').forEach((el) => {
    const key = el.dataset.i18n;
    if (key && key in bundle.text) {
      el.textContent = bundle.text[key];
    }
  });

  document.querySelectorAll<HTMLElement>('[data-i18n-html]').forEach((el) => {
    const key = el.dataset.i18nHtml;
    if (key && key in bundle.html) {
      el.innerHTML = bundle.html[key];
    }
  });

  document.querySelectorAll<HTMLInputElement>('[data-i18n-placeholder]').forEach((el) => {
    const key = el.dataset.i18nPlaceholder;
    if (key && key in bundle.placeholders) {
      el.placeholder = bundle.placeholders[key];
    }
  });

  document.querySelectorAll<HTMLElement>('[data-i18n-title]').forEach((el) => {
    const key = el.dataset.i18nTitle;
    if (key && key in bundle.titles) {
      el.title = bundle.titles[key];
    }
  });

  document.querySelectorAll<HTMLElement>('[data-i18n-aria]').forEach((el) => {
    const key = el.dataset.i18nAria;
    if (key && key in bundle.ariaLabels) {
      el.setAttribute('aria-label', bundle.ariaLabels[key]);
    }
  });

  document.querySelectorAll<HTMLImageElement>('[data-i18n-alt]').forEach((el) => {
    const key = el.dataset.i18nAlt;
    if (key && key in bundle.alts) {
      el.alt = bundle.alts[key];
    }
  });

  document.querySelectorAll<HTMLAnchorElement>('[data-i18n-download]').forEach((el) => {
    const key = el.dataset.i18nDownload;
    if (key && key in bundle.downloads) {
      el.setAttribute('download', bundle.downloads[key]);
    }
  });

  document.querySelectorAll<HTMLElement>('[data-i18n-prompt]').forEach((el) => {
    const key = el.dataset.i18nPrompt;
    if (key && key in bundle.prompts) {
      el.dataset.prompt = bundle.prompts[key];
    }
  });

  document.querySelectorAll<HTMLButtonElement>('[data-lang]').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.lang === locale);
  });

  return bundle;
}
