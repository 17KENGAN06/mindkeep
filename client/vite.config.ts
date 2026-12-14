import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { fileURLToPath, URL } from 'node:url';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://localhost:4000',
        changeOrigin: true,
      },
    },
  },
  preview: {
    port: 4173,
    host: true,
  },
  build: {
    rollupOptions: {
      output: {
        // Rolldown's own groups instead of `manualChunks`: with `manualChunks` a group
        // also pulled in its dependencies (React's jsx-runtime landed in `markdown`),
        // so every page preloaded the markdown chunk. A higher priority wins, so React
        // stays in `react` and the other groups only get their own libraries.
        codeSplitting: {
          groups: [
            { name: 'react', priority: 20, test: /node_modules[\\/](react|react-dom|react-router|react-router-dom|scheduler)[\\/]/ },
            { name: 'i18n', priority: 10, test: /node_modules[\\/][^\\/]*i18next/ },
            { name: 'hljs', priority: 10, test: /node_modules[\\/]highlight\.js[\\/]/ },
            {
              name: 'markdown',
              priority: 10,
              test: /node_modules[\\/](react-markdown|remark-[^\\/]+|mdast[^\\/]*|micromark[^\\/]*|unified|hast-[^\\/]+)[\\/]/,
            },
            { name: 'motion', priority: 10, test: /node_modules[\\/](framer-motion|motion|motion-dom|motion-utils)[\\/]/ },
            { name: 'query', priority: 10, test: /node_modules[\\/]@tanstack[\\/]/ },
            { name: 'date', priority: 10, test: /node_modules[\\/]date-fns[\\/]/ },
            { name: 'icons', priority: 10, test: /node_modules[\\/]lucide-react[\\/]/ },
          ],
        },
      },
    },
  },
});
