import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/hooks/use-auth';
import { decideLevel } from '../lib/placement';
import {
  createLearnProfile,
  ensureLearner,
  fetchLearnProfile,
  saveLevel,
} from '../services/learnProfileService';
import type { LearnProfile, Level, PlacementAnswers } from '../types';

export const learnProfileKey = (userId: string | undefined) => ['learn-profile', userId] as const;

/** The signed-in user's learning profile; `profile` is null for visitors and before the first start. */
export function useLearnProfile() {
  const { user, isLoading: authLoading } = useAuth();
  const query = useQuery({
    queryKey: learnProfileKey(user?.id),
    queryFn: () => fetchLearnProfile(user!.id),
    enabled: !!user,
  });

  return {
    user,
    profile: query.data ?? null,
    isLoading: authLoading || (!!user && query.isPending),
    error: query.error,
    refetch: query.refetch,
  };
}

/** "Mulai": signs a visitor in as a guest if needed and creates their profile. */
export function useStartLearning() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (mosqueSlug: string | null): Promise<LearnProfile> => {
      const user = await ensureLearner();
      await createLearnProfile(user.id, mosqueSlug);
      const profile = await fetchLearnProfile(user.id);
      if (!profile) throw new Error('Learn profile missing after it was created');
      return profile;
    },
    onSuccess: (profile) => queryClient.setQueryData(learnProfileKey(profile.user_id), profile),
  });
}

export function useSavePlacement() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ userId, answers }: { userId: string; answers: PlacementAnswers }): Promise<Level> => {
      const level = decideLevel(answers);
      await saveLevel(userId, level, answers);
      return level;
    },
    onSuccess: (level, { userId, answers }) =>
      queryClient.setQueryData<LearnProfile | null>(learnProfileKey(userId), (profile) =>
        profile ? { ...profile, level, placement_answers: answers } : profile
      ),
  });
}
