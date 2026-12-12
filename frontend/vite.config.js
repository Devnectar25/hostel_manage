import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  // Loaded only by some pages, so Vite would otherwise find them late and reload the page.
  optimizeDeps: { include: ['jsqr', 'recharts'] },
  server: {
    port: 5173,
    proxy: { '/api': `http://localhost:${process.env.PORT || 4000}` },
    fs: { allow: ['..'] },
  },
  build: { chunkSizeWarningLimit: 900 },
});
