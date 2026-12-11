import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";
import { componentTagger } from "lovable-tagger";
import viteCompression from 'vite-plugin-compression';
import { ViteImageOptimizer } from 'vite-plugin-image-optimizer';
import { VitePWA } from 'vite-plugin-pwa';
import { SUPABASE_PUBLIC_CACHE, supabasePublicCachePattern } from './src/lib/pwaCache';


// https://vitejs.dev/config/
export default defineConfig(({ mode }) => {
  // Derive the Supabase host from env so the PWA runtime-cache rule tracks the
  // configured project automatically (no hardcoded project ref to update on switch).
  const env = loadEnv(mode, process.cwd(), "");
  const supabaseHost = (() => {
    try { return new URL(env.VITE_SUPABASE_URL).host; } catch { return ""; }
  })();
  // Public content only; personal data is never cached (see src/lib/pwaCache.ts).
  const supabasePublicPattern = supabasePublicCachePattern(supabaseHost);

  return {
  server: {
    host: "::",
    port: 8080,
    proxy: {
      '/equran-api': {
        target: 'https://equran.id/api/v2',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/equran-api/, ''),
        secure: true,
      },
      // Doa harian (src/services/doaService.ts). Di produksi jalur ini dilayani nginx.
      '/equran-doa': {
        target: 'https://equran.id/api/doa',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/equran-doa/, ''),
        secure: true,
      },
      // Semantic ayat search endpoint (useVectorSearch: Qiraati page + SearchWidget) —
      // proxied to avoid CORS preflight.
      '/equran-vector': {
        target: 'https://equran.id/api/vector',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/equran-vector/, ''),
        secure: true,
      },
    },
  },
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.ico', 'favicon-16x16.png', 'favicon-32x32.png', 'apple-touch-icon.png'],
      manifest: {
        name: "Masjid Al-Muhtaddun & Qiraati",
        short_name: "Qiraati",
        description: "Website resmi Masjid Al-Muhtaddun dan aplikasi Qiraati untuk membaca Al-Quran",
        theme_color: "#4A90E2",
        background_color: "#4A90E2",
        display: "standalone",
        icons: [
          {
            src: "/android-chrome-192x192.png",
            sizes: "192x192",
            type: "image/png",
            purpose: "any maskable"
          },
          {
            src: "/android-chrome-512x512.png",
            sizes: "512x512",
            type: "image/png",
            purpose: "any maskable"
          }
        ]
      },
      workbox: {
        // Precache only the lightweight app shell (html, css, icons). JS route chunks
        // and fonts are runtime-cached on first use, so the browser fetches only the
        // chunks/font-weights it actually needs instead of all of them up front.
        globPatterns: ['**/*.{css,html,ico,png,svg}'],
        runtimeCaching: [
          {
            // Hashed JS chunks: serve fast from cache, revalidate in the background.
            // Content-hashed filenames make stale-while-revalidate safe.
            urlPattern: /\/assets\/.*\.js$/,
            handler: 'StaleWhileRevalidate',
            options: {
              cacheName: 'app-scripts',
              cacheableResponse: { statuses: [0, 200] }
            }
          },
          {
            // Fonts: cache on demand (browser only fetches the weights/subsets it renders).
            urlPattern: /\/assets\/.*\.woff2?$/,
            handler: 'CacheFirst',
            options: {
              cacheName: 'fonts',
              expiration: { maxEntries: 30, maxAgeSeconds: 60 * 60 * 24 * 365 },
              cacheableResponse: { statuses: [0, 200] }
            }
          },
          {
            // Public Supabase content (mosque info, activities, gallery) and public images.
            // Personal data (bookmarks, progress, user records) matches no rule: network only.
            urlPattern: supabasePublicPattern,
            handler: 'NetworkFirst',
            options: {
              cacheName: SUPABASE_PUBLIC_CACHE,
              expiration: {
                maxEntries: 50,
                maxAgeSeconds: 60 * 60 * 24 // 1 day
              },
              cacheableResponse: {
                statuses: [0, 200]
              }
            }
          },
          {
            // EQuran data goes through the same-origin nginx proxy (/equran-api),
            // not equran.id directly — the old equran.id rule never matched.
            // StaleWhileRevalidate keeps prayer times fresh (CacheFirst-30d was too stale).
            urlPattern: /\/equran-api\//,
            handler: 'StaleWhileRevalidate',
            options: {
              cacheName: 'quran-api-cache',
              expiration: {
                maxEntries: 200,
                maxAgeSeconds: 60 * 60 * 24 * 7 // 7 days
              },
              cacheableResponse: {
                statuses: [0, 200]
              }
            }
          },
          {
            // Doa harian lewat proxy same-origin (/equran-doa dan /equran-doa/{id}).
            // Cache tersendiri supaya 227 doa tidak menggusur surat dari quran-api-cache.
            urlPattern: /\/equran-doa(?:[/?]|$)/,
            handler: 'StaleWhileRevalidate',
            options: {
              cacheName: 'doa-api-cache',
              expiration: {
                maxEntries: 250,
                maxAgeSeconds: 60 * 60 * 24 * 30 // 30 days
              },
              cacheableResponse: {
                statuses: [0, 200]
              }
            }
          }
        ]
      },
      devOptions: {
        enabled: process.env.NODE_ENV === 'development',
        type: 'module',
      }
    }),

    ViteImageOptimizer({
      svg: {
        multipass: true,
        plugins: [
          {
            name: 'preset-default',
            params: {
              overrides: {
                cleanupNumericValues: false,
              },
              cleanupIDs: {
                minify: false,
                remove: false,
              },
              convertPathData: false,
            },
          },
          'sortAttrs',
          {
            name: 'addAttributesToSVGElement',
            params: {
              attributes: [{ xmlns: 'http://www.w3.org/2000/svg' }],
            },
          },
        ],
      },
      png: {
        // https://sharp.pixelplumbing.com/api-output#png
        quality: 80,
      },
      jpeg: {
        // https://sharp.pixelplumbing.com/api-output#jpeg
        quality: 80,
      },
      jpg: {
        // https://sharp.pixelplumbing.com/api-output#jpeg
        quality: 80,
      },
      tiff: {
        // https://sharp.pixelplumbing.com/api-output#tiff
        quality: 80,
      },
      // gif does not support lossless compression
      // https://sharp.pixelplumbing.com/api-output#gif
      gif: {},
      webp: {
        // https://sharp.pixelplumbing.com/api-output#webp
        lossless: true,
      },
      avif: {
        // https://sharp.pixelplumbing.com/api-output#avif
        lossless: true,
      },
    }),
    viteCompression({
      algorithm: 'gzip',
      ext: '.gz',
    }),
    viteCompression({
      algorithm: 'brotliCompress',
      ext: '.br',
    }),
    mode === 'development' &&
    componentTagger(),
  ].filter(Boolean),
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          vendor: ['react', 'react-dom', 'react-router-dom'],
          ui: ['@radix-ui/react-dialog', '@radix-ui/react-slot', '@radix-ui/react-label', 'lucide-react', 'class-variance-authority', 'clsx', 'tailwind-merge'],
          supabase: ['@supabase/supabase-js', '@supabase/auth-ui-react', '@supabase/auth-ui-shared'],
          utils: ['date-fns', 'react-hook-form'],
        },
      },
    },
  },
  };
});
