import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { learnProfileKey } from './useLearnProfile';
import { jakartaDate, recordActivity, type StreakState } from '../lib/streak';
import {
  fetchAllLessons,
  fetchCompletions,
  fetchLessons,
  recordCompletion,
  saveStreak,
  setLevel,
} from '../services/lessonService';
import type { Completion, LearnProfile, Level } from '../types';

const lessonsKey = (level: Level | 'all' | null | undefined) => ['learn-lessons', level] as const;
const completionsKey = (userId: string | undefined) => ['learn-completions', userId] as const;

export function useLessons(level: Level | null | undefined) {
  return useQuery({
    queryKey: lessonsKey(level),
    queryFn: () => fetchLessons(level!),
    enabled: !!level,
  });
}

export function useAllLessons() {
  return useQuery({ queryKey: lessonsKey('all'), queryFn: fetchAllLessons });
}

/** The learner's completions with their dates (progress page). */
export function useCompletions(userId: string | undefined) {
  return useQuery({
    queryKey: completionsKey(userId),
    queryFn: () => fetchCompletions(userId!),
    enabled: !!userId,
  });
}

// Stable reference, so react-query only rebuilds the set when the rows change.
const toIdSet = (rows: Completion[]) => new Set(rows.map((row) => row.lesson_id));

/** The same completions as a set of lesson ids (path and lesson pages). */
export function useCompletedLessonIds(userId: string | undefined) {
  return useQuery({
    queryKey: completionsKey(userId),
    queryFn: () => fetchCompletions(userId!),
    enabled: !!userId,
    select: toIdSet,
  });
}

/** Marks a lesson done and counts today for the streak. Returns the streak after it. */
export function useCompleteLesson() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ profile, lessonId }: { profile: LearnProfile; lessonId: string }): Promise<StreakState> => {
      await recordCompletion(profile.user_id, lessonId);
      const before: StreakState = {
        current: profile.streak_current,
        best: profile.streak_best,
        lastDate: profile.last_activity_date,
      };
      const after = recordActivity(before, jakartaDate());
      if (after !== before) await saveStreak(profile.user_id, after);
      return after;
    },
    onSuccess: (streak, { profile, lessonId }) => {
      queryClient.setQueryData<Completion[]>(completionsKey(profile.user_id), (rows = []) =>
        rows.some((row) => row.lesson_id === lessonId)
          ? rows
          : [...rows, { lesson_id: lessonId, completed_at: new Date().toISOString() }]
      );
      queryClient.setQueryData<LearnProfile | null>(learnProfileKey(profile.user_id), (current) =>
        current
          ? { ...current, streak_current: streak.current, streak_best: streak.best, last_activity_date: streak.lastDate }
          : current
      );
    },
  });
}

export function useAdvanceLevel() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ userId, level }: { userId: string; level: Level }) => {
      await setLevel(userId, level);
      return level;
    },
    onSuccess: (level, { userId }) =>
      queryClient.setQueryData<LearnProfile | null>(learnProfileKey(userId), (current) => (current ? { ...current, level } : current)),
  });
}
