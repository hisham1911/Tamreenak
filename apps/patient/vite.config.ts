import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const API_ORIGIN = process.env.VITE_API_ORIGIN ?? 'http://localhost:5175';

const REACT_PACKAGES = ['react', 'react-dom', 'scheduler', 'react-router', 'react-router-dom'];
const I18N_PACKAGES = ['i18next', 'react-i18next'];

function matchesPackage(id: string, pkg: string): boolean {
  const normalized = id.replace(/\\/g, '/');
  return normalized.includes(`/node_modules/${pkg}/`);
}

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: [
        'manifest-favicon.svg',
        'icons/icon-192.svg',
        'icons/icon-512.svg',
        'icons/maskable-512.svg',
        'sw-push.js',
      ],
      manifest: {
        id: '/',
        name: 'Tamreenak | تمرينك',
        short_name: 'تمرينك',
        description: 'برنامجك العلاجي اليومي للتمارين المنزلية',
        lang: 'ar',
        dir: 'rtl',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        background_color: '#FFFFFF',
        theme_color: '#0B63F6',
        orientation: 'portrait-primary',
        icons: [
          {
            src: '/icons/icon-192.svg',
            sizes: '192x192',
            type: 'image/svg+xml',
            purpose: 'any',
          },
          {
            src: '/icons/icon-512.svg',
            sizes: '512x512',
            type: 'image/svg+xml',
            purpose: 'any',
          },
          {
            src: '/icons/maskable-512.svg',
            sizes: '512x512',
            type: 'image/svg+xml',
            purpose: 'maskable',
          },
        ],
      },
      workbox: {
        importScripts: ['/sw-push.js'],
        globPatterns: ['**/*.{js,css,html,ico,png,svg,woff2}'],
        navigateFallback: '/index.html',
        navigateFallbackDenylist: [/^\/api\//],
        runtimeCaching: [
          {
            urlPattern: ({ url }) => url.pathname.startsWith('/assets/exercises/'),
            handler: 'CacheFirst',
            options: {
              cacheName: 'exercise-media-cache',
              expiration: { maxEntries: 120, maxAgeSeconds: 60 * 60 * 24 * 30 },
            },
          },
        ],
      },
    }),
  ],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, 'src'),
    },
  },
  server: {
    port: 5173,
    strictPort: true,
    proxy: {
      '/api': { target: API_ORIGIN, changeOrigin: true },
      '/assets/exercises': { target: API_ORIGIN, changeOrigin: true },
    },
  },
  preview: {
    port: 5173,
    strictPort: true,
    proxy: {
      '/api': { target: API_ORIGIN, changeOrigin: true },
      '/assets/exercises': { target: API_ORIGIN, changeOrigin: true },
    },
  },
  build: {
    outDir: 'dist',
    sourcemap: false,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (REACT_PACKAGES.some((pkg) => matchesPackage(id, pkg))) {
            return 'vendor-react';
          }
          if (I18N_PACKAGES.some((pkg) => matchesPackage(id, pkg))) {
            return 'vendor-i18n';
          }
          if (matchesPackage(id, '@radix-ui')) {
            return 'vendor-radix';
          }
          if (matchesPackage(id, 'lucide-react')) {
            return 'vendor-icons';
          }
          return undefined;
        },
      },
    },
  },
});
