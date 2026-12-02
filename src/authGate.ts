import { invoke } from '@tauri-apps/api/core';

export interface AuthStatus {
  loggedIn: boolean;
  user: string | null;
}

const isTauriRuntime = '__TAURI_INTERNALS__' in window;

export async function getAuthStatus(): Promise<AuthStatus> {
  if (!isTauriRuntime) return { loggedIn: false, user: null };
  try {
    return await invoke<AuthStatus>('auth_status');
  } catch {
    return { loggedIn: false, user: null };
  }
}

export async function authRegister(user: string, pass: string): Promise<void> {
  if (!isTauriRuntime) throw new Error('浏览器预览模式不支持账号系统');
  await invoke('auth_register', { user, pass });
}

export async function authLogin(user: string, pass: string): Promise<void> {
  if (!isTauriRuntime) throw new Error('浏览器预览模式不支持账号系统');
  await invoke('auth_login', { user, pass });
}

export async function authLogout(): Promise<void> {
  if (!isTauriRuntime) return;
  await invoke('auth_logout').catch(() => {});
}

export function applyAuthGate(loggedIn: boolean): void {
  document
    .querySelectorAll<HTMLElement>('.context-menu')
    .forEach((m) => m.classList.toggle('auth-locked', !loggedIn));
}

export function wireAuthAccountModule(onChanged: () => void): void {
  const btnAuth = document.getElementById('btn-auth');
  const form = document.getElementById('auth-form');
  const inputUser = document.getElementById('auth-user') as HTMLInputElement | null;
  const inputPass = document.getElementById('auth-pass') as HTMLInputElement | null;
  const errEl = document.getElementById('auth-error');

  const showError = (msg: string) => {
    if (!errEl) return;
    errEl.textContent = msg;
    errEl.classList.toggle('hidden', !msg);
  };

  const submit = async (kind: 'login' | 'register') => {
    const user = inputUser?.value.trim() ?? '';
    const pass = inputPass?.value ?? '';
    showError('');
    try {
      if (kind === 'register') {
        await authRegister(user, pass);
      } else {
        await authLogin(user, pass);
      }
      if (form) form.classList.add('hidden');
      if (inputPass) inputPass.value = '';
      onChanged();
    } catch (err) {
      showError(typeof err === 'string' ? err : String(err));
    }
  };

  btnAuth?.addEventListener('click', () => {
    const loggedIn = btnAuth.dataset.loggedIn === '1';
    if (loggedIn) {
      void authLogout().then(onChanged);
      return;
    }
    showError('');
    form?.classList.toggle('hidden');
  });
  document.getElementById('btn-auth-login')?.addEventListener('click', () => void submit('login'));
  document.getElementById('btn-auth-register')?.addEventListener('click', () => void submit('register'));
  inputPass?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      void submit('login');
    }
  });
}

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
