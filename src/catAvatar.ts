// 创作者: SUYUHUAN
// 创作灵感: 一次孤独时光的理解
// 联系方式: 18928465260@163.com

import okmIconUrl from './assets/okmcat-icon.png';

const tintedCache = new Map<string, string>();
let baseImg: HTMLImageElement | null = null;
let basePromise: Promise<HTMLImageElement> | null = null;

// 加载 OK猫图标原图(单例 Promise)
function loadBase(): Promise<HTMLImageElement> {
  if (!basePromise) {
    basePromise = new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => {
        baseImg = img;
        resolve(img);
      };
      img.onerror = () => reject(new Error('okm icon load failed'));
      img.src = okmIconUrl;
    });
  }
  return basePromise;
}

// 把 #rrggbb 解析为 [r,g,b] 元组
function hexToRgbTuple(hex: string): [number, number, number] | null {
  const m = hex.trim().match(/^#([0-9a-f]{6})$/i);
  if (!m) return null;
  return [
    parseInt(m[1].slice(0, 2), 16),
    parseInt(m[1].slice(2, 4), 16),
    parseInt(m[1].slice(4, 6), 16),
  ];
}

// 两种十六进制颜色按比例线性插值
export function lerpHex(tintHex: string, deepHex: string, t: number): string {
  const a = hexToRgbTuple(tintHex);
  const b = hexToRgbTuple(deepHex);
  if (!a || !b) return tintHex;
  const mix = a.map((v, i) => Math.round(v + (b[i] - v) * t));
  return `#${mix.map((v) => v.toString(16).padStart(2, '0')).join('')}`;
}

// 用 canvas color 混合把 OK猫图标重着色为指定颜色(带缓存)
export async function tintedCatIcon(hex: string): Promise<string> {
  const key = hex.toLowerCase();
  const hit = tintedCache.get(key);
  if (hit) return hit;
  try {
    const img = baseImg ?? (await loadBase());
    const size = 128;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (!ctx) return okmIconUrl;
    ctx.drawImage(img, 0, 0, size, size);
    ctx.globalCompositeOperation = 'color';
    ctx.fillStyle = hex;
    ctx.fillRect(0, 0, size, size);
    ctx.globalCompositeOperation = 'destination-in';
    ctx.drawImage(img, 0, 0, size, size);
    const url = canvas.toDataURL('image/png');
    tintedCache.set(key, url);
    return url;
  } catch {
    return okmIconUrl;
  }
}

// 把 img 元素的头像替换为按猫种色重着色后的版本
export function applyCatAvatar(imgEl: HTMLImageElement, hex: string): void {
  void tintedCatIcon(hex).then((url) => {
    if (imgEl.src !== url) imgEl.src = url;
  });
}

// 读取当前猫种主题变量并计算头像用色
export function currentCatIconColor(): string {
  const style = getComputedStyle(document.documentElement);
  const tint = style.getPropertyValue('--cat-tint').trim();
  const accent = style.getPropertyValue('--cat-accent').trim();
  if (!/^#[0-9a-f]{6}$/i.test(tint)) return '#42a4f4';
  if (!/^#[0-9a-f]{6}$/i.test(accent)) return tint;
  return lerpHex(tint, accent, 0.35);
}
