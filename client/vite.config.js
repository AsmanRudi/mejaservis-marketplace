import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

if (process.env.VERCEL === '1' && !process.env.VITE_API_URL) {
  throw new Error('VITE_API_URL wajib diatur pada proyek Vercel frontend sebelum build.');
}

export default defineConfig({
  plugins: [react()],
  server: { fs: { strict: true, allow: [process.cwd()] } },
  build: { outDir: 'dist', emptyOutDir: true }
});
