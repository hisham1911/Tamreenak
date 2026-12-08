import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      strategies: 'generateSW',
      includeAssets: [
        'manifest-favicon.svg',
        'icons/icon-192.svg',
        'icons/icon-512.svg',
        'icons/maskable-512.svg',
      ],
      manifest: {
        name: 'تمرينك — Tamreenak',
        short_name: 'تمرينك',
        description: 'برنامج التمارين العلاجية المنزلية بإرشاد أخصائي العلاج الطبيعي',
        dir: 'rtl',
        lang: 'ar',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        orientation: 'portrait-primary',
        theme_color: '#0e7490',
        background_color: '#ffffff',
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
        globPatterns: ['**/*.{js,css,html,svg,png,woff2,json}'],
        navigateFallback: '/index.html',
        navigateFallbackDenylist: [/^\/api\//],
        runtimeCaching: [
          {
            urlPattern: ({ url }) =>
              url.pathname.endsWith('.mp4') ||
              url.pathname.endsWith('.webm') ||
              url.pathname.includes('/storage/v1/object/public/exercise-videos/'),
            handler: 'CacheFirst',
            options: {
              cacheName: 'therapist-videos-v1',
              expiration: {
                maxEntries: 32,
                maxAgeSeconds: 60 * 60 * 24 * 30,
              },
              cacheableResponse: {
                statuses: [0, 200],
              },
            },
          },
          {
            urlPattern: ({ url }) =>
              url.pathname.includes('/rest/v1/') || url.pathname.includes('/functions/v1/'),
            handler: 'NetworkFirst',
            options: {
              cacheName: 'api-read-cache-v1',
              networkTimeoutSeconds: 3,
              expiration: {
                maxEntries: 64,
                maxAgeSeconds: 60 * 60 * 24 * 7,
              },
              cacheableResponse: {
                statuses: [0, 200],
              },
            },
          },
        ],
      },
    }),
  ],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  build: {
    manifest: true,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (!id.includes('node_modules')) return undefined;
          const modulePath = id.replace(/\\/g, '/');
          // Match exact package directories. Loose substring checks used to put
          // @radix-ui/react-dom into vendor-react, which made vendor-react import
          // vendor-radix while vendor-radix imported React back: a circular chunk
          // graph that throws "useLayoutEffect of undefined" on some hosts.
          const inPackage = (...names: string[]) =>
            names.some((name) => modulePath.includes(`/node_modules/${name}/`));

          if (inPackage('react', 'react-dom', 'react-router', 'react-router-dom', 'scheduler')) {
            return 'vendor-react';
          }
          if (inPackage('@tanstack/react-query', 'zustand', 'idb')) {
            return 'vendor-state';
          }
          if (inPackage('i18next', 'react-i18next')) {
            return 'vendor-i18n';
          }
          if (inPackage('@radix-ui')) {
            return 'vendor-radix';
          }
          if (inPackage('framer-motion')) {
            return 'vendor-motion';
          }
          if (inPackage('@supabase')) {
            return 'vendor-supabase';
          }
          if (inPackage('qrcode')) {
            return 'vendor-qr';
          }
          return undefined;
        },
      },
    },
  },
  test: {
    environment: 'jsdom',
    include: ['src/**/*.test.{ts,tsx}'],
  },
});
