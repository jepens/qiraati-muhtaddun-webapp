# Masjid Al-Muhtaddun & Qiraati

Website resmi Masjid Al-Muhtaddun sekaligus aplikasi **Qiraati** untuk membaca Al-Qur'an, tafsir,
doa, jadwal sholat, galeri, game hafalan, dan AI chat Islami (RAG + Gemini).

## Stack

- **Frontend:** Vite + React 18 + TypeScript, shadcn/ui (Radix) + Tailwind, React Router v6, TanStack Query. PWA (vite-plugin-pwa).
- **Backend:** Supabase (Auth, Postgres + RLS, Storage) + 1 Edge Function `ask-gemini` (Google Gemini).
- **API proxy:** service Express kecil (`backend-example/`, container `qiraati-api`) yang mem-proxy data Al-Qur'an / jadwal sholat / doa dari [equran.id](https://equran.id).
- **Deploy:** Docker Compose — Caddy (reverse proxy + HTTPS otomatis) → nginx (serve SPA + proxy `/api`, `/equran-api`, `/equran-vector`) → qiraati-api.

## Prasyarat

- **Node.js 20.19+** (Vite 7 tidak mendukung Node 18). Untuk produksi: Docker + Docker Compose.

## Pengembangan lokal

```bash
cp env.template .env        # isi VITE_SUPABASE_URL & VITE_SUPABASE_ANON_KEY
npm ci
npm run dev                 # Vite dev server di http://localhost:8080
```

Skrip lain: `npm run build` (build produksi), `npm run preview`, `npm run lint`.

## Deploy ke VPS (Docker Compose)

Set `VITE_SUPABASE_URL` & `VITE_SUPABASE_ANON_KEY` (build args), lalu deploy. Stack ini **tidak**
mem-publish port 80/443 — reverse-proxy platform yang menangani ingress + HTTPS.

**EasyPanel (yang dipakai proyek ini):**
1. Buat service **Compose** dari repo ini (branch `main`, file `docker-compose.yml`), isi env Supabase.
2. Di service `qiraati-webapp` → **Domains** → tambah domain Anda → **port 8080**. Traefik EasyPanel
   menerbitkan sertifikat HTTPS (Let's Encrypt) otomatis. Jangan tambahkan `ports:` di compose —
   EasyPanel sudah memegang 80/443 (kalau dipaksa: `port is already allocated`).

**Plain `docker compose` di VPS polos (tanpa panel):** front-kan dengan Caddy/nginx/Cloudflare Tunnel,
atau tambahkan `ports: ["80:8080"]` pada `qiraati-webapp`. Lihat [DEPLOYMENT.md](DEPLOYMENT.md) & `setup-vps.sh`.

## Database (Supabase)

Skema dikelola sebagai migrasi SQL di [`supabase/migrations/`](supabase/migrations/). Terapkan via Supabase CLI:

```bash
supabase db push
```

> **Penting (keamanan):** migrasi `20260628120000_harden_rls_admin_writes.sql` mengunci semua
> operasi tulis konten (homepage, kegiatan, galeri, profil, dll.) hanya untuk admin (`is_admin()`).
> Gerbang admin di sisi React (`AdminRoute`) **bukan** batas keamanan — RLS-lah yang menegakkannya.

Edge Function `ask-gemini` butuh secret `GEMINI_API_KEY` (set di dashboard Supabase, **bukan** di `.env` frontend).

## Struktur singkat

```
src/
  pages/        rute halaman (lazy-loaded)
  components/   UI (ui/ = shadcn) + admin/
  providers/    + contexts/ + hooks/   state & data
  services/     integrasi equran / gemini
  lib/          supabase client, config, utils
supabase/       migrations + functions/ask-gemini
backend-example/ Express proxy equran.id (container qiraati-api)
```
