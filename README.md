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

```bash
cp env.template .env        # isi Supabase + DOMAIN (mis. masjid.example.com)
docker compose up -d --build
```

- Set **`DOMAIN`** di `.env` ke domain Anda (arahkan A record ke IP VPS). Caddy otomatis menerbitkan
  sertifikat Let's Encrypt dan menyajikan **HTTPS** di port 443 — wajib agar PWA & Google OAuth berfungsi.
- Tanpa `DOMAIN`, Caddy menyajikan HTTP biasa di port 80 (hanya untuk testing).
- `setup-vps.sh` membantu menyiapkan VPS baru (install Docker, firewall, swap). Lihat juga
  [DEPLOYMENT.md](DEPLOYMENT.md) dan [DOCKER_ENVIRONMENTS.md](DOCKER_ENVIRONMENTS.md).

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
