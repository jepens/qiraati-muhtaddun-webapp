import type { User } from '@supabase/supabase-js';

// Linking a guest (anonymous user) to a Google account goes through a redirect to Google and
// back. When it comes back with an error (the user pressed Cancel, the Google account already
// belongs to another user, ...), supabase-js reads the error from the URL when the client is
// created and, for most errors, removes the current session. For a guest that session is the
// only key to their progress, so it must survive a failed or cancelled link.
//
// captureLinkError() runs before the Supabase client is created: when a link is pending it moves
// the error out of the URL (so supabase-js never sees it) into session storage, where the UI
// picks it up with takeLinkResult().

const PENDING_KEY = 'auth.link-pending';
const RESULT_KEY = 'auth.link-result';
const ERROR_PARAMS = ['error', 'error_code', 'error_description'];
// A link left unfinished (Back from Google) must not catch errors from a later, unrelated sign-in.
const PENDING_TTL_MS = 30 * 60 * 1000;

export interface LinkResult {
  ok: false;
  /** Supabase's error_code when given (identity_already_exists, ...), else the OAuth error. */
  code: string;
  /** The OAuth error (access_denied when the user cancelled at Google), if any. */
  error: string | null;
  description: string | null;
}

type KeyValueStore = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

interface Env {
  storage?: KeyValueStore;
  location?: Pick<Location, 'href'>;
  replaceUrl?: (url: string) => void;
  now?: () => number;
}

function sessionStore(): KeyValueStore | undefined {
  try {
    return typeof window === 'undefined' ? undefined : window.sessionStorage;
  } catch {
    return undefined;
  }
}

const defaults = (env: Env = {}) => ({
  storage: env.storage ?? sessionStore(),
  location: env.location ?? (typeof window === 'undefined' ? undefined : window.location),
  replaceUrl:
    env.replaceUrl ??
    ((url: string) => {
      window.history.replaceState(window.history.state, '', url);
    }),
  now: env.now ?? Date.now,
});

/** Call right before redirecting to Google to link the current user. */
export function markLinkPending(env?: Env): void {
  const { storage, now } = defaults(env);
  storage?.setItem(PENDING_KEY, String(now()));
}

export function isLinkPending(env?: Env): boolean {
  const { storage, now } = defaults(env);
  const startedAt = Number(storage?.getItem(PENDING_KEY));
  return Number.isFinite(startedAt) && startedAt > 0 && now() - startedAt < PENDING_TTL_MS;
}

export function clearLinkPending(env?: Env): void {
  defaults(env).storage?.removeItem(PENDING_KEY);
}

/**
 * If a link is pending and the URL carries an OAuth error, store the error and remove it from
 * the URL. Returns true when it did so. Must run before the Supabase client is created.
 */
export function captureLinkError(env?: Env): boolean {
  const { storage, location, replaceUrl } = defaults(env);
  if (!storage || !location || !isLinkPending(env)) return false;

  const url = new URL(location.href);
  const hash = new URLSearchParams(url.hash.replace(/^#/, ''));
  const read = (key: string) => url.searchParams.get(key) ?? hash.get(key);
  const error = read('error');
  const code = read('error_code') ?? error;
  const description = read('error_description');
  if (!code && !description) return false;

  const result: LinkResult = { ok: false, code: code ?? 'unknown', error, description };
  storage.setItem(RESULT_KEY, JSON.stringify(result));
  storage.removeItem(PENDING_KEY);

  for (const key of ERROR_PARAMS) {
    url.searchParams.delete(key);
    hash.delete(key);
  }
  const rest = hash.toString();
  replaceUrl(`${url.pathname}${url.search}${rest ? `#${rest}` : ''}`);
  return true;
}

/** The error captured from the last link attempt, once; null if there is none. */
export function takeLinkResult(env?: Env): LinkResult | null {
  const { storage } = defaults(env);
  const raw = storage?.getItem(RESULT_KEY);
  if (!raw) return null;
  storage?.removeItem(RESULT_KEY);
  try {
    const parsed = JSON.parse(raw) as LinkResult;
    return typeof parsed?.code === 'string' ? parsed : null;
  } catch {
    return null;
  }
}

// Supabase copies the Google name and photo into user_metadata when an account signs up with
// Google, but not when a guest links Google later. Without them the navbar shows only the email
// and the game leaderboard shows "Pemain XXXX".
const PROFILE_KEYS = ['full_name', 'name', 'avatar_url', 'picture'] as const;

/**
 * The Google profile fields (name, photo) that a permanent account's user_metadata lacks but its
 * Google identity has; null when there is nothing to add.
 */
export function missingGoogleProfile(
  user: Pick<User, 'is_anonymous' | 'user_metadata' | 'identities'> | null
): Record<string, string> | null {
  if (!user || user.is_anonymous) return null;
  const google = user.identities?.find((identity) => identity.provider === 'google')?.identity_data;
  if (!google) return null;

  const meta = user.user_metadata ?? {};
  const missing: Record<string, string> = {};
  for (const key of PROFILE_KEYS) {
    const value = google[key];
    const current = meta[key];
    const hasCurrent = typeof current === 'string' && current.trim() !== '';
    if (!hasCurrent && typeof value === 'string' && value.trim() !== '') missing[key] = value;
  }
  return Object.keys(missing).length > 0 ? missing : null;
}
