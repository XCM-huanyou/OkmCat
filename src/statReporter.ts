// 创作者: SUYUHUAN
// 创作灵感: 一次孤独时光的理解
// 联系方式: 18928465260@163.com

import { invoke } from '@tauri-apps/api/core';
import { typingRewards } from './typingRewards';

const IDLE_MS = 30 * 60 * 1000;
const CHECK_MS = 60 * 1000;
const RETRY_GAP_MS = 10 * 60 * 1000;
const DIRTY_KEY = 'okm-stat-dirty';
const isTauriRuntime = '__TAURI_INTERNALS__' in window;

export class StatReporter {
  private dirty = false;
  private lastActivity = Date.now();
  private lastAttempt = 0;
  private timer: number | null = null;

  // 启动统计上报定时器(每分钟检查一次)
  public start(): void {
    if (this.timer !== null) return;
    try {
      this.dirty = localStorage.getItem(DIRTY_KEY) === '1';
    } catch {
    }
    this.timer = window.setInterval(() => this.tick(), CHECK_MS);
  }

  // 记录一次用户活动(推迟空闲上报时机)
  public activity(): void {
    this.lastActivity = Date.now();
  }

  // 标记有未上报数据(喂食/开关面板时调用)
  public markDirty(): void {
    this.dirty = true;
    try {
      localStorage.setItem(DIRTY_KEY, '1');
    } catch {
    }
    this.activity();
  }

  // 定时检查:空闲超过30分钟且有脏数据才上报
  private tick(): void {
    if (!this.dirty) return;
    const now = Date.now();
    if (now - this.lastActivity < IDLE_MS) return;
    if (now - this.lastAttempt < RETRY_GAP_MS) return;
    this.lastAttempt = now;
    void this.send();
  }

  // 把累计统计上报到服务器(经 Rust 携带登录 Cookie)
  private async send(): Promise<void> {
    if (!isTauriRuntime) return;
    const s = typingRewards.getLifetimeStats();
    try {
      await invoke('report_stats', {
        typed: s.typed,
        songs: s.songs,
        candy: s.candy,
        food: s.food,
        fed: s.fed,
        fedCandy: s.fedCandy,
      });
      this.dirty = false;
      try {
        localStorage.setItem(DIRTY_KEY, '0');
      } catch {
      }
    } catch {
    }
  }
}

export const statReporter = new StatReporter();
