import { afterEach, describe, expect, it, vi } from 'vitest';
import type { PrayerSchedule } from '@/services/prayerTimeService';
import {
    CITY_STORAGE_KEY,
    MOSQUE_CITY,
    MOSQUE_PROVINCE,
    PROVINCE_STORAGE_KEY,
    formatDuration,
    getNextPrayer,
    getPrayerLocation,
    toIsoDate,
} from './prayerTimes';

const schedule = (overrides: Partial<PrayerSchedule> = {}): PrayerSchedule => ({
    tanggal: '10',
    tanggal_lengkap: '2026-12-10',
    hari: 'Kamis',
    imsak: '03:59',
    subuh: '04:09',
    terbit: '05:27',
    dhuha: '05:55',
    dzuhur: '11:50',
    ashar: '15:16',
    maghrib: '18:06',
    isya: '19:21',
    ...overrides,
});

/** Jam lokal perangkat, seperti yang dipakai getNextPrayer. */
const at = (hours: number, minutes: number) => new Date(2026, 11, 10, hours, minutes);

describe('getNextPrayer', () => {
    const today = schedule();
    const tomorrow = schedule({ tanggal: '11', tanggal_lengkap: '2026-12-11', subuh: '04:10' });

    it('sebelum Subuh: Subuh hari ini', () => {
        expect(getNextPrayer(today, tomorrow, at(3, 0))).toEqual({
            key: 'subuh',
            label: 'Subuh',
            time: '04:09',
            isTomorrow: false,
            minutesUntil: 69,
        });
    });

    it('di antara dua waktu: yang berikutnya', () => {
        const next = getNextPrayer(today, tomorrow, at(12, 0));
        expect(next.key).toBe('ashar');
        expect(next.minutesUntil).toBe(196);
    });

    it('tepat di waktu sholat: sudah beralih ke waktu berikutnya', () => {
        const next = getNextPrayer(today, tomorrow, at(11, 50));
        expect(next.key).toBe('ashar');
    });

    it('satu menit sebelum waktu sholat', () => {
        const next = getNextPrayer(today, tomorrow, at(18, 5));
        expect(next.key).toBe('maghrib');
        expect(next.minutesUntil).toBe(1);
    });

    it('setelah Isya: Subuh besok dengan jam dari jadwal besok', () => {
        expect(getNextPrayer(today, tomorrow, at(21, 0))).toEqual({
            key: 'subuh',
            label: 'Subuh',
            time: '04:10',
            isTomorrow: true,
            minutesUntil: 3 * 60 + 4 * 60 + 10,
        });
    });

    it('setelah Isya tanpa jadwal besok (hari terakhir bulan): pakai jam Subuh hari ini', () => {
        const next = getNextPrayer(today, undefined, at(23, 59));
        expect(next.isTomorrow).toBe(true);
        expect(next.time).toBe('04:09');
        expect(next.minutesUntil).toBe(1 + 4 * 60 + 9);
    });
});

describe('formatDuration', () => {
    it('di bawah satu jam', () => {
        expect(formatDuration(1)).toBe('1 menit');
        expect(formatDuration(59)).toBe('59 menit');
    });

    it('jam bulat tanpa menit', () => {
        expect(formatDuration(60)).toBe('1 jam');
        expect(formatDuration(120)).toBe('2 jam');
    });

    it('jam dan menit', () => {
        expect(formatDuration(85)).toBe('1 jam 25 menit');
    });
});

describe('toIsoDate', () => {
    it('memakai tanggal lokal dan mengisi nol di depan', () => {
        expect(toIsoDate(new Date(2026, 0, 5, 23, 59))).toBe('2026-01-05');
        expect(toIsoDate(new Date(2026, 11, 31, 0, 0))).toBe('2026-12-31');
    });
});

describe('getPrayerLocation', () => {
    const stubStorage = (items: Record<string, string>) =>
        vi.stubGlobal('localStorage', { getItem: (key: string) => items[key] ?? null });

    afterEach(() => {
        vi.unstubAllGlobals();
    });

    it('lokasi masjid bila pengunjung belum memilih', () => {
        stubStorage({});
        expect(getPrayerLocation()).toEqual({ province: MOSQUE_PROVINCE, city: MOSQUE_CITY });
    });

    it('lokasi pilihan pengunjung bila provinsi dan kota tersimpan', () => {
        stubStorage({ [PROVINCE_STORAGE_KEY]: 'Jawa Barat', [CITY_STORAGE_KEY]: 'Kota Bandung' });
        expect(getPrayerLocation()).toEqual({ province: 'Jawa Barat', city: 'Kota Bandung' });
    });

    it('provinsi tanpa kota dianggap belum memilih', () => {
        stubStorage({ [PROVINCE_STORAGE_KEY]: 'Jawa Barat' });
        expect(getPrayerLocation()).toEqual({ province: MOSQUE_PROVINCE, city: MOSQUE_CITY });
    });

    it('localStorage yang melempar error tidak merusak halaman', () => {
        vi.stubGlobal('localStorage', {
            getItem: () => {
                throw new Error('SecurityError');
            },
        });
        expect(getPrayerLocation()).toEqual({ province: MOSQUE_PROVINCE, city: MOSQUE_CITY });
    });
});
