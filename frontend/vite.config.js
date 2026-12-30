import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

/**
 * Home is its own chunk, so the browser only learns about it once the app has
 * started. This names it, and what it needs, in the page itself.
 */
const preloadHome = () => ({
  name: 'preload-home',
  transformIndexHtml: {
    order: 'post',
    handler(html, { bundle }) {
      const chunks = Object.values(bundle ?? {});
      const home = chunks.find((chunk) => chunk.facadeModuleId?.endsWith('/pages/Home.jsx'));
      if (!home) return [];
      return [home.fileName, ...home.imports]
        .filter((file) => !html.includes(file))
        .map((file) => ({
          tag: 'link',
          // Low, so it does not push back the big picture on a slow phone.
          attrs: { rel: 'modulepreload', crossorigin: true, fetchpriority: 'low', href: `/${file}` },
          injectTo: 'head',
        }));
    },
  },
});

export default defineConfig({
  plugins: [react(), preloadHome()],

  server: {
    port: 3000,
    open: true,
  },

  // Netlify `publish` is already pointed at build/, so keep CRA's output
  // directory rather than switching to Vite's default dist/.
  build: {
    outDir: 'build',
    sourcemap: true,

    rollupOptions: {
      output: {
        // Firebase and framer-motion are large and change far less often than
        // app code. Splitting them out keeps them cached across deploys instead
        // of being re-downloaded every time a component changes.
        manualChunks: {
          firebase: ['firebase/app', 'firebase/auth'],
          motion: ['framer-motion'],
          router: ['react-router-dom'],
        },
      },
    },
  },
});
