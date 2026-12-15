import { describe, expect, it } from 'vitest';
import { browserKeyProblems, browserSupabaseKey, isLegacyJwtKey, unsafeBrowserKeyReason } from './supabaseKey';

// Nilai uji dirakit saat tes berjalan: tidak ada kunci (asli maupun palsu) yang tertulis utuh di repo,
// supaya pemindai rahasia tidak menandainya.
const base64Url = (value: object) =>
  btoa(JSON.stringify(value)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const fakeJwt = (claims: object) => `${base64Url({ alg: 'HS256', typ: 'JWT' })}.${base64Url(claims)}.tanda-tangan-uji`;
const publishable = ['sb', 'publishable', 'kunci-uji'].join('_');
const secret = ['sb', 'secret', 'kunci-uji'].join('_');

describe('browserSupabaseKey', () => {
  it('prefers the publishable key', () => {
    expect(browserSupabaseKey({ VITE_SUPABASE_PUBLISHABLE_KEY: publishable, VITE_SUPABASE_ANON_KEY: 'lama' })).toBe(publishable);
  });

  it('falls back to the legacy anon key while the new variable is unset or blank', () => {
    expect(browserSupabaseKey({ VITE_SUPABASE_ANON_KEY: 'lama' })).toBe('lama');
    expect(browserSupabaseKey({ VITE_SUPABASE_PUBLISHABLE_KEY: '  ', VITE_SUPABASE_ANON_KEY: 'lama' })).toBe('lama');
  });

  it('trims stray whitespace from pasted values', () => {
    expect(browserSupabaseKey({ VITE_SUPABASE_PUBLISHABLE_KEY: ` ${publishable}\n` })).toBe(publishable);
  });

  it('returns an empty string when neither is set', () => {
    expect(browserSupabaseKey({})).toBe('');
  });
});

describe('unsafeBrowserKeyReason', () => {
  it('accepts publishable and legacy anon keys', () => {
    expect(unsafeBrowserKeyReason(publishable)).toBeNull();
    expect(unsafeBrowserKeyReason(fakeJwt({ iss: 'supabase', role: 'anon' }))).toBeNull();
  });

  it('rejects secret keys', () => {
    expect(unsafeBrowserKeyReason(secret)).toMatch(/secret/);
  });

  it('rejects legacy service_role keys', () => {
    expect(unsafeBrowserKeyReason(fakeJwt({ iss: 'supabase', role: 'service_role' }))).toMatch(/service_role/);
  });

  it('does not throw on malformed JWT-looking values', () => {
    expect(unsafeBrowserKeyReason('eyJbukan-jwt')).toBeNull();
    expect(unsafeBrowserKeyReason('eyJ.%%%.x')).toBeNull();
  });
});

describe('browserKeyProblems', () => {
  it('is empty for safe keys', () => {
    expect(browserKeyProblems({ VITE_SUPABASE_PUBLISHABLE_KEY: publishable, VITE_SUPABASE_ANON_KEY: fakeJwt({ role: 'anon' }) })).toEqual([]);
    expect(browserKeyProblems({})).toEqual([]);
  });

  it('checks both variables, since Vite bundles every one the code reads', () => {
    const problems = browserKeyProblems({ VITE_SUPABASE_PUBLISHABLE_KEY: publishable, VITE_SUPABASE_ANON_KEY: ` ${secret}` });
    expect(problems).toHaveLength(1);
    expect(problems[0]).toMatch(/^VITE_SUPABASE_ANON_KEY berisi kunci secret/);

    const both = browserKeyProblems({
      VITE_SUPABASE_PUBLISHABLE_KEY: secret,
      VITE_SUPABASE_ANON_KEY: fakeJwt({ role: 'service_role' }),
    });
    expect(both).toHaveLength(2);
  });
});

describe('isLegacyJwtKey', () => {
  it('tells legacy JWT keys from the new ones', () => {
    expect(isLegacyJwtKey(fakeJwt({ role: 'anon' }))).toBe(true);
    expect(isLegacyJwtKey(publishable)).toBe(false);
  });
});
