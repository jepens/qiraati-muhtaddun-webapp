import { supabase } from '@/lib/supabase';
import type { CohortProfileRow } from '../lib/cohort';

// Admin-only reads: learn_profiles and learn_completions return every row to admins
// (20261211120000_learn_admin_read.sql) and only the caller's own rows to anyone else.

export async function fetchCohortProfiles(): Promise<CohortProfileRow[]> {
  const { data, error } = await supabase
    .from('learn_profiles')
    .select('user_id, level, mosque_slug, streak_current, streak_best, last_activity_date, created_at')
    .order('created_at', { ascending: false });
  if (error) throw error;
  return (data ?? []) as CohortProfileRow[];
}

/** One entry per finished lesson, so counting an id gives that learner's lessons. */
export async function fetchCompletionUserIds(): Promise<string[]> {
  const { data, error } = await supabase.from('learn_completions').select('user_id');
  if (error) throw error;
  return (data ?? []).map((row: { user_id: string }) => row.user_id);
}
