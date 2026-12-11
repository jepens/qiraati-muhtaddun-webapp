import { describe, expect, it } from 'vitest';
import { formatWibDay, HIJAIYAH, knownLetters, levelProgress, recentCompletions, studyDays } from '../lib/progress';
import type { Lesson } from '../types';

const letterLesson = (id: string, chars: string[], level: Lesson['level'] = 'A'): Lesson => ({
  id,
  level,
  order_index: 1,
  title: id,
  kind: 'letter',
  status: 'published',
  content: { intro: 'x', letters: chars.map((char) => ({ char, voweled: `${char}َ`, name: char, sound: 'a', tip: 'x' })) },
});
const drill = (id: string, level: Lesson['level'] = 'A'): Lesson => ({
  id,
  level,
  order_index: 2,
  title: id,
  kind: 'drill',
  status: 'published',
  content: { intro: 'x', questions: [{ prompt: 'p', options: ['a', 'b'], answer: 0 }] },
});

describe('HIJAIYAH', () => {
  it('has the 28 letters plus hamzah, each once', () => {
    expect(HIJAIYAH).toHaveLength(29);
    expect(new Set(HIJAIYAH).size).toBe(29);
  });
});

describe('knownLetters', () => {
  const lessons = [letterLesson('a1', ['ب', 'ت']), drill('a2'), letterLesson('a3', ['ج']), letterLesson('b1', ['د'], 'B')];

  it('collects the letters of finished level A letter lessons only', () => {
    expect([...knownLetters('A', lessons, new Set(['a1', 'a2']))].sort()).toEqual(['ب', 'ت'].sort());
    expect(knownLetters('A', lessons, new Set(['b1'])).size).toBe(0);
  });

  it('counts every letter as known once the learner is past level A', () => {
    expect(knownLetters('B', lessons, new Set()).size).toBe(29);
    expect(knownLetters('D', [], new Set()).size).toBe(29);
  });

  it('ignores a letter lesson whose content does not validate', () => {
    const broken: Lesson = { ...letterLesson('x', ['ب']), content: { intro: 'x', letters: [] } };
    expect(knownLetters('A', [broken], new Set(['x'])).size).toBe(0);
  });
});

describe('levelProgress', () => {
  it('counts done and total per level, zero for levels without lessons', () => {
    const lessons = [letterLesson('a1', ['ب']), drill('a2'), drill('b1', 'B')];
    expect(levelProgress(lessons, new Set(['a1', 'b1', 'gone']))).toEqual({
      A: { done: 1, total: 2 },
      B: { done: 1, total: 1 },
      C: { done: 0, total: 0 },
      D: { done: 0, total: 0 },
    });
  });
});

describe('studyDays', () => {
  it('counts distinct WIB days, so 23:30 and 00:30 WIB are two days', () => {
    expect(
      studyDays([
        { lesson_id: 'a', completed_at: '2026-12-11T16:30:00Z' }, // 23:30 WIB, 11 Dec
        { lesson_id: 'b', completed_at: '2026-12-11T17:30:00Z' }, // 00:30 WIB, 12 Dec
        { lesson_id: 'c', completed_at: '2026-12-12T03:00:00Z' }, // 10:00 WIB, 12 Dec
      ])
    ).toBe(2);
    expect(studyDays([])).toBe(0);
  });
});

describe('recentCompletions', () => {
  it('returns the newest first, joined with the lesson, skipping unknown lessons', () => {
    const lessons = [drill('a'), drill('b'), drill('c')];
    const recent = recentCompletions(
      [
        { lesson_id: 'a', completed_at: '2026-12-09T01:00:00Z' },
        { lesson_id: 'gone', completed_at: '2026-12-12T01:00:00Z' },
        { lesson_id: 'c', completed_at: '2026-12-11T01:00:00Z' },
        { lesson_id: 'b', completed_at: '2026-12-10T01:00:00Z' },
      ],
      lessons,
      2
    );
    expect(recent.map((item) => item.lesson.id)).toEqual(['c', 'b']);
  });
});

describe('formatWibDay', () => {
  it('formats the day in Indonesian, in WIB', () => {
    expect(formatWibDay('2026-12-11T03:00:00Z')).toBe('Jumat, 11 Desember');
    expect(formatWibDay('2026-12-11T17:30:00Z')).toBe('Sabtu, 12 Desember');
  });
});
