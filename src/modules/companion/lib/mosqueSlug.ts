// Mosque attribution: a mosque site links to /belajar?m=<slug>, and the slug is stored on the
// learner's profile when they start, so sign-ups can be counted per mosque.

// Same rule as the CHECK on learn_profiles.mosque_slug: 1–40 characters, lowercase letters,
// digits and dashes, not starting or ending with a dash.
const SLUG_PATTERN = /^[a-z0-9](?:[a-z0-9-]{0,38}[a-z0-9])?$/;
const STORAGE_KEY = 'belajar.mosque';

export type SlugStore = Pick<Storage, 'getItem' | 'setItem'>;

export function parseMosqueSlug(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const slug = raw.trim().toLowerCase();
  return SLUG_PATTERN.test(slug) ? slug : null;
}

function browserStore(): SlugStore | undefined {
  try {
    return typeof window === 'undefined' ? undefined : window.localStorage;
  } catch {
    // Storage can be blocked (private mode, strict cookie settings); attribution is optional.
    return undefined;
  }
}

/**
 * The slug from `?m=` when it is valid, remembered so it survives navigating away before the
 * learner presses "Mulai"; otherwise the slug remembered from an earlier visit, if any.
 */
export function captureMosqueSlug(search: string, store: SlugStore | undefined = browserStore()): string | null {
  const fromLink = parseMosqueSlug(new URLSearchParams(search).get('m'));
  try {
    if (fromLink) {
      store?.setItem(STORAGE_KEY, fromLink);
      return fromLink;
    }
    return parseMosqueSlug(store?.getItem(STORAGE_KEY));
  } catch {
    return fromLink;
  }
}
