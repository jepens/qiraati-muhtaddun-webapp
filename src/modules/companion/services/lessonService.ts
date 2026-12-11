import { supabase } from '@/lib/supabase';
import type { StreakState } from '../lib/streak';
import type { Lesson, Level } from '../types';

/** Lessons of a level in order. RLS returns published lessons, plus drafts for admins. */
export async function fetchLessons(level: Level): Promise<Lesson[]> {
  const { data, error } = await supabase
    .from('learn_lessons')
    .select('id, level, order_index, title, kind, content, status')
    .eq('level', level)
    .order('order_index');
  if (error) throw error;
  return (data ?? []) as Lesson[];
}

export async function fetchCompletedLessonIds(userId: string): Promise<string[]> {
  const { data, error } = await supabase.from('learn_completions').select('lesson_id').eq('user_id', userId);
  if (error) throw error;
  return (data ?? []).map((row: { lesson_id: string }) => row.lesson_id);
}

/** Records the first completion; repeating a lesson leaves the original row as it is. */
export async function recordCompletion(userId: string, lessonId: string): Promise<void> {
  const { error } = await supabase
    .from('learn_completions')
    .upsert({ user_id: userId, lesson_id: lessonId }, { onConflict: 'user_id,lesson_id', ignoreDuplicates: true });
  if (error) throw error;
}

export async function saveStreak(userId: string, streak: StreakState): Promise<void> {
  const { error } = await supabase
    .from('learn_profiles')
    .update({ streak_current: streak.current, streak_best: streak.best, last_activity_date: streak.lastDate })
    .eq('user_id', userId);
  if (error) throw error;
}

export async function setLevel(userId: string, level: Level): Promise<void> {
  const { error } = await supabase.from('learn_profiles').update({ level }).eq('user_id', userId);
  if (error) throw error;
}
