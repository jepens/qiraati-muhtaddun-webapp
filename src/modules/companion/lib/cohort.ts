import { visibleStreak } from './streak';
import type { Level } from '../types';

// Per-mosque cohort view for admins (MVP plan T24): who joined through which mosque link,
// where they are, and whether they still come back.

/** learn_profiles as an admin reads it. */
export interface CohortProfileRow {
  user_id: string;
  level: Level | null;
  mosque_slug: string | null;
  streak_current: number;
  streak_best: number;
  last_activity_date: string | null;
  created_at: string;
}

export interface CohortMember {
  userId: string;
  mosqueSlug: string | null;
  level: Level | null;
  streakNow: number;
  streakBest: number;
  lastActive: string | null;
  joinedAt: string;
  lessonsDone: number;
}

export interface MosqueCohort {
  slug: string | null;
  members: CohortMember[];
  placed: number;
  activeRecently: number;
  lessonsDone: number;
  levels: Record<Level, number>;
}

export const ACTIVE_DAYS = 7;

function daysBefore(date: string, days: number): string {
  const day = new Date(`${date}T00:00:00Z`);
  day.setUTCDate(day.getUTCDate() - days);
  return day.toISOString().slice(0, 10);
}

/** Finished a lesson on one of the last `days` WIB days, today included. */
export function isActiveWithin(lastActive: string | null, today: string, days = ACTIVE_DAYS): boolean {
  return lastActive !== null && lastActive >= daysBefore(today, days - 1);
}

const byRecentActivity = (a: CohortMember, b: CohortMember) =>
  (b.lastActive ?? '').localeCompare(a.lastActive ?? '') || b.joinedAt.localeCompare(a.joinedAt);

/**
 * Learners grouped by the mosque link they arrived through, largest cohort first and learners
 * without a mosque last; inside a cohort the most recently active first.
 */
export function buildCohorts(
  profiles: readonly CohortProfileRow[],
  completionUserIds: readonly string[],
  today: string
): MosqueCohort[] {
  const lessonsByUser = new Map<string, number>();
  for (const userId of completionUserIds) lessonsByUser.set(userId, (lessonsByUser.get(userId) ?? 0) + 1);

  const groups = new Map<string | null, MosqueCohort>();
  for (const profile of profiles) {
    const member: CohortMember = {
      userId: profile.user_id,
      mosqueSlug: profile.mosque_slug,
      level: profile.level,
      streakNow: visibleStreak(
        { current: profile.streak_current, best: profile.streak_best, lastDate: profile.last_activity_date },
        today
      ),
      streakBest: profile.streak_best,
      lastActive: profile.last_activity_date,
      joinedAt: profile.created_at,
      lessonsDone: lessonsByUser.get(profile.user_id) ?? 0,
    };
    let group = groups.get(member.mosqueSlug);
    if (!group) {
      group = { slug: member.mosqueSlug, members: [], placed: 0, activeRecently: 0, lessonsDone: 0, levels: { A: 0, B: 0, C: 0, D: 0 } };
      groups.set(member.mosqueSlug, group);
    }
    group.members.push(member);
    group.lessonsDone += member.lessonsDone;
    if (member.level) {
      group.placed += 1;
      group.levels[member.level] += 1;
    }
    if (isActiveWithin(member.lastActive, today)) group.activeRecently += 1;
  }

  const cohorts = [...groups.values()];
  cohorts.forEach((cohort) => cohort.members.sort(byRecentActivity));
  return cohorts.sort((a, b) => {
    if ((a.slug === null) !== (b.slug === null)) return a.slug === null ? 1 : -1;
    return b.members.length - a.members.length || (a.slug ?? '').localeCompare(b.slug ?? '');
  });
}

const SHORT_DATE = new Intl.DateTimeFormat('id-ID', { timeZone: 'Asia/Jakarta', day: 'numeric', month: 'short', year: 'numeric' });

/** "11 Des 2026" in WIB, from a timestamp or a YYYY-MM-DD WIB date. */
export function formatShortWibDate(value: string): string {
  const date = /^\d{4}-\d{2}-\d{2}$/.test(value) ? new Date(`${value}T12:00:00+07:00`) : new Date(value);
  return SHORT_DATE.format(date);
}
