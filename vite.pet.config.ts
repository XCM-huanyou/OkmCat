import { defineConfig } from 'vite';
import path from 'node:path';

// 网站全局桌宠构建: 输出独立 JS(无HTML入口), 由 WP 以 type=module 方式全站加载
export default defineConfig({
  base: '/okmcat/',
  publicDir: false,
  build: {
    outDir: path.resolve(__dirname, 'dist-pet'),
    emptyOutDir: true,
    assetsInlineLimit: 100_000_000,
    rollupOptions: {
      input: path.resolve(__dirname, 'src/webPet.ts'),
      output: {
        format: 'es',
        entryFileNames: 'okmcat.js',
        chunkFileNames: 'okmcat-3d-[hash].js',
        assetFileNames: 'okmcat.[ext]',
      },
    },
  },
});
