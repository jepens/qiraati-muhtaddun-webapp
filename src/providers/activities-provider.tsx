import React, { useEffect } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';
import type { Activity } from '@/types/database.types';
import { ActivitiesContext } from '@/contexts/activities-context';

const ACTIVITIES_KEY = ['activities'] as const;

const fetchActivities = async (): Promise<Activity[]> => {
    const { data, error } = await supabase
        .from('activities')
        .select('*')
        .order('date', { ascending: true });
    if (error) throw error;
    return data || [];
};

export const ActivitiesProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
    const queryClient = useQueryClient();

    const { data: activities = [], isLoading, isError } = useQuery({
        queryKey: ACTIVITIES_KEY,
        queryFn: fetchActivities,
    });

    // Realtime: invalidate the cache (react-query refetches once) instead of the old
    // manual full-table refetch + setState on every change.
    useEffect(() => {
        const channel = supabase
            .channel('activities_changes')
            .on('postgres_changes',
                { event: '*', schema: 'public', table: 'activities' },
                () => { queryClient.invalidateQueries({ queryKey: ACTIVITIES_KEY }); }
            )
            .subscribe();

        return () => { channel.unsubscribe(); };
    }, [queryClient]);

    const addActivity = async (activityData: Omit<Activity, 'id' | 'created_at' | 'updated_at'>) => {
        const { error } = await supabase.from('activities').insert([activityData]);
        if (error) {
            console.error('Error adding activity:', error);
            throw error;
        }
        await queryClient.invalidateQueries({ queryKey: ACTIVITIES_KEY });
    };

    const updateActivity = async (id: string, updates: Partial<Activity>) => {
        const { error } = await supabase.from('activities').update(updates).eq('id', id);
        if (error) {
            console.error('Error updating activity:', error);
            throw error;
        }
        await queryClient.invalidateQueries({ queryKey: ACTIVITIES_KEY });
    };

    const deleteActivity = async (id: string) => {
        const { error } = await supabase.from('activities').delete().eq('id', id);
        if (error) {
            console.error('Error deleting activity:', error);
            throw error;
        }
        await queryClient.invalidateQueries({ queryKey: ACTIVITIES_KEY });
    };

    const getActivity = (id: string) => activities.find(activity => activity.id === id);

    const getActiveActivities = () => activities.filter(activity => activity.is_active);

    const getActivitiesByCategory = (category: string) =>
        activities.filter(activity => activity.category === category && activity.is_active);

    return (
        <ActivitiesContext.Provider
            value={{
                activities,
                addActivity,
                updateActivity,
                deleteActivity,
                getActivity,
                getActiveActivities,
                getActivitiesByCategory,
                isLoading,
                error: isError ? 'Failed to fetch activities' : null,
            }}
        >
            {children}
        </ActivitiesContext.Provider>
    );
};
