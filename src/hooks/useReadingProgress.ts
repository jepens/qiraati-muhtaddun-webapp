import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/hooks/use-auth';
import {
    computeStreak,
    khatamStats,
    localDateStr,
    type KhatamStats,
    type StreakResult,
} from '@/utils/quranMeta';

export interface ReadingDay {
    read_date: string; // YYYY-MM-DD
    ayat_count: number;
}

export interface KhatamTarget {
    id: string;
    user_id: string;
    start_date: string;
    target_date: string;
    start_position: number;
    position: number;
    completed_at: string | null;
}

export const readingKeys = {
    daily: (userId?: string) => ['reading-daily', userId] as const,
    khatam: (userId?: string) => ['khatam-target', userId] as const,
};

const HISTORY_DAYS = 180;

/** Riwayat baca harian + streak (login-only; kosong untuk guest). */
export function useReadingStats() {
    const { user } = useAuth();

    const query = useQuery({
        queryKey: readingKeys.daily(user?.id),
        enabled: !!user,
        queryFn: async (): Promise<ReadingDay[]> => {
            const since = new Date();
            since.setDate(since.getDate() - HISTORY_DAYS);
            const { data, error } = await supabase
                .from('reading_daily')
                .select('read_date, ayat_count')
                .gte('read_date', localDateStr(since))
                .order('read_date', { ascending: true });
            if (error) throw error;
            return data ?? [];
        },
    });

    const days = query.data ?? [];
    const today = localDateStr();
    const streak: StreakResult = computeStreak(
        days.filter((d) => d.ayat_count > 0).map((d) => d.read_date),
        today,
    );
    const todayCount = days.find((d) => d.read_date === today)?.ayat_count ?? 0;
    const totalAyat = days.reduce((sum, d) => sum + d.ayat_count, 0);

    return { days, streak, todayCount, totalAyat, loading: query.isLoading };
}

/** Target khatam aktif + statistik turunannya. */
export function useKhatam() {
    const { user } = useAuth();
    const queryClient = useQueryClient();

    const query = useQuery({
        queryKey: readingKeys.khatam(user?.id),
        enabled: !!user,
        queryFn: async (): Promise<KhatamTarget | null> => {
            // Ambil target terbaru apa pun statusnya — target selesai dipakai
            // untuk menampilkan perayaan khatam sebelum user membuat target baru.
            const { data, error } = await supabase
                .from('khatam_target')
                .select('*')
                .order('created_at', { ascending: false })
                .limit(1)
                .maybeSingle();
            if (error) throw error;
            return data;
        },
    });

    const target = query.data ?? null;
    const isCompleted = !!target?.completed_at;
    const stats: KhatamStats | null = target
        ? khatamStats(
            {
                startDate: target.start_date,
                targetDate: target.target_date,
                startPosition: target.start_position,
                position: target.position,
                completedAt: target.completed_at,
            },
            localDateStr(),
        )
        : null;

    const invalidate = () =>
        queryClient.invalidateQueries({ queryKey: readingKeys.khatam(user?.id) });

    const createTarget = useMutation({
        mutationFn: async (input: { targetDate: string; startPosition: number }) => {
            if (!user) throw new Error('Login diperlukan');
            const { error } = await supabase.from('khatam_target').insert({
                user_id: user.id,
                start_date: localDateStr(),
                target_date: input.targetDate,
                start_position: input.startPosition,
                position: input.startPosition,
            });
            if (error) throw error;
        },
        onSuccess: invalidate,
    });

    const updateTarget = useMutation({
        mutationFn: async (input: { id: string; targetDate?: string; position?: number }) => {
            const patch: Record<string, unknown> = { updated_at: new Date().toISOString() };
            if (input.targetDate) patch.target_date = input.targetDate;
            if (typeof input.position === 'number') patch.position = input.position;
            const { error } = await supabase
                .from('khatam_target')
                .update(patch)
                .eq('id', input.id);
            if (error) throw error;
        },
        onSuccess: invalidate,
    });

    const deleteTarget = useMutation({
        mutationFn: async (id: string) => {
            const { error } = await supabase.from('khatam_target').delete().eq('id', id);
            if (error) throw error;
        },
        onSuccess: invalidate,
    });

    return {
        target,
        isCompleted,
        stats,
        loading: query.isLoading,
        createTarget,
        updateTarget,
        deleteTarget,
    };
}
