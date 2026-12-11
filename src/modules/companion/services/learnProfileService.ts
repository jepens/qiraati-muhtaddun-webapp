import type { AuthError, User } from '@supabase/supabase-js';
import { supabase } from '@/lib/supabase';
import type { LearnProfile, Level, PlacementAnswers } from '../types';

export type GuestSignInFailure = 'disabled' | 'rate-limited' | 'failed';

export class GuestSignInError extends Error {
  constructor(
    readonly reason: GuestSignInFailure,
    readonly authError: AuthError | null
  ) {
    super(`Guest sign-in failed: ${reason}`);
    this.name = 'GuestSignInError';
  }
}

function guestFailure(error: AuthError | null): GuestSignInFailure {
  if (error?.code === 'anonymous_provider_disabled') return 'disabled';
  if (error?.code === 'over_request_rate_limit' || error?.status === 429) return 'rate-limited';
  return 'failed';
}

/**
 * The signed-in user, or a new anonymous (guest) user when nobody is signed in. A learner who
 * already has an account keeps using it.
 */
export async function ensureLearner(): Promise<User> {
  const { data: current } = await supabase.auth.getSession();
  if (current.session?.user) return current.session.user;

  const { data, error } = await supabase.auth.signInAnonymously();
  if (error || !data.user) throw new GuestSignInError(guestFailure(error), error);
  return data.user;
}

const PROFILE_COLUMNS =
  'user_id, level, placement_answers, mosque_slug, streak_current, streak_best, last_activity_date';

export async function fetchLearnProfile(userId: string): Promise<LearnProfile | null> {
  const { data, error } = await supabase
    .from('learn_profiles')
    .select(PROFILE_COLUMNS)
    .eq('user_id', userId)
    .maybeSingle();
  if (error) throw error;
  return data as LearnProfile | null;
}

/**
 * Creates the profile on the first start. An existing profile is left as it is, so the mosque
 * the learner first came from stays their attribution (the column cannot be updated anyway).
 */
export async function createLearnProfile(userId: string, mosqueSlug: string | null): Promise<void> {
  const { error } = await supabase
    .from('learn_profiles')
    .upsert({ user_id: userId, mosque_slug: mosqueSlug }, { onConflict: 'user_id', ignoreDuplicates: true });
  if (error) throw error;
}

export async function saveLevel(userId: string, level: Level, answers: PlacementAnswers): Promise<void> {
  const { error } = await supabase
    .from('learn_profiles')
    .update({ level, placement_answers: answers })
    .eq('user_id', userId);
  if (error) throw error;
}
