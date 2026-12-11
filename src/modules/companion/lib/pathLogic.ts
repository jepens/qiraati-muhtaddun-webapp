import type { Level } from '../types';

export type LessonStatus = 'done' | 'next' | 'locked';

export interface PathItem<T> {
  lesson: T;
  status: LessonStatus;
}

/**
 * Lessons in order, each marked done, next or locked. A lesson opens once every lesson before
 * it is done, so exactly one unfinished lesson is "next". A finished lesson stays done even if
 * an earlier lesson is added later; that new lesson simply becomes next.
 */
export function buildPath<T extends { id: string; order_index: number }>(
  lessons: readonly T[],
  completedIds: ReadonlySet<string>
): PathItem<T>[] {
  let nextGiven = false;
  return [...lessons]
    .sort((a, b) => a.order_index - b.order_index)
    .map((lesson) => {
      if (completedIds.has(lesson.id)) return { lesson, status: 'done' as const };
      if (!nextGiven) {
        nextGiven = true;
        return { lesson, status: 'next' as const };
      }
      return { lesson, status: 'locked' as const };
    });
}

export const nextLesson = <T>(path: readonly PathItem<T>[]): T | null =>
  path.find((item) => item.status === 'next')?.lesson ?? null;

export const isLevelComplete = <T>(path: readonly PathItem<T>[]): boolean =>
  path.length > 0 && path.every((item) => item.status === 'done');

const LEVEL_ORDER: Level[] = ['A', 'B', 'C', 'D'];

export function nextLevel(level: Level): Level | null {
  return LEVEL_ORDER[LEVEL_ORDER.indexOf(level) + 1] ?? null;
}
