import { supabase } from '@/lib/supabase';

// Foto galeri disimpan di bucket Storage publik 'photos'; tabel public.photos hanya
// menyimpan URL-nya. (Dulu foto disimpan sebagai teks base64 di kolom image_url, yang
// membuat setiap pemuatan galeri mengunduh semua foto sekaligus dari database.)
const BUCKET = 'photos';

/** Sisi terpanjang foto setelah diperkecil, dalam piksel. */
const MAX_DIMENSION = 1920;
const JPEG_QUALITY = 0.82;
/** Batas ukuran berkas asli yang masih diproses di browser. */
const MAX_SOURCE_BYTES = 30 * 1024 * 1024;

/** Kesalahan dengan pesan yang aman ditampilkan langsung ke admin. */
export class PhotoUploadError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'PhotoUploadError';
  }
}

const loadImage = (file: Blob): Promise<HTMLImageElement> =>
  new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(image);
    };
    image.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new PhotoUploadError('Format gambar tidak didukung. Gunakan JPG, PNG, atau WebP.'));
    };
    image.src = objectUrl;
  });

/**
 * Memperkecil foto ke maksimal 1920 px dan menyimpannya ulang sebagai JPEG.
 * Foto kamera HP (3–10 MB) menjadi beberapa ratus KB, dan karena digambar ulang lewat
 * canvas, metadata EXIF (termasuk koordinat GPS tempat foto diambil) ikut terbuang.
 */
export const compressImage = async (file: Blob): Promise<Blob> => {
  if (file.size > MAX_SOURCE_BYTES) {
    throw new PhotoUploadError('Ukuran berkas melebihi 30 MB.');
  }

  const image = await loadImage(file);
  const scale = Math.min(1, MAX_DIMENSION / Math.max(image.naturalWidth, image.naturalHeight));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
  canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));

  const context = canvas.getContext('2d');
  if (!context) throw new PhotoUploadError('Browser tidak dapat memproses gambar.');
  // JPEG tidak punya transparansi: beri latar putih supaya PNG transparan tidak jadi hitam.
  context.fillStyle = '#ffffff';
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(image, 0, 0, canvas.width, canvas.height);

  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, 'image/jpeg', JPEG_QUALITY)
  );
  if (!blob) throw new PhotoUploadError('Browser tidak dapat memproses gambar.');
  return blob;
};

/** Mengunggah satu foto ke folder album di bucket dan mengembalikan URL publiknya. */
export const uploadGalleryPhoto = async (albumId: string, file: File): Promise<string> => {
  const blob = await compressImage(file);
  const path = `${albumId}/${crypto.randomUUID()}.jpg`;

  const { error } = await supabase.storage.from(BUCKET).upload(path, blob, {
    contentType: 'image/jpeg',
    // Nama berkas acak dan tidak pernah ditimpa, jadi aman di-cache lama.
    cacheControl: '31536000',
    upsert: false,
  });
  if (error) throw error;

  return supabase.storage.from(BUCKET).getPublicUrl(path).data.publicUrl;
};

/**
 * Path objek di bucket untuk sebuah URL foto, atau null bila URL itu bukan berkas di
 * bucket ini (data contoh lama, URL luar, atau sisa data base64).
 */
export const storagePathFromUrl = (url: string): string | null => {
  const marker = '__path__';
  const prefix = supabase.storage.from(BUCKET).getPublicUrl(marker).data.publicUrl.slice(0, -marker.length);
  if (!url.startsWith(prefix)) return null;

  const path = url.slice(prefix.length).split(/[?#]/)[0];
  try {
    return path ? decodeURIComponent(path) : null;
  } catch {
    return null;
  }
};

/**
 * Menghapus berkas foto dari bucket. Tidak pernah melempar error: baris database-nya
 * sudah terhapus lebih dulu, dan berkas yang gagal dihapus hanya tersisa di Storage
 * tanpa memengaruhi tampilan.
 */
export const removeGalleryPhotos = async (urls: string[]): Promise<void> => {
  const paths = urls
    .map(storagePathFromUrl)
    .filter((path): path is string => path !== null);
  if (paths.length === 0) return;

  const { error } = await supabase.storage.from(BUCKET).remove(paths);
  if (error) console.error('Error removing photos from storage:', error);
};
