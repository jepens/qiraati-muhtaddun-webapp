import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { getPrayerSchedule } from '@/services/prayerTimeService';
import { getNextPrayer, getPrayerLocation, toIsoDate } from '@/lib/prayerTimes';

/** Seberapa sering "shalat berikutnya" dan hitung mundurnya dihitung ulang. */
const TICK_MS = 30_000;

/**
 * Jadwal shalat hari ini untuk lokasi pengunjung (atau lokasi masjid bila belum memilih),
 * beserta shalat berikutnya. Jadwal sebulan diambil sekali dan di-cache oleh react-query.
 */
export const useTodayPrayerTimes = () => {
  const [location] = useState(getPrayerLocation);
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), TICK_MS);
    return () => window.clearInterval(timer);
  }, []);

  const year = now.getFullYear();
  const month = now.getMonth() + 1;

  const query = useQuery({
    queryKey: ['prayer-schedule', location.province, location.city, year, month],
    queryFn: async () => {
      const data = await getPrayerSchedule(location.province, location.city, month, year);
      if (!data) throw new Error('Jadwal sholat tidak tersedia');
      return data.jadwal;
    },
    staleTime: 1000 * 60 * 60 * 6,
  });

  const todayIndex = query.data?.findIndex((day) => day.tanggal_lengkap === toIsoDate(now)) ?? -1;
  const today = todayIndex >= 0 ? query.data?.[todayIndex] : undefined;
  const tomorrow = todayIndex >= 0 ? query.data?.[todayIndex + 1] : undefined;

  return {
    location,
    today,
    nextPrayer: today ? getNextPrayer(today, tomorrow, now) : undefined,
    isLoading: query.isLoading,
    // Berhasil diambil tetapi hari ini tidak ada di dalamnya juga dianggap gagal.
    isError: query.isError || (query.isSuccess && !today),
  };
};
