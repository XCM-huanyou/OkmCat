// 创作者: SUYUHUAN
// 创作灵感: 一次孤独时光的理解
// 联系方式: 18928465260@163.com

import { catAudio } from './audio';
import { applyCatAvatar, currentCatIconColor } from './catAvatar';
import { getPraiseReply, showPraiseBubble } from './praiseBot';
import { performanceMode } from './performanceMode';
import okmIconUrl from './assets/okmcat-icon.png';

type SpeechRecognitionLike = {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((ev: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
};

const MIC_ICON_SVG =
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="2.5" width="6" height="11.5" rx="3"/><path d="M5.5 10.5a6.5 6.5 0 0 0 13 0"/><line x1="12" y1="17" x2="12" y2="20.5"/><line x1="8.5" y1="20.5" x2="15.5" y2="20.5"/></svg>';

const SEND_ICON_SVG =
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M21 3 10.5 13.5"/><path d="M21 3 14 21l-3.5-7.5L3 10z"/></svg>';

const CHAT_STYLE_ID = 'praise-chat-style';
const CHAT_CSS = `
.praise-chat-panel{width:min(92vw,340px);border-radius:16px;background:linear-gradient(170deg,color-mix(in srgb, var(--cat-accent, #1b62b8) 30%, rgba(13,18,32,.96)),color-mix(in srgb, var(--cat-accent, #1b62b8) 16%, rgba(7,10,20,.97)));border:1px solid color-mix(in srgb, var(--cat-tint, #6094ff) 42%, transparent);box-shadow:0 20px 60px rgba(0,0,0,.55),0 0 34px color-mix(in srgb, var(--cat-tint, #3d8bff) 20%, transparent),inset 0 1px 0 rgba(255,255,255,.12);overflow:hidden;font-family:"Segoe UI","PingFang SC","Microsoft YaHei",sans-serif;}
.praise-chat-head{display:flex;align-items:center;gap:8px;padding:9px 12px;background:linear-gradient(120deg,color-mix(in srgb, var(--cat-tint, #3d8bff) 24%, transparent),transparent 70%);border-bottom:1px solid color-mix(in srgb, var(--cat-tint, #6094ff) 26%, transparent);color:#eef4ff;font-size:13px;font-weight:700;letter-spacing:.3px;}
.praise-chat-head .okm-title-icon{width:22px;height:22px;flex:none;border-radius:50%;border:1px solid color-mix(in srgb, var(--cat-tint, #8dbeff) 60%, transparent);box-shadow:0 0 8px color-mix(in srgb, var(--cat-tint, #3d8bff) 45%, transparent);object-fit:cover;}
.praise-chat-close{margin-left:auto;width:22px;height:22px;border-radius:50%;border:1px solid color-mix(in srgb, var(--cat-tint, #709cff) 36%, transparent);background:color-mix(in srgb, var(--cat-accent, #141e34) 26%, rgba(14,20,36,.92));color:#e4ecf8;font-size:11px;cursor:pointer;display:flex;align-items:center;justify-content:center;padding:0;transition:all .15s;}
.praise-chat-close:hover{background:rgba(229,72,77,.25);color:#ff9a9e;border-color:rgba(255,154,158,.5);}
.praise-chat-log{max-height:190px;overflow-y:auto;display:flex;flex-direction:column;gap:7px;padding:10px 12px;scrollbar-width:thin;scrollbar-color:color-mix(in srgb, var(--cat-tint, #61a5ff) 55%, transparent) transparent;}
.praise-chat-log::-webkit-scrollbar{width:5px;}
.praise-chat-log::-webkit-scrollbar-track{background:color-mix(in srgb, var(--cat-tint, #78a0ff) 8%, transparent);border-radius:99px;}
.praise-chat-log::-webkit-scrollbar-thumb{background:linear-gradient(180deg,color-mix(in srgb, var(--cat-tint, #61a5ff) 65%, transparent),color-mix(in srgb, var(--cat-accent, #3d8bff) 40%, transparent));border-radius:99px;border:1px solid color-mix(in srgb, var(--cat-tint, #a0c8ff) 24%, transparent);}
.praise-chat-log::-webkit-scrollbar-thumb:hover{background:color-mix(in srgb, var(--cat-tint, #8dbeff) 85%, transparent);box-shadow:0 0 8px color-mix(in srgb, var(--cat-tint, #3d8bff) 50%, transparent);}
.praise-msg{display:flex;}
.praise-msg.me{justify-content:flex-end;}
.praise-bubble{max-width:84%;padding:6px 11px;border-radius:12px;font-size:12.5px;line-height:1.55;word-break:break-word;}
.praise-msg.cat .praise-bubble{background:color-mix(in srgb, var(--cat-accent, #3d8bff) 20%, transparent);border:1px solid color-mix(in srgb, var(--cat-tint, #61a5ff) 40%, transparent);color:#eef4ff;border-top-left-radius:4px;}
.praise-msg.me .praise-bubble{background:color-mix(in srgb, var(--cat-tint, #ffffff) 14%, rgba(255,255,255,.08));color:#f5f8ff;border-top-right-radius:4px;}
.praise-okm-icon{display:inline-flex;width:17px;height:17px;vertical-align:-3px;margin-right:5px;}
.praise-okm-icon img{width:100%;height:100%;object-fit:cover;border-radius:50%;border:1px solid color-mix(in srgb, var(--cat-tint, #8dbeff) 55%, transparent);}
.praise-input-row{display:flex;gap:6px;padding:9px 10px;border-top:1px solid color-mix(in srgb, var(--cat-tint, #6094ff) 22%, transparent);background:color-mix(in srgb, var(--cat-accent, #0a101e) 22%, rgba(8,12,24,.55));}
.praise-input{flex:1;min-width:0;background:color-mix(in srgb, var(--cat-tint, #78a0ff) 10%, rgba(255,255,255,.03));border:1px solid color-mix(in srgb, var(--cat-tint, #78a0ff) 34%, transparent);border-radius:999px;padding:7px 13px;color:#f2f7ff;font-family:inherit;font-size:12.5px;outline:none;transition:border-color .16s,box-shadow .16s;}
.praise-input:focus{border-color:var(--cat-tint, #61a5ff);box-shadow:0 0 10px color-mix(in srgb, var(--cat-tint, #3d8bff) 30%, transparent);}
.praise-icon-btn{flex:none;width:32px;height:32px;border-radius:50%;border:1px solid color-mix(in srgb, var(--cat-tint, #709cff) 44%, transparent);background:color-mix(in srgb, var(--cat-accent, #3d8bff) 22%, rgba(14,20,36,.92));color:#e4ecf8;font-size:13px;cursor:pointer;display:flex;align-items:center;justify-content:center;padding:0;transition:all .15s;}
.praise-icon-btn svg{width:15px;height:15px;}
.praise-icon-btn:hover{background:color-mix(in srgb, var(--cat-tint, #3d8bff) 34%, transparent);color:#fff;}
.praise-icon-btn.rec{background:#e5484d;border-color:#ff9a9e;color:#fff;animation:praiseRecPulse 1.1s ease-in-out infinite;}
.praise-icon-btn.send{background:linear-gradient(135deg,var(--cat-tint, #3d8bff),var(--cat-accent, #2b6de0));border-color:color-mix(in srgb, var(--cat-tint, #8dbeff) 65%, transparent);color:#fff;}
.praise-icon-btn.send:hover{box-shadow:0 0 12px color-mix(in srgb, var(--cat-tint, #3d8bff) 55%, transparent);}
.praise-icon-btn:disabled{opacity:.4;cursor:default;}
@keyframes praiseRecPulse{50%{filter:brightness(1.4);}}
`;

export class PraiseChat {
  public onCatReply: (() => void) | null = null;
  public onBoundsChanged: ((rect: [number, number, number, number] | null) => void) | null = null;
  public onOpenChanged: ((open: boolean) => void) | null = null;

  private open = false;
  private overlay: HTMLDivElement | null = null;
  private panelEl: HTMLDivElement | null = null;
  private logEl: HTMLDivElement | null = null;
  private inputEl: HTMLInputElement | null = null;
  private micBtn: HTMLButtonElement | null = null;
  private rec: SpeechRecognitionLike | null = null;
  private recognizing = false;

  // 查询夸夸聊天面板是否打开
  public isOpen(): boolean {
    return this.open;
  }

  // 切换聊天面板开/关
  public toggle(): void {
    this.setOpen(!this.open);
  }

  // 设置聊天面板开关状态并联动上报
  public setOpen(open: boolean): void {
    if (open === this.open) return;
    this.open = open;
    if (open) {
      this.ensureOverlay();
      this.reposition();
      if (this.overlay) this.overlay.style.display = 'block';
      if (this.logEl && this.logEl.children.length === 0) {
        this.appendMsg('cat', '你好呀！我是 OK猫～想被夸什么？打字告诉我，或点麦克风直接说！');
      }
      this.refreshAvatars();
      this.reportBounds();
      window.setTimeout(() => this.inputEl?.focus(), 80);
    } else {
      this.stopVoice();
      if (this.overlay) this.overlay.style.display = 'none';
      this.reportBounds();
    }
    this.onOpenChanged?.(open);
  }

  // 根据钢琴面板底部位置调整聊天面板顶部偏移
  public reposition(): void {
    if (!this.overlay) return;
    const top = performanceMode.getPanelBottom() + (performanceMode.getPanelBottom() > 10 ? 6 : 0);
    this.overlay.style.top = `${Math.max(10, top)}px`;
  }

  // 创建聊天面板 DOM(标题、消息区、输入行)
  private ensureOverlay(): void {
    if (this.overlay) return;
    if (!document.getElementById(CHAT_STYLE_ID)) {
      const style = document.createElement('style');
      style.id = CHAT_STYLE_ID;
      style.textContent = CHAT_CSS;
      document.head.appendChild(style);
    }
    const wrap = document.createElement('div');
    wrap.style.cssText =
      'position:fixed;top:10px;left:50%;transform:translateX(-50%);z-index:9992;pointer-events:auto;';

    const panel = document.createElement('div');
    panel.className = 'praise-chat-panel';

    const head = document.createElement('div');
    head.className = 'praise-chat-head';
    head.innerHTML = `<img class="okm-title-icon" src="${okmIconUrl}" alt="OK猫" /><span>OK夸夸你</span>`;
    const closeBtn = document.createElement('button');
    closeBtn.className = 'praise-chat-close';
    closeBtn.type = 'button';
    closeBtn.textContent = '✕';
    closeBtn.title = '关闭';
    closeBtn.addEventListener('click', () => this.setOpen(false));
    head.appendChild(closeBtn);

    this.logEl = document.createElement('div');
    this.logEl.className = 'praise-chat-log';

    const inputRow = document.createElement('div');
    inputRow.className = 'praise-input-row';
    this.inputEl = document.createElement('input');
    this.inputEl.className = 'praise-input';
    this.inputEl.type = 'text';
    this.inputEl.placeholder = '求夸、吐槽、分享好事…';
    this.inputEl.maxLength = 80;
    this.inputEl.autocomplete = 'off';
    this.inputEl.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        this.send(this.inputEl?.value ?? '');
      }
    });

    this.micBtn = document.createElement('button');
    this.micBtn.className = 'praise-icon-btn';
    this.micBtn.type = 'button';
    this.micBtn.innerHTML = MIC_ICON_SVG;
    this.micBtn.title = '语音输入（点我说话）';
    this.micBtn.addEventListener('click', () => this.toggleVoice());
    const SR =
      (window as unknown as { SpeechRecognition?: new () => SpeechRecognitionLike }).SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: new () => SpeechRecognitionLike }).webkitSpeechRecognition;
    if (!SR) {
      this.micBtn.disabled = true;
      this.micBtn.title = '当前环境不支持语音输入';
    }

    const sendBtn = document.createElement('button');
    sendBtn.className = 'praise-icon-btn send';
    sendBtn.type = 'button';
    sendBtn.innerHTML = SEND_ICON_SVG;
    sendBtn.title = '发送';
    sendBtn.addEventListener('click', () => this.send(this.inputEl?.value ?? ''));

    inputRow.appendChild(this.inputEl);
    inputRow.appendChild(this.micBtn);
    inputRow.appendChild(sendBtn);

    panel.appendChild(head);
    panel.appendChild(this.logEl);
    panel.appendChild(inputRow);
    wrap.appendChild(panel);
    document.body.appendChild(wrap);
    this.overlay = wrap;
    this.panelEl = panel;
  }

  // 按当前猫种颜色刷新面板内所有头像图标
  private refreshAvatars(): void {
    if (!this.overlay) return;
    const hex = currentCatIconColor();
    this.overlay
      .querySelectorAll<HTMLImageElement>('.okm-title-icon, .praise-okm-icon img')
      .forEach((img) => applyCatAvatar(img, hex));
  }

  // 向消息列表追加一条"我/猫"的消息气泡
  private appendMsg(who: 'me' | 'cat', text: string): void {
    if (!this.logEl) return;
    const row = document.createElement('div');
    row.className = `praise-msg ${who}`;
    const bubble = document.createElement('span');
    bubble.className = 'praise-bubble';
    if (who === 'cat') {
      const icon = document.createElement('span');
      icon.className = 'praise-okm-icon';
      const img = document.createElement('img');
      img.src = okmIconUrl;
      img.alt = 'OK猫';
      applyCatAvatar(img, currentCatIconColor());
      icon.appendChild(img);
      bubble.appendChild(icon);
    }
    bubble.appendChild(document.createTextNode(text));
    row.appendChild(bubble);
    this.logEl.appendChild(row);
    while (this.logEl.children.length > 40) this.logEl.removeChild(this.logEl.firstChild!);
    this.logEl.scrollTop = this.logEl.scrollHeight;
  }

  // 发送用户输入:显示消息、获取夸夸回复并播报
  private send(raw: string): void {
    const text = raw.trim();
    if (!text) return;
    if (this.inputEl) this.inputEl.value = '';
    this.appendMsg('me', text);
    const reply = getPraiseReply(text);
    window.setTimeout(() => {
      this.appendMsg('cat', reply.text);
      showPraiseBubble(reply.text);
      catAudio.speakText(reply.text);
      this.onCatReply?.();
    }, 380);
  }

  // 开始/停止语音输入(浏览器 SpeechRecognition)
  private toggleVoice(): void {
    if (this.recognizing) {
      this.stopVoice();
      return;
    }
    const SR =
      (window as unknown as { SpeechRecognition?: new () => SpeechRecognitionLike }).SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: new () => SpeechRecognitionLike }).webkitSpeechRecognition;
    if (!SR) return;
    try {
      this.rec = new SR();
    } catch {
      return;
    }
    const rec = this.rec;
    rec.lang = 'zh-CN';
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    rec.onresult = (ev) => {
      const transcript = ev.results?.[0]?.[0]?.transcript ?? '';
      if (transcript.trim()) {
        this.send(transcript);
      }
    };
    rec.onerror = () => {
      this.stopVoice();
    };
    rec.onend = () => {
      this.recognizing = false;
      this.micBtn?.classList.remove('rec');
    };
    try {
      rec.start();
      this.recognizing = true;
      this.micBtn?.classList.add('rec');
      if (this.inputEl) this.inputEl.placeholder = '正在聆听，请说话…';
    } catch {
      this.stopVoice();
    }
  }

  // 停止语音识别并复位麦克风按钮状态
  private stopVoice(): void {
    if (this.rec) {
      try {
        this.rec.abort();
      } catch {
      }
      this.rec = null;
    }
    this.recognizing = false;
    this.micBtn?.classList.remove('rec');
    if (this.inputEl) this.inputEl.placeholder = '求夸、吐槽、分享好事…';
  }

  // 向 Rust 上报聊天面板可点击区域
  private reportBounds(): void {
    if (!this.onBoundsChanged) return;
    if (!this.open || !this.panelEl) {
      this.onBoundsChanged(null);
      return;
    }
    requestAnimationFrame(() => {
      if (!this.onBoundsChanged) return;
      if (!this.open || !this.panelEl) {
        this.onBoundsChanged(null);
        return;
      }
      const r = this.panelEl.getBoundingClientRect();
      const w = Math.max(1, window.innerWidth);
      const h = Math.max(1, window.innerHeight);
      this.onBoundsChanged([r.left / w, r.top / h, r.right / w, r.bottom / h]);
    });
  }
}

export const praiseChat = new PraiseChat();
