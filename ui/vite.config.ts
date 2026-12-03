import { defineConfig } from 'vite';

// UI 框架层：只负责界面与存档，不含谱面渲染逻辑。
// 播放时把 engine/ 的构建产物以 iframe 形式挂到 #sim-phi-canvas 上（见 src/play-host.ts）。
export default defineConfig({
  base: './',
  build: {
    outDir: 'dist',
    target: 'es2022',
    assetsInlineLimit: 0
  },
  server: {
    port: 5181,
    fs: { allow: ['..'] }
  }
});
