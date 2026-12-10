import { useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';
import type { Activity } from '@/types/database.types';

// Semua query kegiatan berawalan ['activities'], jadi satu invalidasi setelah admin
// mengubah data menyegarkan daftar lengkap dan kartu beranda sekaligus.
const ACTIVITIES_KEY = ['activities'] as const;

export type UpcomingActivity = Pick<Activity, 'id' | 'title' | 'date' | 'time' | 'location'>;

const fetchActivities = async (): Promise<Activity[]> => {
    const { data, error } = await supabase
        .from('activities')
        .select('*')
        .order('date', { ascending: true });
    if (error) throw error;
    return data ?? [];
};

const fetchUpcomingActivities = async (fromDate: string, limit: number): Promise<UpcomingActivity[]> => {
    const { data, error } = await supabase
        .from('activities')
        .select('id, title, date, time, location')
        .eq('is_active', true)
        .gte('date', fromDate)
        .order('date', { ascending: true })
        .order('time', { ascending: true })
        .limit(limit);
    if (error) throw error;
    return data ?? [];
};

/**
 * Daftar lengkap kegiatan beserta operasi admin.
 *
 * Data diambil saat ada komponen yang memanggil hook ini (halaman Kegiatan, panel admin)
 * dan dibagi lewat cache react-query. Dulu sebuah provider di App mengambilnya di setiap
 * halaman dan membuka koneksi realtime untuk setiap pengunjung.
 */
export const useActivities = () => {
    const queryClient = useQueryClient();

    const { data: activities = [], isLoading, isError } = useQuery({
        queryKey: ACTIVITIES_KEY,
        queryFn: fetchActivities,
    });

    const invalidate = () => queryClient.invalidateQueries({ queryKey: ACTIVITIES_KEY });

    const addActivity = async (activityData: Omit<Activity, 'id' | 'created_at' | 'updated_at'>) => {
        const { error } = await supabase.from('activities').insert([activityData]);
        if (error) {
            console.error('Error adding activity:', error);
            throw error;
        }
        await invalidate();
    };

    const updateActivity = async (id: string, updates: Partial<Activity>) => {
        const { error } = await supabase.from('activities').update(updates).eq('id', id);
        if (error) {
            console.error('Error updating activity:', error);
            throw error;
        }
        await invalidate();
    };

    const deleteActivity = async (id: string) => {
        const { error } = await supabase.from('activities').delete().eq('id', id);
        if (error) {
            console.error('Error deleting activity:', error);
            throw error;
        }
        await invalidate();
    };

    return {
        activities,
        addActivity,
        updateActivity,
        deleteActivity,
        isLoading,
        error: isError ? 'Failed to fetch activities' : null,
    };
};

/**
 * Kegiatan aktif terdekat mulai `fromDate` (YYYY-MM-DD), untuk kartu beranda.
 * Penyaringan, pengurutan, dan batas jumlah dikerjakan database, jadi beranda tidak
 * ikut mengunduh seluruh riwayat kegiatan.
 */
export const useUpcomingActivities = (fromDate: string, limit: number) => {
    const { data: activities = [], isLoading, isError } = useQuery({
        queryKey: [...ACTIVITIES_KEY, 'upcoming', fromDate, limit],
        queryFn: () => fetchUpcomingActivities(fromDate, limit),
    });

    return { activities, isLoading, isError };
};
