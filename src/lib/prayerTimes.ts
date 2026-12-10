import type { PrayerSchedule } from '@/services/prayerTimeService';

// Lokasi Masjid Al-Muhtaddun (Ciracas, Jakarta Timur). API jadwal shalat equran.id
// hanya menyediakan satu entri "Kota Jakarta" untuk seluruh daratan DKI Jakarta.
export const MOSQUE_PROVINCE = 'DKI Jakarta';
export const MOSQUE_CITY = 'Kota Jakarta';

export const PROVINCE_STORAGE_KEY = 'jadwal_sholat_province';
export const CITY_STORAGE_KEY = 'jadwal_sholat_city';

export interface PrayerLocation {
  province: string;
  city: string;
}

/** Lokasi yang dipilih pengunjung di halaman Jadwal Sholat, atau lokasi masjid. */
export const getPrayerLocation = (): PrayerLocation => {
  try {
    const province = localStorage.getItem(PROVINCE_STORAGE_KEY);
    const city = localStorage.getItem(CITY_STORAGE_KEY);
    if (province && city) return { province, city };
  } catch {
    // localStorage tidak tersedia (mode privat tertentu): pakai lokasi masjid.
  }
  return { province: MOSQUE_PROVINCE, city: MOSQUE_CITY };
};

export const DAILY_PRAYERS = [
  { key: 'subuh', label: 'Subuh' },
  { key: 'dzuhur', label: 'Dzuhur' },
  { key: 'ashar', label: 'Ashar' },
  { key: 'maghrib', label: 'Maghrib' },
  { key: 'isya', label: 'Isya' },
] as const;

export type DailyPrayerKey = (typeof DAILY_PRAYERS)[number]['key'];

export interface NextPrayer {
  key: DailyPrayerKey;
  label: string;
  /** "HH:MM" */
  time: string;
  /** true bila Isya hari ini sudah lewat dan yang berikutnya Subuh besok. */
  isTomorrow: boolean;
  minutesUntil: number;
}

/** Tanggal lokal perangkat sebagai YYYY-MM-DD (format `tanggal_lengkap` dari API). */
export const toIsoDate = (date: Date): string => {
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
};

const toMinutes = (time: string): number => {
  const [hours, minutes] = time.split(':').map(Number);
  return hours * 60 + minutes;
};

/**
 * Shalat berikutnya dihitung dari jam perangkat. `tomorrow` dipakai untuk Subuh setelah
 * Isya; bila tidak ada (hari terakhir bulan) dipakai jam Subuh hari ini, yang selisihnya
 * kurang dari satu menit.
 */
export const getNextPrayer = (
  today: PrayerSchedule,
  tomorrow: PrayerSchedule | undefined,
  now: Date
): NextPrayer => {
  const nowMinutes = now.getHours() * 60 + now.getMinutes();

  for (const prayer of DAILY_PRAYERS) {
    const time = today[prayer.key];
    const minutesUntil = toMinutes(time) - nowMinutes;
    if (minutesUntil > 0) return { ...prayer, time, isTomorrow: false, minutesUntil };
  }

  const subuh = (tomorrow ?? today).subuh;
  return {
    ...DAILY_PRAYERS[0],
    time: subuh,
    isTomorrow: true,
    minutesUntil: 24 * 60 - nowMinutes + toMinutes(subuh),
  };
};

/** 85 → "1 jam 25 menit", 40 → "40 menit", 120 → "2 jam". */
export const formatDuration = (totalMinutes: number): string => {
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (hours === 0) return `${minutes} menit`;
  return minutes === 0 ? `${hours} jam` : `${hours} jam ${minutes} menit`;
};
