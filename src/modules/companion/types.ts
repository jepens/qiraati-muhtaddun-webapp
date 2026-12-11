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

export type LessonKind = 'letter' | 'drill' | 'reading';

/** A row of public.learn_completions: the first time a lesson was finished. */
export interface Completion {
  lesson_id: string;
  completed_at: string;
}

/** A row of public.learn_lessons; `content` is checked with parseLessonContent() before use. */
export interface Lesson {
  id: string;
  level: Level;
  order_index: number;
  title: string;
  kind: LessonKind;
  content: unknown;
  status: 'draft' | 'published';
}
