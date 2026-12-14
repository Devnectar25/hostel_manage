import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  // Loaded only by some pages, so Vite would otherwise find them late and reload the page.
  optimizeDeps: { include: ['jsqr', 'recharts'] },
  server: {
    port: 5173,
    // `npm run dev:live` uses the live server and its real data (the same data as the APK); `npm run dev` uses the local backend.
    proxy: { '/api': process.env.LIVE_API ? { target: process.env.LIVE_API, changeOrigin: true, secure: true } : `http://localhost:${process.env.PORT || 4000}` },
    fs: { allow: ['..'] },
  },
  build: { chunkSizeWarningLimit: 900 },
});
