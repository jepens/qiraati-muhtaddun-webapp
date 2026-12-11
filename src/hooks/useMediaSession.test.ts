import { describe, expect, it } from 'vitest';
import { quranMediaTrack } from './useMediaSession';

describe('quranMediaTrack', () => {
  it('names the surah, ayat and qari for one ayat', () => {
    expect(quranMediaTrack({ surahName: 'Al-Fatihah', ayat: 2, ayatCount: 7, qariName: 'Misyari Rasyid Al-Afasi' })).toEqual({
      title: 'Al-Fatihah · Ayat 2 dari 7',
      artist: 'Misyari Rasyid Al-Afasi',
      album: "Al-Qur'an · Masjid Al-Muhtaddun",
    });
  });

  it('says "Satu surat" for the whole surah, and falls back when the qari is unknown', () => {
    expect(quranMediaTrack({ surahName: 'Yasin', ayat: null, ayatCount: 83, qariName: undefined })).toEqual({
      title: 'Yasin · Satu surat',
      artist: 'Murattal',
      album: "Al-Qur'an · Masjid Al-Muhtaddun",
    });
    expect(quranMediaTrack({ surahName: 'Yasin', ayat: 1, ayatCount: 83, qariName: '  ' }).artist).toBe('Murattal');
  });
});
