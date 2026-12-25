import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { resolve } from 'path';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 3000,
    proxy: {
      '/api': 'http://localhost:8080',
      '/sse': 'http://localhost:8080',
      '/locales': 'http://localhost:8080',
      '/sfx': 'http://localhost:8080',
    },
  },
  build: {
    outDir: resolve(__dirname, '..', 'public', 'dist'),
    emptyOutDir: true,
    rollupOptions: {
      output: {
        entryFileNames: 'assets/[name].js',
        assetFileNames: 'assets/[name].[ext]',
      },
    },
  },
});
