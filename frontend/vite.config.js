import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

// A production build once opened on this address leaves its offline worker in the browser. The worker then mixes its saved files
// with the dev server's, and pages crash with "Cannot read properties of null (reading 'useState')". Browsers re-check /sw.js when a
// page opens, so in development it is a worker that deletes those files, removes itself and reloads. Builds keep public/sw.js.
const removeWorker = `self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('hostel-shell')) await caches.delete(k);
  await self.clients.claim(); const tabs = await self.clients.matchAll({ type: 'window' });
  await self.registration.unregister(); for (const t of tabs) t.navigate(t.url).catch(() => {});
})()));`;
const noWorkerInDev = {
  name: 'no-worker-in-dev',
  configureServer(server) { server.middlewares.use('/sw.js', (req, res) => { res.setHeader('Content-Type', 'text/javascript'); res.setHeader('Cache-Control', 'no-store'); res.end(removeWorker); }); },
};

export default defineConfig({
  plugins: [react(), tailwindcss(), noWorkerInDev],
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
