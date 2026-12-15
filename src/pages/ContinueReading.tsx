import { Navigate } from 'react-router-dom';
import { loadLocalLastRead } from '@/lib/localLastRead';

/**
 * /qiraati/lanjutkan: dibuka dari notifikasi pengingat harian. Menuju ayat terakhir yang dibaca di
 * perangkat ini, atau ke daftar surat bila belum ada.
 */
export default function ContinueReading() {
  const last = loadLocalLastRead();
  return <Navigate to={last ? `/qiraati/surat/${last.surah}#ayat-${last.ayat}` : '/qiraati'} replace />;
}
