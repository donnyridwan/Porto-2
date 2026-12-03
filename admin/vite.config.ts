import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Built into public/admin/ (npm run build:admin) so Astro copies it to /Porto-2/admin/
export default defineConfig({
  plugins: [react()],
  base: './',
  build: { outDir: '../public/admin', emptyOutDir: true, chunkSizeWarningLimit: 4000 },
});
