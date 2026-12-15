/**
 * Kunci Supabase yang dipasang di situs (ikut ter-bundle, jadi selalu publik).
 *
 * Kunci publishable (sb_publishable_...) menggantikan kunci anon lama yang berbentuk JWT; menurut
 * Supabase, kunci lama hanya dijamin berfungsi sampai akhir 2026. VITE_SUPABASE_ANON_KEY masih
 * dibaca sebagai cadangan selama masa peralihan, supaya deploy tidak rusak sebelum variabel baru
 * diisi di EasyPanel.
 *
 * Dipakai di src/lib/supabase.ts (browser) dan vite.config.ts (saat build), sehingga modul ini
 * tidak boleh bergantung pada API khusus browser atau Node.
 */

export interface SupabaseKeyEnv {
  VITE_SUPABASE_PUBLISHABLE_KEY?: string;
  VITE_SUPABASE_ANON_KEY?: string;
}

/** Kunci untuk createClient: publishable bila ada, selain itu kunci anon lama; '' bila keduanya kosong. */
export function browserSupabaseKey(env: SupabaseKeyEnv): string {
  return env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim() || env.VITE_SUPABASE_ANON_KEY?.trim() || '';
}

/** Kunci lama berbentuk JWT (eyJ...), mis. anon atau service_role. */
export function isLegacyJwtKey(key: string): boolean {
  return key.startsWith('eyJ');
}

function jwtRole(key: string): string | null {
  const payload = key.split('.')[1];
  if (!payload) return null;
  try {
    const base64 = payload.replace(/-/g, '+').replace(/_/g, '/');
    const claims: unknown = JSON.parse(atob(base64 + '='.repeat((4 - (base64.length % 4)) % 4)));
    return claims && typeof claims === 'object' && typeof (claims as { role?: unknown }).role === 'string'
      ? (claims as { role: string }).role
      : null;
  } catch {
    return null;
  }
}

/**
 * Alasan kunci ini tidak boleh dipasang di situs, atau null bila boleh. Kunci secret dan
 * service_role melewati RLS: bila ikut ter-bundle, siapa pun bisa membaca dan mengubah semua data.
 */
export function unsafeBrowserKeyReason(key: string): string | null {
  if (key.startsWith('sb_secret_')) return 'kunci secret (sb_secret_...)';
  if (isLegacyJwtKey(key) && jwtRole(key) === 'service_role') return 'kunci service_role';
  return null;
}

/**
 * Masalah pada variabel kunci, untuk menghentikan build (vite.config.ts). Kedua variabel diperiksa,
 * bukan hanya yang terpilih: Vite menyisipkan setiap variabel yang dirujuk kode ke dalam bundle.
 */
export function browserKeyProblems(env: SupabaseKeyEnv): string[] {
  const problems: string[] = [];
  for (const name of ['VITE_SUPABASE_PUBLISHABLE_KEY', 'VITE_SUPABASE_ANON_KEY'] as const) {
    const reason = unsafeBrowserKeyReason(env[name]?.trim() ?? '');
    if (reason) {
      problems.push(
        `${name} berisi ${reason}. Kunci ini melewati RLS dan akan terbaca siapa pun yang membuka situs; ` +
          'pakai kunci publishable (sb_publishable_...) dari Settings > API Keys.',
      );
    }
  }
  return problems;
}
