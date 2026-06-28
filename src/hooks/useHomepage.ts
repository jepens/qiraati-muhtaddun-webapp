import { useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';
import type { HomepageContent } from '@/types/database.types';

const CACHE_KEY = 'homepage_content';

const readCache = (): HomepageContent | undefined => {
  try {
    const cached = localStorage.getItem(CACHE_KEY);
    return cached ? (JSON.parse(cached) as HomepageContent) : undefined;
  } catch {
    return undefined;
  }
};

const fetchHomepage = async (): Promise<HomepageContent> => {
  const { data, error } = await supabase
    .from('homepage_content')
    .select('*')
    .single();
  if (error) throw error;
  return data;
};

export const useHomepage = () => {
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: ['homepage'],
    queryFn: fetchHomepage,
    // Hydrate instantly from localStorage for fast LCP, but mark it stale so a
    // background refetch runs immediately to pick up any updates.
    initialData: readCache,
    initialDataUpdatedAt: 0,
    staleTime: 1000 * 60 * 5,
  });

  // Persist the freshest content for the next visit's instant render.
  useEffect(() => {
    if (query.data) {
      try { localStorage.setItem(CACHE_KEY, JSON.stringify(query.data)); } catch { /* ignore quota */ }
    }
  }, [query.data]);

  const mutation = useMutation({
    mutationFn: async (
      updates: Partial<Omit<HomepageContent, 'id' | 'created_at' | 'updated_at'>>
    ): Promise<HomepageContent> => {
      const id = query.data?.id;
      if (!id) throw new Error('Content ID not found');
      const { data, error } = await supabase
        .from('homepage_content')
        .update(updates)
        .eq('id', id)
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: (data) => {
      queryClient.setQueryData(['homepage'], data);
    },
  });

  const updateContent = async (
    updates: Partial<Omit<HomepageContent, 'id' | 'created_at' | 'updated_at'>>
  ) => {
    try {
      const data = await mutation.mutateAsync(updates);
      return { success: true, data };
    } catch (err) {
      console.error('Error updating homepage content:', err);
      return { success: false, error: err instanceof Error ? err.message : 'Gagal mengupdate konten' };
    }
  };

  return {
    content: query.data ?? null,
    loading: query.isLoading,
    error: query.isError && !query.data ? 'Gagal mengambil konten homepage' : null,
    fetchContent: () => queryClient.invalidateQueries({ queryKey: ['homepage'] }),
    updateContent,
  };
};
