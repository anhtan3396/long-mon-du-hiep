import { defineConfig } from 'vite';

// base './' để chạy được cả ở domain gốc lẫn GitHub Pages (/long-mon-du-hiep/)
export default defineConfig({
  base: './',
  server: { port: 4175 },
  preview: { port: 4176 },
  build: { target: 'es2022', chunkSizeWarningLimit: 1500 },
});
