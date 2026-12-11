import { describe, expect, it } from 'vitest';
import { LEGACY_SUPABASE_CACHE, removeLegacySupabaseCache, supabasePublicCachePattern } from './pwaCache';

const HOST = 'abcd1234.supabase.co';
const base = `https://${HOST}`;

describe('supabasePublicCachePattern', () => {
  const pattern = supabasePublicCachePattern(HOST);

  it('caches public content and public images', () => {
    for (const path of [
      '/rest/v1/about_content?select=*',
      '/rest/v1/activities?select=*&order=date.desc',
      '/rest/v1/albums?select=*',
      '/rest/v1/photos?select=*&album_id=eq.1',
      '/rest/v1/facilities',
      '/rest/v1/homepage_content?select=*',
      '/storage/v1/object/public/photos/masjid.jpg',
    ]) {
      expect(pattern.test(base + path), path).toBe(true);
    }
  });

  it('never caches personal data or auth', () => {
    for (const path of [
      '/rest/v1/profiles?select=role&id=eq.1',
      '/rest/v1/profiles?select=*',
      '/rest/v1/ayat_bookmarks?select=*',
      '/rest/v1/last_read?select=*',
      '/rest/v1/reading_daily?select=*',
      '/rest/v1/khatam_target?select=*',
      '/rest/v1/game_scores?select=*',
      '/rest/v1/user_achievements?select=*',
      '/rest/v1/learn_profiles?select=*',
      '/rest/v1/learn_completions?select=*',
      '/rest/v1/learn_lessons?select=*',
      '/rest/v1/rpc/get_leaderboard',
      '/auth/v1/user',
      '/auth/v1/token?grant_type=refresh_token',
      '/storage/v1/object/sign/photos/x.jpg',
      '/storage/v1/object/photos/x.jpg',
    ]) {
      expect(pattern.test(base + path), path).toBe(false);
    }
  });

  it('does not match a table that only starts with a public name, or another host', () => {
    expect(pattern.test(`${base}/rest/v1/photos_private?select=*`)).toBe(false);
    expect(pattern.test('https://other.supabase.co/rest/v1/activities')).toBe(false);
    expect(pattern.test(`https://${HOST}.evil.test/rest/v1/activities`)).toBe(false);
  });

  it('falls back to any supabase.co host when none is configured', () => {
    const any = supabasePublicCachePattern('');
    expect(any.test('https://xyz.supabase.co/rest/v1/activities')).toBe(true);
    expect(any.test('https://xyz.supabase.co/rest/v1/ayat_bookmarks')).toBe(false);
  });
});

describe('removeLegacySupabaseCache', () => {
  it('deletes the old cache, and copes with no Cache API', async () => {
    const deleted: string[] = [];
    await expect(removeLegacySupabaseCache({ delete: async (name: string) => (deleted.push(name), true) })).resolves.toBe(true);
    expect(deleted).toEqual([LEGACY_SUPABASE_CACHE]);
    await expect(removeLegacySupabaseCache(undefined)).resolves.toBe(false);
    await expect(removeLegacySupabaseCache({ delete: async () => Promise.reject(new Error('blocked')) })).resolves.toBe(false);
  });
});
