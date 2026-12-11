import { describe, expect, it } from 'vitest';
import type { User } from '@supabase/supabase-js';
import {
  captureLinkError,
  clearLinkPending,
  isLinkPending,
  markLinkPending,
  missingGoogleProfile,
  takeLinkResult,
} from './identityLink';

const memory = () => {
  const data: Record<string, string> = {};
  return { data, getItem: (k: string) => data[k] ?? null, setItem: (k: string, v: string) => { data[k] = v; }, removeItem: (k: string) => { delete data[k]; } };
};

const env = (href: string, storage = memory()) => {
  const replaced: string[] = [];
  return { storage, location: { href }, replaceUrl: (u: string) => replaced.push(u), replaced };
};

describe('captureLinkError', () => {
  it('moves an error out of the hash when a link is pending', () => {
    const e = env('https://almuhtadun.com/belajar/jalur#error=server_error&error_code=identity_already_exists&error_description=Identity+is+already+linked+to+another+user');
    markLinkPending(e);
    expect(captureLinkError(e)).toBe(true);
    expect(e.replaced).toEqual(['/belajar/jalur']);
    expect(isLinkPending(e)).toBe(false);
    expect(takeLinkResult(e)).toEqual({
      ok: false,
      code: 'identity_already_exists',
      error: 'server_error',
      description: 'Identity is already linked to another user',
    });
    expect(takeLinkResult(e)).toBeNull();
  });

  it('handles errors in the query string and keeps other parameters', () => {
    const e = env('https://almuhtadun.com/belajar/jalur?m=masjid-a&error=access_denied&error_description=User+cancelled#keep=1');
    markLinkPending(e);
    expect(captureLinkError(e)).toBe(true);
    expect(e.replaced).toEqual(['/belajar/jalur?m=masjid-a#keep=1']);
    expect(takeLinkResult(e)).toEqual({ ok: false, code: 'access_denied', error: 'access_denied', description: 'User cancelled' });
  });

  it('leaves the URL alone when no link is pending (normal sign-in errors stay with supabase-js)', () => {
    const e = env('https://almuhtadun.com/#error=access_denied&error_description=x');
    expect(captureLinkError(e)).toBe(false);
    expect(e.replaced).toEqual([]);
  });

  it('does nothing on a pending link without an error (success or no callback yet)', () => {
    const e = env('https://almuhtadun.com/belajar/jalur#access_token=abc&refresh_token=def');
    markLinkPending(e);
    expect(captureLinkError(e)).toBe(false);
    expect(isLinkPending(e)).toBe(true);
    clearLinkPending(e);
    expect(isLinkPending(e)).toBe(false);
  });

  it('keeps the OAuth error apart from a Supabase error code', () => {
    const e = env('https://almuhtadun.com/#error=access_denied&error_code=provider_error&error_description=x');
    markLinkPending(e);
    captureLinkError(e);
    expect(takeLinkResult(e)).toMatchObject({ code: 'provider_error', error: 'access_denied' });
  });

  it('forgets a link left unfinished for more than 30 minutes', () => {
    let clock = 1_000_000;
    const e = { ...env('https://almuhtadun.com/#error=access_denied&error_description=x'), now: () => clock };
    markLinkPending(e);
    clock += 29 * 60 * 1000;
    expect(isLinkPending(e)).toBe(true);
    clock += 2 * 60 * 1000;
    expect(isLinkPending(e)).toBe(false);
    expect(captureLinkError(e)).toBe(false);
    expect(e.replaced).toEqual([]);
  });

  it('ignores a stored result that is not valid', () => {
    const s = memory();
    s.setItem('auth.link-result', 'not json');
    expect(takeLinkResult({ storage: s })).toBeNull();
  });
});

describe('missingGoogleProfile', () => {
  const googleData = { full_name: 'Siti Aminah', name: 'Siti Aminah', avatar_url: 'https://lh3.example/a.jpg', picture: 'https://lh3.example/a.jpg', email: 'x@example.test' };
  const user = (overrides: Partial<User>) =>
    ({
      is_anonymous: false,
      user_metadata: { email_verified: true },
      identities: [{ provider: 'google', identity_data: googleData }],
      ...overrides,
    }) as unknown as User;

  it('returns the Google name and photo a linked account lacks', () => {
    expect(missingGoogleProfile(user({}))).toEqual({
      full_name: 'Siti Aminah',
      name: 'Siti Aminah',
      avatar_url: 'https://lh3.example/a.jpg',
      picture: 'https://lh3.example/a.jpg',
    });
  });

  it('only adds what is missing, and nothing when all is there', () => {
    expect(missingGoogleProfile(user({ user_metadata: { full_name: 'Nama Sendiri', name: 'Nama Sendiri' } }))).toEqual({
      avatar_url: 'https://lh3.example/a.jpg',
      picture: 'https://lh3.example/a.jpg',
    });
    expect(missingGoogleProfile(user({ user_metadata: { ...googleData } }))).toBeNull();
  });

  it('does nothing for guests, accounts without Google, or empty Google data', () => {
    expect(missingGoogleProfile(null)).toBeNull();
    expect(missingGoogleProfile(user({ is_anonymous: true }))).toBeNull();
    expect(missingGoogleProfile(user({ identities: [] }))).toBeNull();
    expect(missingGoogleProfile(user({ identities: [{ provider: 'google', identity_data: { full_name: ' ' } }] as never }))).toBeNull();
  });
});
