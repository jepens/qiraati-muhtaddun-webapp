import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { learnProfileKey } from './useLearnProfile';
import { jakartaDate, recordActivity, type StreakState } from '../lib/streak';
import {
  fetchCompletedLessonIds,
  fetchLessons,
  recordCompletion,
  saveStreak,
  setLevel,
} from '../services/lessonService';
import type { LearnProfile, Level } from '../types';

const lessonsKey = (level: Level | null | undefined) => ['learn-lessons', level] as const;
const completionsKey = (userId: string | undefined) => ['learn-completions', userId] as const;

export function useLessons(level: Level | null | undefined) {
  return useQuery({
    queryKey: lessonsKey(level),
    queryFn: () => fetchLessons(level!),
    enabled: !!level,
  });
}

export function useCompletedLessonIds(userId: string | undefined) {
  return useQuery({
    queryKey: completionsKey(userId),
    queryFn: async () => new Set(await fetchCompletedLessonIds(userId!)),
    enabled: !!userId,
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
      queryClient.setQueryData<Set<string>>(completionsKey(profile.user_id), (ids) => new Set(ids ?? []).add(lessonId));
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
