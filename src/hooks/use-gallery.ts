import { useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';
import type { Album, Photo } from '@/types/database.types';
import { removeGalleryPhotos } from '@/lib/photoStorage';

const GALLERY_KEY = ['gallery'] as const;

// Album dan fotonya diambil dalam satu permintaan lewat relasi photos.album_id.
// Dulu ada satu permintaan per album, dan kegagalan memuat foto diabaikan diam-diam.
const fetchAlbums = async (): Promise<Album[]> => {
    const { data, error } = await supabase
        .from('albums')
        .select('*, photos(*)')
        .order('date', { ascending: false })
        .order('created_at', { referencedTable: 'photos', ascending: true });
    if (error) throw error;
    return (data ?? []).map((album) => ({ ...album, photos: album.photos ?? [] }));
};

/**
 * Album galeri beserta operasi admin.
 *
 * Data diambil saat ada komponen yang memanggil hook ini (halaman Galeri, panel admin)
 * dan dibagi lewat cache react-query. Dulu sebuah provider di App mengambilnya di setiap
 * halaman dan membuka dua koneksi realtime untuk setiap pengunjung.
 */
export const useGallery = () => {
    const queryClient = useQueryClient();

    const { data: albums = [], isLoading, isError } = useQuery({
        queryKey: GALLERY_KEY,
        queryFn: fetchAlbums,
    });

    const invalidate = () => queryClient.invalidateQueries({ queryKey: GALLERY_KEY });

    const addAlbum = async (albumData: Omit<Album, 'id' | 'created_at' | 'updated_at'>) => {
        const { error } = await supabase.from('albums').insert([albumData]);
        if (error) { console.error('Error adding album:', error); throw error; }
        await invalidate();
    };

    const updateAlbum = async (updatedAlbum: Album) => {
        // Kirim hanya kolom yang bisa diubah. Objek album dari cache membawa `photos`
        // (hasil relasi, bukan kolom), dan PostgREST menolak kolom yang tidak dikenal.
        const { id, title, description, date } = updatedAlbum;
        const { error } = await supabase.from('albums').update({ title, description, date }).eq('id', id);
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

    return {
        albums,
        addAlbum,
        updateAlbum,
        deleteAlbum,
        addPhotosToAlbum,
        deletePhotoFromAlbum,
        updatePhotoInAlbum,
        isLoading,
        error: isError ? 'Failed to fetch albums' : null,
    };
};
