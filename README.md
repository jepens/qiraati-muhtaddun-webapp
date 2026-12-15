# Masjid Al-Muhtaddun & Qiraati

Website resmi Masjid Al-Muhtaddun sekaligus aplikasi **Qiraati** untuk membaca Al-Qur'an, tafsir,
doa, jadwal sholat, galeri, dan game hafalan.

## Stack

- **Frontend:** Vite + React 18 + TypeScript, shadcn/ui (Radix) + Tailwind, React Router v6, TanStack Query. PWA (vite-plugin-pwa).
- **Backend:** Supabase (Auth, Postgres + RLS, Storage).
- **Data Al-Qur'an / jadwal sholat / doa:** [equran.id](https://equran.id), lewat proxy same-origin di nginx (`/equran-api`, `/equran-doa`, `/equran-vector`). Tidak ada service backend terpisah.
- **Deploy:** Docker Compose dengan satu service (`qiraati-webapp`): nginx menyajikan SPA dan mem-proxy equran.id. HTTPS ditangani reverse proxy platform (Traefik di EasyPanel).

## Prasyarat

- **Node.js 22.12+** (syarat vitest 5; CI dan image Docker memakai Node 26). Untuk produksi: Docker + Docker Compose.

## Pengembangan lokal

```bash
cp env.template .env        # isi VITE_SUPABASE_URL & VITE_SUPABASE_PUBLISHABLE_KEY
npm ci
npm run dev                 # Vite dev server di http://localhost:8080
```

Skrip lain: `npm run build` (build produksi), `npm run preview`, `npm run lint`, `npm test` (vitest).

## Deploy ke VPS (Docker Compose)

Set `VITE_SUPABASE_URL` & `VITE_SUPABASE_PUBLISHABLE_KEY` (build args), lalu deploy. Kuncinya
adalah kunci **publishable** (`sb_publishable_...`, Supabase → Settings → API Keys); build menolak
kunci secret atau `service_role`. `VITE_SUPABASE_ANON_KEY` (kunci anon lama) hanya cadangan selama
peralihan. Stack ini **tidak** mem-publish port 80/443 — reverse-proxy platform yang menangani
ingress + HTTPS.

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

## Struktur singkat

```
src/
  pages/        rute halaman (lazy-loaded)
  components/   UI (ui/ = shadcn) + admin/
  providers/    + contexts/ + hooks/   state & data
  services/     integrasi equran
  lib/          supabase client, config, utils
supabase/       migrations
nginx.conf      SPA + proxy equran.id (produksi)
```
