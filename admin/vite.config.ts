import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Built into site/admin/ so GitHub Pages serves it at /Porto-2/admin/
export default defineConfig({
  plugins: [react()],
  base: './',
  build: { outDir: '../site/admin', emptyOutDir: true, chunkSizeWarningLimit: 4000 },
});
