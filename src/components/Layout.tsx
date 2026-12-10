import { useEffect } from 'react';
import { Outlet, useLocation, useNavigationType } from 'react-router-dom';
import { Navbar } from './ui/navbar';
import { Footer } from './ui/footer';
import { BottomNav } from './BottomNav';
import { cn } from '@/lib/utils';
import { useSmartReader } from '@/providers/SmartReaderHooks';

/**
 * Halaman baru dibuka dari atas. Tanpa ini posisi scroll halaman sebelumnya terbawa,
 * misalnya saat pindah ke surat berikutnya dari tengah daftar ayat.
 */
const useScrollToTopOnNavigate = () => {
  const { pathname, hash } = useLocation();
  const navigationType = useNavigationType();

  useEffect(() => {
    // Tombol kembali/maju mempertahankan posisi; tautan #jangkar ditangani halamannya.
    if (navigationType === 'POP' || hash) return;
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
  }, [pathname, hash, navigationType]);
};

const Layout = () => {
  const { isSmartMode } = useSmartReader();
  const { pathname } = useLocation();
  useScrollToTopOnNavigate();

  // Halaman baca surat punya bilah sendiri (tombol kembali) dan tombol melayang di bawah,
  // jadi navigasi bawah disembunyikan di sana supaya area baca tidak terpotong.
  const isReader = pathname.startsWith('/qiraati/surat/');
  const showBottomNav = !isSmartMode && !isReader;

  return (
    <div
      className={cn(
        'flex flex-col',
        !isSmartMode && 'min-h-screen',
        // Ruang untuk navigasi bawah yang posisinya fixed.
        showBottomNav && 'pb-[calc(4rem+env(safe-area-inset-bottom,0px))] xl:pb-0',
        // Di halaman baca, tombol melayang (cari, Smart Mode) tidak boleh menutupi akhir halaman.
        isReader && !isSmartMode && 'pb-20'
      )}
    >
      {!isSmartMode && <Navbar />}
      <main className={isSmartMode ? '' : 'flex-grow'}>
        <Outlet />
      </main>
      {!isSmartMode && <Footer />}
      {showBottomNav && <BottomNav />}
    </div>
  );
};

export default Layout;
