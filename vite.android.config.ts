// 创作者: SUYUHUAN
// 创作灵感: 一次孤独时光的理解
// 联系方式: 18928465260@163.com

import { defineConfig } from 'vite';
import { resolve } from 'node:path';

export default defineConfig({
  base: './',
  build: {
    target: ['chrome80'],
    outDir: resolve(__dirname, 'android/app/src/main/assets/web'),
    emptyOutDir: true,
    assetsInlineLimit: 0,
    rollupOptions: {
      input: {
        index: resolve(__dirname, 'android-web.html'),
      },
    },
  },
});
