import { describe, it, expect } from 'vitest';
import {
    SURAH_AYAT_COUNTS,
    TOTAL_AYAT,
    JUZ_STARTS,
    toGlobalAyat,
    fromGlobalAyat,
    getJuz,
    computeStreak,
    khatamStats,
    diffDays,
} from './quranMeta';

describe('SURAH_AYAT_COUNTS', () => {
    it('berjumlah 114 surah dan total 6236 ayat', () => {
        expect(SURAH_AYAT_COUNTS).toHaveLength(114);
        expect(SURAH_AYAT_COUNTS.reduce((a, b) => a + b, 0)).toBe(TOTAL_AYAT);
    });
});

describe('toGlobalAyat / fromGlobalAyat', () => {
    it('konversi dasar benar', () => {
        expect(toGlobalAyat(1, 1)).toBe(1);
        expect(toGlobalAyat(1, 7)).toBe(7);
        expect(toGlobalAyat(2, 1)).toBe(8);
        expect(toGlobalAyat(114, 6)).toBe(6236);
    });

    it('menolak input di luar rentang', () => {
        expect(toGlobalAyat(2, 287)).toBeNull();
        expect(toGlobalAyat(115, 1)).toBeNull();
        expect(toGlobalAyat(0, 1)).toBeNull();
        expect(fromGlobalAyat(0)).toBeNull();
        expect(fromGlobalAyat(6237)).toBeNull();
    });

    it('round-trip untuk seluruh 6236 ayat', () => {
        for (let g = 1; g <= TOTAL_AYAT; g++) {
            const r = fromGlobalAyat(g);
            expect(r).not.toBeNull();
            expect(toGlobalAyat(r!.surah, r!.ayat)).toBe(g);
        }
    });
});

describe('getJuz', () => {
    it('semua batas juz merupakan ayat yang valid', () => {
        expect(JUZ_STARTS).toHaveLength(30);
        for (const [s, a] of JUZ_STARTS) {
            expect(toGlobalAyat(s, a)).not.toBeNull();
        }
    });

    it('batas-batas juz benar', () => {
        expect(getJuz(1, 1)).toBe(1);
        expect(getJuz(2, 141)).toBe(1);
        expect(getJuz(2, 142)).toBe(2);
        expect(getJuz(18, 74)).toBe(15);
        expect(getJuz(18, 75)).toBe(16);
        expect(getJuz(36, 1)).toBe(22);
        expect(getJuz(45, 37)).toBe(25);
        expect(getJuz(46, 1)).toBe(26);
        expect(getJuz(78, 1)).toBe(30);
        expect(getJuz(114, 6)).toBe(30);
    });
});

describe('computeStreak', () => {
    it('streak berturut-turut sampai hari ini', () => {
        expect(
            computeStreak(['2026-07-09', '2026-07-10', '2026-07-11'], '2026-07-11'),
        ).toEqual({ current: 3, longest: 3 });
    });

    it('streak tetap hidup bila hari ini belum membaca', () => {
        expect(computeStreak(['2026-07-09', '2026-07-10'], '2026-07-11')).toEqual({
            current: 2,
            longest: 2,
        });
    });

    it('streak putus dihitung nol, longest tetap', () => {
        expect(
            computeStreak(['2026-07-01', '2026-07-02', '2026-07-05'], '2026-07-11'),
        ).toEqual({ current: 0, longest: 2 });
    });

    it('lintas bulan', () => {
        expect(computeStreak(['2026-06-30', '2026-07-01'], '2026-07-01')).toEqual({
            current: 2,
            longest: 2,
        });
    });

    it('kosong', () => {
        expect(computeStreak([], '2026-07-11')).toEqual({ current: 0, longest: 0 });
    });
});

describe('khatamStats', () => {
    it('target baru 30 hari: on-track, kuota benar', () => {
        const k = khatamStats(
            { startDate: '2026-07-11', targetDate: '2026-08-10', startPosition: 0, position: 0 },
            '2026-07-11',
        );
        expect(k.status).toBe('on-track');
        expect(k.dailyQuota).toBe(Math.ceil(TOTAL_AYAT / 30));
        expect(k.daysLeft).toBe(30);
    });

    it('lebih cepat vs tertinggal', () => {
        const ahead = khatamStats(
            { startDate: '2026-07-01', targetDate: '2026-07-31', startPosition: 0, position: 3200 },
            '2026-07-16',
        );
        expect(ahead.status).toBe('ahead');

        const behind = khatamStats(
            { startDate: '2026-07-01', targetDate: '2026-07-31', startPosition: 0, position: 1000 },
            '2026-07-16',
        );
        expect(behind.status).toBe('behind');
        expect(behind.ayatLeft).toBe(5236);
        expect(behind.dailyQuota).toBe(Math.ceil(5236 / 15));
    });

    it('selesai', () => {
        const k = khatamStats(
            { startDate: '2026-07-01', targetDate: '2026-07-31', startPosition: 0, position: 6236 },
            '2026-07-20',
        );
        expect(k.status).toBe('completed');
        expect(k.percent).toBe(100);
        expect(k.dailyQuota).toBe(0);
    });

    it('lewat tenggat: daysLeft 0, kuota = sisa ayat', () => {
        const k = khatamStats(
            { startDate: '2026-06-01', targetDate: '2026-07-01', startPosition: 0, position: 5000 },
            '2026-07-11',
        );
        expect(k.status).toBe('behind');
        expect(k.daysLeft).toBe(0);
        expect(k.dailyQuota).toBe(1236);
    });

    it('mulai dari tengah mushaf', () => {
        const k = khatamStats(
            { startDate: '2026-07-01', targetDate: '2026-07-31', startPosition: 3000, position: 3100 },
            '2026-07-02',
        );
        expect(k.ayatRead).toBe(100);
        expect(k.expectedPosition).toBeGreaterThanOrEqual(3000);
        expect(k.expectedPosition).toBeLessThanOrEqual(TOTAL_AYAT);
    });
});

describe('diffDays', () => {
    it('selisih hari benar dua arah', () => {
        expect(diffDays('2026-07-01', '2026-07-11')).toBe(10);
        expect(diffDays('2026-07-11', '2026-07-01')).toBe(-10);
    });
});
