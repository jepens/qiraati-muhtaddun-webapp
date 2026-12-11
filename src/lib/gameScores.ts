import type { User } from '@supabase/supabase-js';

/**
 * Only permanent accounts add scores to the public leaderboard. Guests (anonymous users from
 * /belajar) may play, but their scores are not sent: the database refuses them anyway
 * (supabase/migrations/20261211130000_game_scores_permanent_users.sql).
 */
export function canPostScore(user: Pick<User, 'is_anonymous'> | null | undefined): boolean {
  return !!user && user.is_anonymous !== true;
}
