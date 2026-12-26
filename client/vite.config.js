import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  define: { __SOCKET__: process.env.VERCEL !== '1' },
  server: { fs: { strict: true, allow: [process.cwd()] } },
  build: { outDir: 'dist', emptyOutDir: true }
});
