import { describe, expect, it } from 'vitest';
import { buildCohorts, formatShortWibDate, isActiveWithin, type CohortProfileRow } from '../lib/cohort';

const TODAY = '2026-12-11';
const row = (patch: Partial<CohortProfileRow> & { user_id: string }): CohortProfileRow => ({
  level: null,
  mosque_slug: null,
  streak_current: 0,
  streak_best: 0,
  last_activity_date: null,
  created_at: '2026-12-01T03:00:00Z',
  ...patch,
});

describe('isActiveWithin', () => {
  it('counts today and the six days before as the last 7 days', () => {
    expect(isActiveWithin('2026-12-11', TODAY)).toBe(true);
    expect(isActiveWithin('2026-12-05', TODAY)).toBe(true);
    expect(isActiveWithin('2026-12-04', TODAY)).toBe(false);
    expect(isActiveWithin(null, TODAY)).toBe(false);
  });
});

describe('buildCohorts', () => {
  const profiles = [
    row({ user_id: 'u1', mosque_slug: 'masjid-a', level: 'A', streak_current: 3, streak_best: 4, last_activity_date: '2026-12-10' }),
    row({ user_id: 'u2', mosque_slug: 'masjid-a', level: 'B', streak_current: 5, streak_best: 5, last_activity_date: '2026-12-01' }),
    row({ user_id: 'u3', mosque_slug: 'masjid-a' }),
    row({ user_id: 'u4', mosque_slug: 'masjid-b', level: 'A', last_activity_date: '2026-12-11', streak_current: 1, streak_best: 1 }),
    row({ user_id: 'u5', level: 'D' }),
    row({ user_id: 'u6', mosque_slug: 'masjid-c', level: 'C' }),
  ];
  const completions = ['u1', 'u1', 'u1', 'u2', 'u4', 'u4'];
  const cohorts = buildCohorts(profiles, completions, TODAY);

  it('orders cohorts by size, ties by slug, learners without a mosque last', () => {
    expect(cohorts.map((c) => c.slug)).toEqual(['masjid-a', 'masjid-b', 'masjid-c', null]);
  });

  it('counts members, placement, recent activity, lessons and levels per mosque', () => {
    const a = cohorts[0];
    expect(a.members).toHaveLength(3);
    expect(a.placed).toBe(2);
    expect(a.activeRecently).toBe(1);
    expect(a.lessonsDone).toBe(4);
    expect(a.levels).toEqual({ A: 1, B: 1, C: 0, D: 0 });
  });

  it('shows a broken streak as 0 but keeps the best', () => {
    const u2 = cohorts[0].members.find((m) => m.userId === 'u2')!;
    expect(u2.streakNow).toBe(0);
    expect(u2.streakBest).toBe(5);
    const u1 = cohorts[0].members.find((m) => m.userId === 'u1')!;
    expect(u1.streakNow).toBe(3);
    expect(u1.lessonsDone).toBe(3);
  });

  it('lists the most recently active learners first, never-active ones last', () => {
    expect(cohorts[0].members.map((m) => m.userId)).toEqual(['u1', 'u2', 'u3']);
  });

  it('returns no cohorts for no learners', () => {
    expect(buildCohorts([], [], TODAY)).toEqual([]);
  });
});

describe('formatShortWibDate', () => {
  it('formats timestamps in WIB and plain WIB dates as they are', () => {
    expect(formatShortWibDate('2026-12-11T17:30:00Z')).toBe('12 Des 2026');
    expect(formatShortWibDate('2026-12-11')).toBe('11 Des 2026');
  });
});
