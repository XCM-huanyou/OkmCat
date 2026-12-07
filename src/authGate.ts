// 创作者: SUYUHUAN
// 创作灵感: 一次孤独时光的理解
// 联系方式: 18928465260@163.com

import { invoke } from '@tauri-apps/api/core';

export interface AuthStatus {
  loggedIn: boolean;
  user: string | null;
}

const isTauriRuntime = '__TAURI_INTERNALS__' in window;

// 查询当前登录状态与用户名
export async function getAuthStatus(): Promise<AuthStatus> {
  if (!isTauriRuntime) return { loggedIn: false, user: null };
  try {
    return await invoke<AuthStatus>('auth_status');
  } catch {
    return { loggedIn: false, user: null };
  }
}

// 本地账号注册
export async function authRegister(user: string, pass: string): Promise<void> {
  if (!isTauriRuntime) throw new Error('浏览器预览模式不支持账号系统');
  await invoke('auth_register', { user, pass });
}

// 服务器账号密码登录
export async function serverLogin(user: string, pass: string): Promise<void> {
  if (!isTauriRuntime) throw new Error('浏览器预览模式不支持账号系统');
  await invoke('server_login', { user, pass });
}

// 发送短信验证码
export async function serverSendSms(phone: string): Promise<void> {
  if (!isTauriRuntime) throw new Error('浏览器预览模式不支持账号系统');
  await invoke('server_send_sms', { phone });
}

// 手机号+验证码登录
export async function serverMobileLogin(mobile: string, code: string): Promise<void> {
  if (!isTauriRuntime) throw new Error('浏览器预览模式不支持账号系统');
  await invoke('server_mobile_login', { mobile, code });
}

// 本地账号密码登录
export async function authLogin(user: string, pass: string): Promise<void> {
  if (!isTauriRuntime) throw new Error('浏览器预览模式不支持账号系统');
  await invoke('auth_login', { user, pass });
}

// 退出登录
export async function authLogout(): Promise<void> {
  if (!isTauriRuntime) return;
  await invoke('auth_logout').catch(() => {});
}

// 按登录状态给菜单加/去锁定样式
export function applyAuthGate(loggedIn: boolean): void {
  document
    .querySelectorAll<HTMLElement>('.context-menu')
    .forEach((m) => m.classList.toggle('auth-locked', !loggedIn));
}

// 绑定登录表单全部交互(页签/验证码/登录/注册/退出)
export function wireAuthAccountModule(onChanged: () => void): void {
  const btnAuth = document.getElementById('btn-auth');
  const form = document.getElementById('auth-form');
  const errEl = document.getElementById('auth-error');

  const showError = (msg: string) => {
    if (!errEl) return;
    errEl.textContent = msg;
    errEl.classList.toggle('hidden', !msg);
  };
  const errText = (err: unknown) =>
    typeof err === 'string' ? err : err instanceof Error ? err.message : String(err);
  const validPhone = (p: string) => /^1\d{10}$/.test(p);

  const finish = () => {
    if (form) form.classList.add('hidden');
    showError('');
    onChanged();
  };

  document.querySelectorAll<HTMLButtonElement>('[data-auth-tab]').forEach((tab) => {
    tab.addEventListener('click', () => {
      const target = tab.dataset.authTab;
      document.querySelectorAll<HTMLButtonElement>('[data-auth-tab]').forEach((t) => {
        t.classList.toggle('active', t === tab);
      });
      document.querySelectorAll<HTMLElement>('[data-auth-pane]').forEach((pane) => {
        pane.classList.toggle('hidden', pane.dataset.authPane !== target);
      });
      showError('');
    });
  });

  const wireSmsButton = (btnId: string, phoneInputId: string) => {
    const btn = document.getElementById(btnId) as HTMLButtonElement | null;
    const input = document.getElementById(phoneInputId) as HTMLInputElement | null;
    if (!btn) return;
    let countdown = 0;
    let timer: number | null = null;
    const setBtn = (text: string, disabled: boolean) => {
      btn.textContent = text;
      btn.disabled = disabled;
    };
    btn.addEventListener('click', () => {
      const phone = input?.value.trim() ?? '';
      showError('');
      if (!validPhone(phone)) {
        showError('请先填写正确的 11 位手机号');
        return;
      }
      setBtn('发送中…', true);
      serverSendSms(phone)
        .then(() => {
          countdown = 60;
          setBtn(`${countdown}s 后重发`, true);
          timer = window.setInterval(() => {
            countdown -= 1;
            if (countdown <= 0) {
              if (timer !== null) window.clearInterval(timer);
              timer = null;
              setBtn('获取验证码', false);
            } else {
              setBtn(`${countdown}s 后重发`, true);
            }
          }, 1000);
        })
        .catch((err) => {
          setBtn('获取验证码', false);
          showError(errText(err));
        });
    });
  };
  wireSmsButton('btn-auth-sms', 'auth-phone');
  wireSmsButton('btn-auth-reg-sms', 'auth-reg-phone');

  const inputUser = document.getElementById('auth-user') as HTMLInputElement | null;
  const inputPass = document.getElementById('auth-pass') as HTMLInputElement | null;
  const inputPhone = document.getElementById('auth-phone') as HTMLInputElement | null;
  const inputCode = document.getElementById('auth-code') as HTMLInputElement | null;
  const inputRegPhone = document.getElementById('auth-reg-phone') as HTMLInputElement | null;
  const inputRegCode = document.getElementById('auth-reg-code') as HTMLInputElement | null;

  document.getElementById('btn-auth-login')?.addEventListener('click', () => {
    const user = inputUser?.value.trim() ?? '';
    const pass = inputPass?.value ?? '';
    showError('');
    if (!user) {
      showError('请填写用户名或邮箱');
      return;
    }
    if (!pass) {
      showError('请填写密码');
      return;
    }
    serverLogin(user, pass).then(finish).catch((err) => showError(errText(err)));
  });
  inputPass?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      document.getElementById('btn-auth-login')?.click();
    }
  });

  document.getElementById('btn-auth-sms-login')?.addEventListener('click', () => {
    const phone = inputPhone?.value.trim() ?? '';
    const code = inputCode?.value.trim() ?? '';
    showError('');
    if (!validPhone(phone)) {
      showError('请填写正确的 11 位手机号');
      return;
    }
    if (!code) {
      showError('请填写短信验证码');
      return;
    }
    serverMobileLogin(phone, code).then(finish).catch((err) => showError(errText(err)));
  });
  inputCode?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      document.getElementById('btn-auth-sms-login')?.click();
    }
  });

  document.getElementById('btn-auth-register')?.addEventListener('click', () => {
    const phone = inputRegPhone?.value.trim() ?? '';
    const code = inputRegCode?.value.trim() ?? '';
    showError('');
    if (!validPhone(phone)) {
      showError('请填写正确的 11 位手机号');
      return;
    }
    if (!code) {
      showError('请填写短信验证码');
      return;
    }
    serverMobileLogin(phone, code).then(finish).catch((err) => showError(errText(err)));
  });
  inputRegCode?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      document.getElementById('btn-auth-register')?.click();
    }
  });

  btnAuth?.addEventListener('click', () => {
    const loggedIn = btnAuth.dataset.loggedIn === '1';
    if (loggedIn) {
      void authLogout().then(onChanged);
      return;
    }
    showError('');
    form?.classList.toggle('hidden');
  });
}

// 根据登录状态渲染账号卡片(头像/名字/按钮)
export function renderAuthAccount(status: AuthStatus): void {
  const nameEl = document.getElementById('account-name');
  const subEl = document.getElementById('account-sub');
  const btnAuth = document.getElementById('btn-auth');
  if (status.loggedIn && status.user) {
    if (nameEl) nameEl.textContent = status.user;
    if (subEl) subEl.textContent = '已登录 · 全部配置已解锁';
    if (btnAuth) {
      btnAuth.textContent = '退出';
      btnAuth.dataset.loggedIn = '1';
    }
  } else {
    if (nameEl) nameEl.textContent = 'OkmCat OK蓝猫';
    if (subEl) subEl.textContent = '未登录 · 登录解锁全部配置';
    if (btnAuth) {
      btnAuth.textContent = '登录';
      btnAuth.dataset.loggedIn = '0';
    }
  }
  applyAuthGate(status.loggedIn);
}
