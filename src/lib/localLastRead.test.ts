import { describe, expect, it } from 'vitest';
import { currentAyat, loadLocalLastRead, saveLocalLastRead } from './localLastRead';

const memory = () => {
  const data = new Map<string, string>();
  return { data, getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v) };
};

describe('local last read', () => {
  it('saves and loads the last ayat read on this device', () => {
    const storage = memory();
    expect(loadLocalLastRead(storage)).toBeNull();
    saveLocalLastRead({ surah: 2, ayat: 45, surahName: 'Al-Baqarah' }, storage, 1000);
    expect(loadLocalLastRead(storage)).toEqual({ surah: 2, ayat: 45, surahName: 'Al-Baqarah', at: 1000 });
  });

  it('ignores broken or impossible values', () => {
    const storage = memory();
    for (const bad of ['{nope', 'null', '{"surah":0,"ayat":1,"surahName":"x"}', '{"surah":115,"ayat":1,"surahName":"x"}', '{"surah":2,"ayat":0,"surahName":"x"}', '{"surah":2,"ayat":3,"surahName":""}']) {
      storage.data.set('qiraati-last-read-local', bad);
      expect(loadLocalLastRead(storage)).toBeNull();
    }
  });

  it('copes with storage that throws', () => {
    const blocked = { getItem: () => { throw new Error('SecurityError'); }, setItem: () => { throw new Error('QuotaExceeded'); } };
    expect(loadLocalLastRead(blocked)).toBeNull();
    expect(() => saveLocalLastRead({ surah: 1, ayat: 1, surahName: 'Al-Fatihah' }, blocked)).not.toThrow();
  });
});

describe('currentAyat', () => {
  const cards = [
    { ayat: 1, bottom: 50 },
    { ayat: 2, bottom: 300 },
    { ayat: 3, bottom: 700 },
  ];

  it('is the first ayat still reaching below the reading line', () => {
    expect(currentAyat(cards, 80)).toBe(2);
    expect(currentAyat(cards, 10)).toBe(1);
    expect(currentAyat(cards, 400)).toBe(3);
  });

  it('is the last ayat at the very end of the surah, and null with no cards', () => {
    expect(currentAyat(cards, 900)).toBe(3);
    expect(currentAyat([], 80)).toBeNull();
  });
});
