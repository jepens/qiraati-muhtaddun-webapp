import { parseLessonContent } from './lessonContent';
import { jakartaDate } from './streak';
import type { Completion, Lesson, Level } from '../types';

/** The 28 hijaiyah letters plus hamzah, in the order level A teaches them. */
export const HIJAIYAH = [
  'ا', 'ب', 'ت', 'ث', 'ج', 'ح', 'خ', 'د', 'ذ', 'ر', 'ز', 'س', 'ش', 'ص', 'ض',
  'ط', 'ظ', 'ع', 'غ', 'ف', 'ق', 'ك', 'ل', 'م', 'ن', 'و', 'ه', 'ء', 'ي',
] as const;

export const LEVELS: Level[] = ['A', 'B', 'C', 'D'];

/**
 * Letters the learner knows: those introduced in the level A letter lessons they finished. A
 * learner who is past level A (placed higher by the test, or moved up) knows all of them.
 */
export function knownLetters(level: Level, lessons: readonly Lesson[], completedIds: ReadonlySet<string>): Set<string> {
  if (level !== 'A') return new Set(HIJAIYAH);
  const known = new Set<string>();
  for (const lesson of lessons) {
    if (lesson.level !== 'A' || lesson.kind !== 'letter' || !completedIds.has(lesson.id)) continue;
    const content = parseLessonContent(lesson.kind, lesson.content);
    if (content?.kind === 'letter') content.letters.forEach((letter) => known.add(letter.char));
  }
  return known;
}

export function levelProgress(
  lessons: readonly Lesson[],
  completedIds: ReadonlySet<string>
): Record<Level, { done: number; total: number }> {
  const progress = Object.fromEntries(LEVELS.map((level) => [level, { done: 0, total: 0 }])) as Record<
    Level,
    { done: number; total: number }
  >;
  for (const lesson of lessons) {
    progress[lesson.level].total += 1;
    if (completedIds.has(lesson.id)) progress[lesson.level].done += 1;
  }
  return progress;
}

/** Days (in WIB) on which the learner finished a lesson for the first time. */
export function studyDays(completions: readonly Completion[]): number {
  return new Set(completions.map((completion) => jakartaDate(new Date(completion.completed_at)))).size;
}

/** The latest finished lessons, newest first; completions of lessons no longer visible are skipped. */
export function recentCompletions(completions: readonly Completion[], lessons: readonly Lesson[], limit = 5) {
  const byId = new Map(lessons.map((lesson) => [lesson.id, lesson]));
  return [...completions]
    .sort((a, b) => b.completed_at.localeCompare(a.completed_at))
    .flatMap((completion) => {
      const lesson = byId.get(completion.lesson_id);
      return lesson ? [{ lesson, completedAt: completion.completed_at }] : [];
    })
    .slice(0, limit);
}

const WIB_DATE = new Intl.DateTimeFormat('id-ID', {
  timeZone: 'Asia/Jakarta',
  weekday: 'long',
  day: 'numeric',
  month: 'long',
});

/** e.g. "Jumat, 11 Desember" in WIB. */
export const formatWibDay = (iso: string): string => WIB_DATE.format(new Date(iso));
