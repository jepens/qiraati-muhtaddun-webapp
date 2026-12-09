
// Route through proxy to avoid CORS
const BASE_URL = '/equran-api/shalat';

export interface PrayerSchedule {
    tanggal: string;
    tanggal_lengkap: string;
    hari: string;
    imsak: string;
    subuh: string;
    terbit: string;
    dhuha: string;
    dzuhur: string;
    ashar: string;
    maghrib: string;
    isya: string;
}

export interface MonthlyScheduleData {
    provinsi: string;
    kabkota: string;
    bulan: string;
    tahun: string;
    bulan_nama: string;
    jadwal: PrayerSchedule[];
}

// equran.id menonaktifkan metode POST untuk API jadwal shalat pada 31 Januari 2027;
// semua permintaan memakai GET + query string. GET juga satu-satunya yang di-cache oleh
// nginx (proxy_cache) dan service worker, jadi jadwal yang pernah dibuka tetap tampil offline.
const withQuery = (path: string, params: Record<string, string | number | undefined>): string => {
    const query = Object.entries(params)
        .filter((entry): entry is [string, string | number] => entry[1] !== undefined)
        .map(([key, value]) => `${key}=${encodeURIComponent(value)}`)
        .join('&');
    return query ? `${path}?${query}` : path;
};

export const getProvinces = async (): Promise<string[]> => {
    try {
        const response = await fetch(`${BASE_URL}/provinsi`);
        if (!response.ok) throw new Error('Failed to fetch provinces');
        const result = await response.json();
        return Array.isArray(result.data) ? result.data : [];
    } catch (error) {
        console.error('Error fetching provinces:', error);
        return [];
    }
};

export const getCities = async (province: string): Promise<string[]> => {
    try {
        const response = await fetch(withQuery(`${BASE_URL}/kabkota`, { provinsi: province }));
        if (!response.ok) throw new Error('Failed to fetch cities');
        const result = await response.json();
        return Array.isArray(result.data) ? result.data : [];
    } catch (error) {
        console.error('Error fetching cities:', error);
        return [];
    }
};

export const getPrayerSchedule = async (
    province: string,
    city: string,
    month?: number,
    year?: number
): Promise<MonthlyScheduleData | null> => {
    try {
        const response = await fetch(withQuery(BASE_URL, {
            provinsi: province,
            kabkota: city,
            bulan: month,
            tahun: year,
        }));

        if (!response.ok) throw new Error('Failed to fetch prayer schedule');
        const result = await response.json();
        return result.data;
    } catch (error) {
        console.error('Error fetching prayer schedule:', error);
        return null;
    }
};
