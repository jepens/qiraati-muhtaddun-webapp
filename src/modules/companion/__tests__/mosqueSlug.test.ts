import { describe, expect, it } from 'vitest';
import { captureMosqueSlug, parseMosqueSlug, type SlugStore } from '../lib/mosqueSlug';

const memoryStore = (initial: Record<string, string> = {}): SlugStore & { data: Record<string, string> } => {
  const data = { ...initial };
  return {
    data,
    getItem: (key) => data[key] ?? null,
    setItem: (key, value) => {
      data[key] = value;
    },
  };
};

describe('parseMosqueSlug', () => {
  it('accepts lowercase slugs and normalises case and spaces', () => {
    expect(parseMosqueSlug('masjid-al-muhtaddun')).toBe('masjid-al-muhtaddun');
    expect(parseMosqueSlug('  Masjid-A ')).toBe('masjid-a');
    expect(parseMosqueSlug('a')).toBe('a');
    expect(parseMosqueSlug('m2')).toBe('m2');
  });

  it('rejects anything the database CHECK would reject', () => {
    for (const raw of ['', '-a', 'a-', 'masjid a', 'masjid_a', 'masjíd', 'a'.repeat(41), '<script>']) {
      expect(parseMosqueSlug(raw), raw).toBeNull();
    }
    expect(parseMosqueSlug('a'.repeat(40))).toBe('a'.repeat(40));
    expect(parseMosqueSlug(null)).toBeNull();
    expect(parseMosqueSlug(undefined)).toBeNull();
  });
});

describe('captureMosqueSlug', () => {
  it('returns and remembers a valid ?m= slug', () => {
    const store = memoryStore();
    expect(captureMosqueSlug('?m=Masjid-A', store)).toBe('masjid-a');
    expect(store.data['belajar.mosque']).toBe('masjid-a');
  });

  it('falls back to the remembered slug when the link has none', () => {
    const store = memoryStore({ 'belajar.mosque': 'masjid-a' });
    expect(captureMosqueSlug('', store)).toBe('masjid-a');
    expect(captureMosqueSlug('?ulang=1', store)).toBe('masjid-a');
  });

  it('lets a newer valid link replace the remembered slug', () => {
    const store = memoryStore({ 'belajar.mosque': 'masjid-a' });
    expect(captureMosqueSlug('?m=masjid-b', store)).toBe('masjid-b');
    expect(store.data['belajar.mosque']).toBe('masjid-b');
  });

  it('ignores an invalid link and an invalid stored value', () => {
    expect(captureMosqueSlug('?m=bad slug', memoryStore({ 'belajar.mosque': 'masjid-a' }))).toBe('masjid-a');
    expect(captureMosqueSlug('', memoryStore({ 'belajar.mosque': 'Not Valid!' }))).toBeNull();
  });

  it('still works when storage is missing or throws', () => {
    expect(captureMosqueSlug('?m=masjid-a', undefined)).toBe('masjid-a');
    expect(captureMosqueSlug('', undefined)).toBeNull();
    const broken: SlugStore = {
      getItem: () => {
        throw new Error('blocked');
      },
      setItem: () => {
        throw new Error('blocked');
      },
    };
    expect(captureMosqueSlug('?m=masjid-a', broken)).toBe('masjid-a');
    expect(captureMosqueSlug('', broken)).toBeNull();
  });
});
