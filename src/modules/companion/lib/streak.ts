// Daily streak: consecutive days with at least one finished lesson. Days follow Asia/Jakarta
// (WIB, UTC+7, no daylight saving), so a lesson at 23:30 WIB and one at 00:30 WIB are two
// different days wherever the server or the phone's clock thinks it is.

export interface StreakState {
  current: number;
  best: number;
  /** YYYY-MM-DD in WIB, or null before the first activity. */
  lastDate: string | null;
}

const WIB_OFFSET_MS = 7 * 60 * 60 * 1000;

/** Today's date in WIB as YYYY-MM-DD. */
export function jakartaDate(now: Date = new Date()): string {
  return new Date(now.getTime() + WIB_OFFSET_MS).toISOString().slice(0, 10);
}

function dayBefore(date: string): string {
  const day = new Date(`${date}T00:00:00Z`);
  day.setUTCDate(day.getUTCDate() - 1);
  return day.toISOString().slice(0, 10);
}

/** The streak after an activity on `today`. Returns the same object when nothing changes. */
export function recordActivity(state: StreakState, today: string): StreakState {
  // Already counted today; or the last activity is "in the future" because the phone's clock
  // was wrong, and a learner should not lose a streak over that.
  if (state.lastDate !== null && state.lastDate >= today) return state;
  const current = state.lastDate === dayBefore(today) ? state.current + 1 : 1;
  return { current, best: Math.max(state.best, current), lastDate: today };
}

/** The streak to show on `today`: still alive if the last activity was today or yesterday. */
export function visibleStreak(state: StreakState, today: string): number {
  if (state.lastDate === null) return 0;
  return state.lastDate >= dayBefore(today) ? state.current : 0;
}
