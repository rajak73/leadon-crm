import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { fileURLToPath, URL } from 'node:url';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  server: {
    port: 5173,
    // GitHub Codespaces serves the dev server on <name>-5173.app.github.dev.
    allowedHosts: ['.app.github.dev'],
    proxy: {
      '/api': { target: 'http://localhost:4000', changeOrigin: false },
    },
  },
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    sourcemap: true,
    rolldownOptions: {
      output: {
        // Keep long-lived vendor code in its own cacheable chunks.
        codeSplitting: {
          groups: [
            {
              name(id) {
                if (!id.includes('node_modules')) return null;
                if (/[\\/](react|react-dom|scheduler|react-router)[\\/]/.test(id)) return 'react';
                if (/@radix-ui|cmdk/.test(id)) return 'ui';
                if (/@tanstack|zod|react-hook-form/.test(id)) return 'data';
                return null;
              },
            },
          ],
        },
      },
    },
  },
});
