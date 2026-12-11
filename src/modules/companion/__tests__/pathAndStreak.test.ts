import { describe, expect, it } from 'vitest';
import { buildPath, isLevelComplete, nextLesson, nextLevel } from '../lib/pathLogic';
import { jakartaDate, recordActivity, visibleStreak, type StreakState } from '../lib/streak';

const lessons = [
  { id: 'c', order_index: 3 },
  { id: 'a', order_index: 1 },
  { id: 'b', order_index: 2 },
];
const statuses = (done: string[]) => buildPath(lessons, new Set(done)).map((item) => `${item.lesson.id}:${item.status}`);

describe('buildPath', () => {
  it('opens only the first lesson for a new learner, in lesson order', () => {
    expect(statuses([])).toEqual(['a:next', 'b:locked', 'c:locked']);
  });

  it('opens the lesson after the last finished one', () => {
    expect(statuses(['a'])).toEqual(['a:done', 'b:next', 'c:locked']);
    expect(statuses(['a', 'b'])).toEqual(['a:done', 'b:done', 'c:next']);
  });

  it('keeps later finished lessons done when an earlier one is unfinished', () => {
    expect(statuses(['a', 'c'])).toEqual(['a:done', 'b:next', 'c:done']);
  });

  it('ignores completions of lessons that are not on this path', () => {
    expect(statuses(['other-level-lesson'])).toEqual(['a:next', 'b:locked', 'c:locked']);
  });

  it('reports the next lesson and whether the level is complete', () => {
    expect(nextLesson(buildPath(lessons, new Set(['a'])))?.id).toBe('b');
    expect(nextLesson(buildPath(lessons, new Set(['a', 'b', 'c'])))).toBeNull();
    expect(isLevelComplete(buildPath(lessons, new Set(['a', 'b', 'c'])))).toBe(true);
    expect(isLevelComplete(buildPath(lessons, new Set(['a', 'b'])))).toBe(false);
    expect(isLevelComplete(buildPath([], new Set()))).toBe(false);
  });
});

describe('nextLevel', () => {
  it('goes A → B → C → D and stops after D', () => {
    expect(nextLevel('A')).toBe('B');
    expect(nextLevel('B')).toBe('C');
    expect(nextLevel('C')).toBe('D');
    expect(nextLevel('D')).toBeNull();
  });
});

describe('jakartaDate', () => {
  it('turns over at midnight WIB, not UTC', () => {
    expect(jakartaDate(new Date('2026-12-11T16:59:59Z'))).toBe('2026-12-11'); // 23:59:59 WIB
    expect(jakartaDate(new Date('2026-12-11T17:00:00Z'))).toBe('2026-12-12'); // 00:00 WIB
    expect(jakartaDate(new Date('2026-12-31T17:30:00Z'))).toBe('2027-01-01');
  });
});

describe('recordActivity', () => {
  const fresh: StreakState = { current: 0, best: 0, lastDate: null };

  it('starts at 1 on the first activity', () => {
    expect(recordActivity(fresh, '2026-12-11')).toEqual({ current: 1, best: 1, lastDate: '2026-12-11' });
  });

  it('does not count a second activity on the same day', () => {
    const state = { current: 3, best: 5, lastDate: '2026-12-11' };
    expect(recordActivity(state, '2026-12-11')).toBe(state);
  });

  it('grows across midnight WIB to the next day', () => {
    const lateNight = jakartaDate(new Date('2026-12-11T16:30:00Z')); // 23:30 WIB, 11 Dec
    const afterMidnight = jakartaDate(new Date('2026-12-11T17:30:00Z')); // 00:30 WIB, 12 Dec
    const first = recordActivity(fresh, lateNight);
    expect(recordActivity(first, afterMidnight)).toEqual({ current: 2, best: 2, lastDate: '2026-12-12' });
  });

  it('continues after a one-day gap of exactly yesterday, and across month and year ends', () => {
    expect(recordActivity({ current: 4, best: 4, lastDate: '2026-11-30' }, '2026-12-01').current).toBe(5);
    expect(recordActivity({ current: 4, best: 9, lastDate: '2026-12-31' }, '2027-01-01')).toEqual({ current: 5, best: 9, lastDate: '2027-01-01' });
  });

  it('restarts at 1 after a missed day and keeps the best', () => {
    expect(recordActivity({ current: 6, best: 6, lastDate: '2026-12-09' }, '2026-12-11')).toEqual({ current: 1, best: 6, lastDate: '2026-12-11' });
  });

  it('leaves the streak alone when the last activity is later than today (wrong clock)', () => {
    const state = { current: 2, best: 2, lastDate: '2026-12-12' };
    expect(recordActivity(state, '2026-12-11')).toBe(state);
  });
});

describe('visibleStreak', () => {
  it('shows the streak while it can still be continued, 0 once a day was missed', () => {
    const state = { current: 4, best: 7, lastDate: '2026-12-10' };
    expect(visibleStreak(state, '2026-12-10')).toBe(4);
    expect(visibleStreak(state, '2026-12-11')).toBe(4);
    expect(visibleStreak(state, '2026-12-12')).toBe(0);
    expect(visibleStreak({ current: 0, best: 0, lastDate: null }, '2026-12-12')).toBe(0);
  });
});
