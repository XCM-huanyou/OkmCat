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

  public start(): void {
    if (this.timer !== null) return;
    try {
      this.dirty = localStorage.getItem(DIRTY_KEY) === '1';
    } catch {
    }
    this.timer = window.setInterval(() => this.tick(), CHECK_MS);
  }

  public activity(): void {
    this.lastActivity = Date.now();
  }

  public markDirty(): void {
    this.dirty = true;
    try {
      localStorage.setItem(DIRTY_KEY, '1');
    } catch {
    }
    this.activity();
  }

  private tick(): void {
    if (!this.dirty) return;
    const now = Date.now();
    if (now - this.lastActivity < IDLE_MS) return;
    if (now - this.lastAttempt < RETRY_GAP_MS) return;
    this.lastAttempt = now;
    void this.send();
  }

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
