export type Level = 'A' | 'B' | 'C' | 'D';

/** Answers of the placement test; see lib/placement.ts for the questions. */
export interface PlacementAnswers {
  letters: 'none' | 'some' | 'all';
  harakat: 'cannot' | 'slow' | 'fluent';
  quran: 'never' | 'halting' | 'fluent';
}

/** A row of public.learn_profiles (supabase/migrations/20261211090000_learn_profiles.sql). */
export interface LearnProfile {
  user_id: string;
  level: Level | null;
  placement_answers: PlacementAnswers | null;
  mosque_slug: string | null;
  streak_current: number;
  streak_best: number;
  last_activity_date: string | null;
}
