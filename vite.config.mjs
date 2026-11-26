import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';

export default defineConfig({
  root: fileURLToPath(new URL('./client', import.meta.url)),
  plugins: [react()],
  server: {
    host: '127.0.0.1',
    proxy: { '/api': 'http://127.0.0.1:' + (process.env.PORT ?? 4179) },
  },
  build: {
    outDir: fileURLToPath(new URL('./.build/client', import.meta.url)),
    emptyOutDir: true,
  },
});
