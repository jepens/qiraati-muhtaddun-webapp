// What the PWA service worker may keep from Supabase.
//
// Only public content is cached: a cached response stays on the device after the user signs out
// and can be read back from the browser's storage, so personal data (bookmarks, reading progress,
// learning data, game scores, the user record, and for admins every user's email in `profiles`)
// must never land there. Requests that match no rule go straight to the network.

/** Tables whose rows are the same for every visitor and hold no personal data. */
export const PUBLIC_SUPABASE_TABLES = [
  'about_content',
  'activities',
  'albums',
  'facilities',
  'homepage_content',
  'photos',
] as const;

export const SUPABASE_PUBLIC_CACHE = 'supabase-public';

/** Earlier builds cached every Supabase response here, personal ones included. */
export const LEGACY_SUPABASE_CACHE = 'supabase-cache';

const escapeRegExp = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * Matches GET URLs of the public tables (REST) and of public storage objects on the given
 * Supabase host (any *.supabase.co host when it is empty).
 */
export function supabasePublicCachePattern(host: string): RegExp {
  const hostPattern = host ? escapeRegExp(host) : '[a-z0-9-]+\\.supabase\\.co';
  const tables = PUBLIC_SUPABASE_TABLES.join('|');
  return new RegExp(`^https://${hostPattern}/(?:rest/v1/(?:${tables})(?:\\?|$)|storage/v1/object/public/)`, 'i');
}

/** Deletes the cache that earlier builds filled with personal responses. Safe to call on every start. */
export async function removeLegacySupabaseCache(
  cacheStorage: Pick<CacheStorage, 'delete'> | undefined = typeof caches === 'undefined' ? undefined : caches
): Promise<boolean> {
  if (!cacheStorage) return false;
  try {
    return await cacheStorage.delete(LEGACY_SUPABASE_CACHE);
  } catch {
    return false;
  }
}
