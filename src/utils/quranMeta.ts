/**
 * Static Qur'an metadata & pure helpers for the reading tracker / khatam feature.
 *
 * - Ayat counts follow the Kufan count (6236 ayat) — same as equran.id / mushaf standar Indonesia.
 * - Juz boundaries follow the Madinah mushaf (the commonly used table).
 *
 * Everything here is pure (no IO) so it can be unit-tested in isolation.
 */

/** Jumlah ayat per surah, index 0 = surah 1 (Al-Fatihah). Total = 6236. */
export const SURAH_AYAT_COUNTS: readonly number[] = [
    7, 286, 200, 176, 120, 165, 206, 75, 129, 109,
    123, 111, 43, 52, 99, 128, 111, 110, 98, 135,
    112, 78, 118, 64, 77, 227, 93, 88, 69, 60,
    34, 30, 73, 54, 45, 83, 182, 88, 75, 85,
    54, 53, 89, 59, 37, 35, 38, 29, 18, 45,
    60, 49, 62, 55, 78, 96, 29, 22, 24, 13,
    14, 11, 11, 18, 12, 12, 30, 52, 52, 44,
    28, 28, 20, 56, 40, 31, 50, 40, 46, 42,
    29, 19, 36, 25, 22, 17, 19, 26, 30, 20,
    15, 21, 11, 8, 8, 19, 5, 8, 8, 11,
    11, 8, 3, 9, 5, 4, 7, 3, 6, 3,
    5, 4, 5, 6,
];

/** Offset kumulatif: CUMULATIVE[i] = jumlah ayat sebelum surah (i+1). */
const CUMULATIVE: readonly number[] = (() => {
    const acc: number[] = new Array(SURAH_AYAT_COUNTS.length);
    let sum = 0;
    for (let i = 0; i < SURAH_AYAT_COUNTS.length; i++) {
        acc[i] = sum;
        sum += SURAH_AYAT_COUNTS[i];
    }
    return acc;
})();

export const TOTAL_AYAT = 6236;

/** Awal tiap juz: [surah, ayat]. Index 0 = juz 1. (Mushaf Madinah) */
export const JUZ_STARTS: readonly (readonly [number, number])[] = [
    [1, 1], [2, 142], [2, 253], [3, 93], [4, 24],
    [4, 148], [5, 82], [6, 111], [7, 88], [8, 41],
    [9, 93], [11, 6], [12, 53], [15, 1], [17, 1],
    [18, 75], [21, 1], [23, 1], [25, 21], [27, 56],
    [29, 46], [33, 31], [36, 28], [39, 32], [41, 47],
    [46, 1], [51, 31], [58, 1], [67, 1], [78, 1],
];

/** Nomor ayat global (1–6236) dari (surah, ayat). Mengembalikan null jika di luar rentang. */
export function toGlobalAyat(surah: number, ayat: number): number | null {
    if (surah < 1 || surah > 114) return null;
    if (ayat < 1 || ayat > SURAH_AYAT_COUNTS[surah - 1]) return null;
    return CUMULATIVE[surah - 1] + ayat;
}

/** Kebalikan dari toGlobalAyat. */
export function fromGlobalAyat(global: number): { surah: number; ayat: number } | null {
    if (global < 1 || global > TOTAL_AYAT) return null;
    // Binary search di CUMULATIVE
    let lo = 0, hi = 113;
    while (lo < hi) {
        const mid = (lo + hi + 1) >> 1;
        if (CUMULATIVE[mid] < global) lo = mid;
        else hi = mid - 1;
    }
    return { surah: lo + 1, ayat: global - CUMULATIVE[lo] };
}

/** Juz yang dimulai tepat di (surah, ayat), atau null bila bukan awal juz. */
export function juzStartingAt(surah: number, ayat: number): number | null {
    const index = JUZ_STARTS.findIndex(([s, a]) => s === surah && a === ayat);
    return index === -1 ? null : index + 1;
}

/** Juz pertama dan terakhir yang dilewati sebuah surat, atau null bila nomor surat tidak sah. */
export function surahJuzRange(surah: number): [number, number] | null {
    const count = SURAH_AYAT_COUNTS[surah - 1];
    if (!count) return null;
    const first = getJuz(surah, 1);
    const last = getJuz(surah, count);
    return first === null || last === null ? null : [first, last];
}

/**
 * Tanda sajdah (U+06E9 ۩). Teks Kemenag yang ditampilkan Qiraati memuatnya di ke-15 ayat sajdah,
 * jadi penanda di layar selalu sesuai dengan mushaf yang dibaca, tanpa daftar terpisah.
 */
export const SAJDAH_MARK = '\u06E9';

export function hasSajdahMark(teksArab: string): boolean {
    return teksArab.includes(SAJDAH_MARK);
}

/** Nomor juz (1–30) dari (surah, ayat). */
export function getJuz(surah: number, ayat: number): number | null {
    const g = toGlobalAyat(surah, ayat);
    if (g === null) return null;
    for (let j = JUZ_STARTS.length - 1; j >= 0; j--) {
        const [s, a] = JUZ_STARTS[j];
        const start = toGlobalAyat(s, a);
        if (start !== null && g >= start) return j + 1;
    }
    return 1;
}

/** Tanggal lokal sebagai string YYYY-MM-DD (bukan UTC — hari mengikuti perangkat user). */
export function localDateStr(d: Date = new Date()): string {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
}

function addDays(dateStr: string, days: number): string {
    const [y, m, d] = dateStr.split('-').map(Number);
    const dt = new Date(y, m - 1, d + days);
    return localDateStr(dt);
}

/** Selisih hari (b - a) antara dua tanggal YYYY-MM-DD. */
export function diffDays(a: string, b: string): number {
    const [ya, ma, da] = a.split('-').map(Number);
    const [yb, mb, db] = b.split('-').map(Number);
    const ta = new Date(ya, ma - 1, da).getTime();
    const tb = new Date(yb, mb - 1, db).getTime();
    return Math.round((tb - ta) / 86_400_000);
}

export interface StreakResult {
    current: number;
    longest: number;
}

/**
 * Hitung streak dari daftar tanggal yang punya bacaan (ayat_count >= 1).
 * Streak "current" tetap hidup bila hari ini belum membaca tapi kemarin membaca.
 */
export function computeStreak(readDates: Iterable<string>, today: string): StreakResult {
    const set = new Set(readDates);
    // current: mulai dari hari ini, atau kemarin jika hari ini belum ada
    let current = 0;
    let cursor = set.has(today) ? today : addDays(today, -1);
    while (set.has(cursor)) {
        current++;
        cursor = addDays(cursor, -1);
    }
    // longest: scan seluruh set
    let longest = 0;
    for (const d of set) {
        if (set.has(addDays(d, -1))) continue; // bukan awal run
        let len = 0;
        let c = d;
        while (set.has(c)) {
            len++;
            c = addDays(c, 1);
        }
        if (len > longest) longest = len;
    }
    return { current, longest };
}

export type KhatamStatus = 'completed' | 'on-track' | 'behind' | 'ahead';

export interface KhatamStatsInput {
    startDate: string;   // YYYY-MM-DD
    targetDate: string;  // YYYY-MM-DD
    startPosition: number; // global ayat 0–6236 saat target dibuat
    position: number;      // global ayat 0–6236 saat ini
    completedAt?: string | null;
}

export interface KhatamStats {
    percent: number;        // 0–100 posisi terhadap seluruh mushaf
    ayatRead: number;       // ayat yang dibaca sejak mulai target
    ayatLeft: number;       // sisa sampai 6236
    daysTotal: number;
    daysLeft: number;       // >= 0
    dailyQuota: number;     // ayat/hari yang dibutuhkan mulai sekarang
    expectedPosition: number; // posisi ideal hari ini agar tepat waktu
    status: KhatamStatus;
}

/** Statistik target khatam. `today` di-inject agar deterministik saat dites. */
export function khatamStats(input: KhatamStatsInput, today: string): KhatamStats {
    const position = Math.min(Math.max(input.position, 0), TOTAL_AYAT);
    const startPosition = Math.min(Math.max(input.startPosition, 0), TOTAL_AYAT);
    const percent = Math.round((position / TOTAL_AYAT) * 1000) / 10;
    const ayatRead = Math.max(0, position - startPosition);
    const ayatLeft = TOTAL_AYAT - position;
    const daysTotal = Math.max(1, diffDays(input.startDate, input.targetDate));
    const daysLeft = Math.max(0, diffDays(today, input.targetDate));
    const daysElapsed = Math.min(daysTotal, Math.max(0, diffDays(input.startDate, today)));

    const expectedPosition = Math.min(
        TOTAL_AYAT,
        startPosition + Math.ceil(((TOTAL_AYAT - startPosition) * daysElapsed) / daysTotal),
    );
    const dailyQuota = ayatLeft === 0 ? 0 : Math.ceil(ayatLeft / Math.max(1, daysLeft));

    let status: KhatamStatus;
    if (input.completedAt || position >= TOTAL_AYAT) status = 'completed';
    else if (position >= expectedPosition) status = position > expectedPosition ? 'ahead' : 'on-track';
    else status = 'behind';

    return { percent, ayatRead, ayatLeft, daysTotal, daysLeft, dailyQuota, expectedPosition, status };
}
