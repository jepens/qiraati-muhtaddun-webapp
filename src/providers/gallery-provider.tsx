import React, { useEffect } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';
import type { Album, Photo } from '@/types/database.types';
import { GalleryContext } from '@/contexts/gallery-context';
import { removeGalleryPhotos } from '@/lib/photoStorage';

const GALLERY_KEY = ['gallery'] as const;

const fetchAlbums = async (): Promise<Album[]> => {
    const { data: albumsData, error: albumsError } = await supabase
        .from('albums')
        .select('*')
        .order('date', { ascending: false });
    if (albumsError) throw albumsError;

    const albumsWithPhotos = await Promise.all(
        (albumsData || []).map(async (album) => {
            const { data: photosData } = await supabase
                .from('photos')
                .select('*')
                .eq('album_id', album.id)
                .order('created_at', { ascending: true });
            return { ...album, photos: photosData || [] };
        })
    );

    return albumsWithPhotos;
};

export const GalleryProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
    const queryClient = useQueryClient();

    const { data: albums = [], isLoading, isError } = useQuery({
        queryKey: GALLERY_KEY,
        queryFn: fetchAlbums,
    });

    const invalidate = () => queryClient.invalidateQueries({ queryKey: GALLERY_KEY });

    // Realtime: any album/photo change invalidates the cache (react-query refetches
    // once) instead of the old manual full refetch + setState on every event.
    useEffect(() => {
        const albumsChannel = supabase
            .channel('albums_changes')
            .on('postgres_changes', { event: '*', schema: 'public', table: 'albums' }, () => { invalidate(); })
            .subscribe();

        const photosChannel = supabase
            .channel('photos_changes')
            .on('postgres_changes', { event: '*', schema: 'public', table: 'photos' }, () => { invalidate(); })
            .subscribe();

        return () => {
            albumsChannel.unsubscribe();
            photosChannel.unsubscribe();
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [queryClient]);

    const addAlbum = async (albumData: Omit<Album, 'id' | 'created_at' | 'updated_at'>) => {
        const { error } = await supabase.from('albums').insert([albumData]);
        if (error) { console.error('Error adding album:', error); throw error; }
        await invalidate();
    };

    const updateAlbum = async (updatedAlbum: Album) => {
        const { id, ...albumData } = updatedAlbum;
        const { error } = await supabase.from('albums').update(albumData).eq('id', id);
        if (error) { console.error('Error updating album:', error); throw error; }
        await invalidate();
    };

    const deleteAlbum = async (id: string) => {
        // Baris foto ikut terhapus oleh "on delete cascade"; berkasnya di Storage tidak,
        // jadi catat URL-nya dulu dan hapus berkasnya setelah baris album terhapus.
        const photoUrls = albums.find(album => album.id === id)?.photos?.map(photo => photo.image_url) ?? [];
        const { error } = await supabase.from('albums').delete().eq('id', id);
        if (error) { console.error('Error deleting album:', error); throw error; }
        await removeGalleryPhotos(photoUrls);
        await invalidate();
    };

    const addPhotosToAlbum = async (
        albumId: string,
        photos: Omit<Photo, 'id' | 'album_id' | 'created_at'>[]
    ) => {
        const photosWithAlbumId = photos.map(photo => ({ ...photo, album_id: albumId }));
        const { error } = await supabase.from('photos').insert(photosWithAlbumId);
        if (error) { console.error('Error adding photos:', error); throw error; }
        await invalidate();
    };

    const deletePhotoFromAlbum = async (albumId: string, photoId: string) => {
        const photoUrl = albums
            .find(album => album.id === albumId)?.photos
            ?.find(photo => photo.id === photoId)?.image_url;
        const { error } = await supabase.from('photos').delete().eq('id', photoId);
        if (error) { console.error('Error deleting photo:', error); throw error; }
        if (photoUrl) await removeGalleryPhotos([photoUrl]);
        await invalidate();
    };

    const updatePhotoInAlbum = async (_albumId: string, updatedPhoto: Photo) => {
        const { id, ...photoData } = updatedPhoto;
        const { error } = await supabase.from('photos').update(photoData).eq('id', id);
        if (error) { console.error('Error updating photo:', error); throw error; }
        await invalidate();
    };

    return (
        <GalleryContext.Provider
            value={{
                albums,
                addAlbum,
                updateAlbum,
                deleteAlbum,
                addPhotosToAlbum,
                deletePhotoFromAlbum,
                updatePhotoInAlbum,
                isLoading,
                error: isError ? 'Failed to fetch albums' : null,
            }}
        >
            {children}
        </GalleryContext.Provider>
    );
};
