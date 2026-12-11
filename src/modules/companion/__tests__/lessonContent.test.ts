import { describe, expect, it } from 'vitest';
import { hasArabic, parseLessonContent } from '../lib/lessonContent';

const letter = { char: 'ب', voweled: 'بَ', name: 'Ba', sound: 'ba', tip: 'Rapatkan kedua bibir.' };
const question = { prompt: 'Huruf apa ini?', display: 'ب', options: ['Ba', 'Ta'], answer: 0 };

describe('parseLessonContent', () => {
  it('accepts well-formed content of each kind', () => {
    expect(parseLessonContent('letter', { intro: 'Halo', letters: [letter] })?.kind).toBe('letter');
    expect(parseLessonContent('letter', { intro: 'Halo', letters: [{ ...letter, char: 'ا', voweled: 'أَ', name: 'Alif', sound: 'a' }] })).not.toBeNull();
    expect(parseLessonContent('letter', { intro: 'Halo', letters: [{ ...letter, char: 'ا', voweled: 'إِ', name: 'Alif berkasrah', sound: 'i' }] })).not.toBeNull();
    expect(parseLessonContent('letter', { intro: 'Halo', letters: [{ ...letter, voweled: 'بَـ', name: 'Ba di awal kata' }] })).not.toBeNull();
    expect(parseLessonContent('drill', { intro: 'Latihan', questions: [question] })?.kind).toBe('drill');
    expect(parseLessonContent('reading', { intro: 'Baca', text: 'بَ تَ', tip: 'Pelan' })?.kind).toBe('reading');
  });

  it('rejects content that is not an object or does not match its kind', () => {
    expect(parseLessonContent('letter', null)).toBeNull();
    expect(parseLessonContent('letter', [])).toBeNull();
    expect(parseLessonContent('drill', { intro: 'Halo', letters: [letter] })).toBeNull();
    expect(parseLessonContent('reading', { intro: 'Baca', text: 'ba ta' })).toBeNull();
  });

  it('rejects broken letters', () => {
    const bad = (patch: object) => parseLessonContent('letter', { intro: 'Halo', letters: [{ ...letter, ...patch }] });
    expect(bad({ char: 'بب' })).toBeNull();
    expect(bad({ char: 'b' })).toBeNull();
    expect(bad({ voweled: 'تَ' })).toBeNull();
    expect(bad({ voweled: 'ba' })).toBeNull();
    expect(bad({ name: '' })).toBeNull();
    expect(parseLessonContent('letter', { intro: 'Halo', letters: [] })).toBeNull();
  });

  it('rejects broken drill questions', () => {
    const bad = (patch: object) => parseLessonContent('drill', { intro: 'Latihan', questions: [{ ...question, ...patch }] });
    expect(bad({ answer: 2 })).toBeNull();
    expect(bad({ answer: -1 })).toBeNull();
    expect(bad({ answer: 0.5 })).toBeNull();
    expect(bad({ options: ['Ba'] })).toBeNull();
    expect(bad({ options: ['Ba', 'Ba'] })).toBeNull();
    expect(bad({ options: ['a', 'b', 'c', 'd', 'e'] })).toBeNull();
    expect(bad({ display: 'ba' })).toBeNull();
    expect(bad({ prompt: '' })).toBeNull();
  });
});

describe('hasArabic', () => {
  it('tells Arabic options from Latin ones', () => {
    expect(hasArabic('ب')).toBe(true);
    expect(hasArabic('Ba')).toBe(false);
    expect(hasArabic('ḥa')).toBe(false);
  });
});
