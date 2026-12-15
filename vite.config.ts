import { defineConfig, loadEnv, type Plugin } from "vite";
import { createReadStream, readFileSync } from "node:fs";
import react from "@vitejs/plugin-react-swc";
import path from "path";
import { componentTagger } from "lovable-tagger";
import viteCompression from 'vite-plugin-compression';
import { ViteImageOptimizer } from 'vite-plugin-image-optimizer';
import { VitePWA } from 'vite-plugin-pwa';
import { SUPABASE_PUBLIC_CACHE, supabasePublicCachePattern } from './src/lib/pwaCache';
import { browserKeyProblems, browserSupabaseKey, isLegacyJwtKey } from './src/lib/supabaseKey';

// ─── MediaPipe (Smart Mode) ───
// The WASM files are served from this site under the exact version of the installed package,
// so the JS API and the WASM always match and no request goes to jsDelivr. Only the classic
// SIMD and non-SIMD builds are needed (FilesetResolver picks one); the module build is not.
const MEDIAPIPE_DIR = path.resolve(__dirname, 'node_modules/@mediapipe/tasks-vision');
const MEDIAPIPE_VERSION: string = JSON.parse(readFileSync(path.join(MEDIAPIPE_DIR, 'package.json'), 'utf8')).version;
const MEDIAPIPE_WASM_BASE = `mediapipe/${MEDIAPIPE_VERSION}/wasm`;
const MEDIAPIPE_WASM_FILES = [
  'vision_wasm_internal.js',
  'vision_wasm_internal.wasm',
  'vision_wasm_nosimd_internal.js',
  'vision_wasm_nosimd_internal.wasm',
];

function mediapipeWasm(): Plugin {
  return {
    name: 'mediapipe-wasm',
    // Dev server: serve the files straight from node_modules.
    configureServer(server) {
      const prefix = `/${MEDIAPIPE_WASM_BASE}/`;
      server.middlewares.use((req, res, next) => {
        const url = (req.url ?? '').split('?')[0];
        const file = url.startsWith(prefix) ? url.slice(prefix.length) : '';
        if (!MEDIAPIPE_WASM_FILES.includes(file)) return next();
        res.setHeader('Content-Type', file.endsWith('.wasm') ? 'application/wasm' : 'text/javascript');
        createReadStream(path.join(MEDIAPIPE_DIR, 'wasm', file)).pipe(res);
      });
    },
    // Build: emit them as assets, so the compression plugins also make .gz/.br copies.
    generateBundle() {
      for (const file of MEDIAPIPE_WASM_FILES) {
        this.emitFile({
          type: 'asset',
          fileName: `${MEDIAPIPE_WASM_BASE}/${file}`,
          source: readFileSync(path.join(MEDIAPIPE_DIR, 'wasm', file)),
        });
      }
    },
  };
}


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

  // The Supabase key ends up in the public bundle (src/lib/supabaseKey.ts). A key that bypasses
  // RLS must never get there: stop the build instead of publishing it.
  const keyProblems = browserKeyProblems(env);
  if (keyProblems.length > 0) throw new Error(keyProblems.join('\n'));
  if (isLegacyJwtKey(browserSupabaseKey(env))) {
    console.warn(
      '[supabase] Situs masih memakai kunci anon lama (JWT), yang menurut Supabase hanya dijamin ' +
        'berfungsi sampai akhir 2026. Isi VITE_SUPABASE_PUBLISHABLE_KEY dengan kunci publishable.',
    );
  }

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
  define: {
    __MEDIAPIPE_VERSION__: JSON.stringify(MEDIAPIPE_VERSION),
  },
  plugins: [
    react(),
    mediapipeWasm(),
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
        // Pengingat membaca: penangan push dan klik notifikasi (public/push-sw.js).
        importScripts: ['push-sw.js'],
        // Precache only the lightweight app shell (html, css, icons). JS route chunks
        // and fonts are runtime-cached on first use, so the browser fetches only the
        // chunks/font-weights it actually needs instead of all of them up front.
        globPatterns: ['**/*.{css,html,ico,png,svg}'],
        runtimeCaching: [
          {
            // Smart Mode: MediaPipe WASM (versioned path) and models (versioned file names).
            // Large (10 MB WASM, 4–8 MB models) and never change at the same URL: download once.
            urlPattern: /\/mediapipe\//,
            handler: 'CacheFirst',
            options: {
              cacheName: 'mediapipe',
              expiration: { maxEntries: 8, maxAgeSeconds: 60 * 60 * 24 * 365 },
              cacheableResponse: { statuses: [0, 200] }
            }
          },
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
    // The default filter (js, mjs, json, css, html) plus the MediaPipe WASM (10 MB → about 2.5 MB).
    viteCompression({
      algorithm: 'gzip',
      ext: '.gz',
      filter: /\.(js|mjs|json|css|html|wasm)$/i,
    }),
    viteCompression({
      algorithm: 'brotliCompress',
      ext: '.br',
      filter: /\.(js|mjs|json|css|html|wasm)$/i,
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
