// Mode hafalan: urutan audio saat menghafal atau murajaah. Fungsi di sini murni (tanpa audio),
// supaya urutannya bisa diuji; pemutarnya ada di hooks/useAyatAudio.ts.

/** Jeda setelah tiap bacaan, untuk menirukan qari. "ayat" = sepanjang ayat yang baru diputar. */
export type MemorizePause = 'none' | '3' | '5' | 'ayat';

export interface AyatRange {
  from: number;
  to: number;
}

export interface MemorizeSettings {
  /** Berapa kali tiap ayat diperdengarkan (1 = tidak diulang). */
  repeatEach: number;
  pause: MemorizePause;
  /** Batasi ke rentang ayat; null = ikuti surat seperti biasa. */
  range: AyatRange | null;
  /** Berapa kali rentang diulang; Infinity = terus-menerus sampai dihentikan. */
  rangeRepeat: number;
}

export const DEFAULT_MEMORIZE: MemorizeSettings = { repeatEach: 1, pause: 'none', range: null, rangeRepeat: 1 };

export const REPEAT_OPTIONS = [1, 3, 5, 10] as const;
export const RANGE_REPEAT_OPTIONS = [1, 3, Infinity] as const;
export const PAUSE_OPTIONS: { value: MemorizePause; label: string }[] = [
  { value: 'none', label: 'Tanpa jeda' },
  { value: '3', label: '3 detik' },
  { value: '5', label: '5 detik' },
  { value: 'ayat', label: 'Sepanjang ayat' },
];

export const repeatLabel = (count: number) => (Number.isFinite(count) ? `${count}×` : 'Terus');

export const isMemorizing = (settings: MemorizeSettings) =>
  settings.repeatEach > 1 || settings.pause !== 'none' || settings.range !== null;

/** Posisi dalam urutan: ayat, sudah berapa kali ayat ini diputar, putaran rentang ke berapa. */
export interface MemorizePosition {
  ayat: number;
  played: number;
  pass: number;
}

/** Untuk tampilan: bacaan ke berapa dari berapa, dan apakah sedang jeda untuk menirukan. */
export interface AyatAudioProgress {
  played: number;
  repeatEach: number;
  pass: number;
  waiting: boolean;
}

/** Label tombol audio mengambang, mis. "Ayat 2 · 3/5" atau "Tirukan ayat 2". */
export function progressLabel(ayat: number, progress: AyatAudioProgress | null, settings: MemorizeSettings): string {
  if (!progress) return `Ayat ${ayat}`;
  if (progress.waiting) return `Tirukan ayat ${ayat}`;
  const parts = [`Ayat ${ayat}`];
  if (progress.repeatEach > 1) parts.push(`${progress.played}/${progress.repeatEach}`);
  if (settings.range && settings.rangeRepeat > 1 && progress.pass > 1) parts.push(`putaran ${progress.pass}`);
  return parts.join(' · ');
}

export type MemorizeStep = { kind: 'stop' } | { kind: 'play'; position: MemorizePosition; pauseMs: number };

const PAUSE_FALLBACK_MS = 3000;

/** Lama jeda. Untuk "sepanjang ayat" dipakai durasi audio ayat (1–60 detik). */
export function pauseMs(pause: MemorizePause, ayatDurationSec: number): number {
  if (pause === 'none') return 0;
  if (pause === 'ayat') {
    if (!Number.isFinite(ayatDurationSec) || ayatDurationSec <= 0) return PAUSE_FALLBACK_MS;
    return Math.min(60_000, Math.max(1_000, Math.round(ayatDurationSec * 1000)));
  }
  return Number(pause) * 1000;
}

/** Rentang yang sah untuk surat ini: di dalam 1..ayatCount dan dari ≤ sampai. */
export function normalizeRange(from: number, to: number, ayatCount: number): AyatRange {
  const clamp = (n: number) => Math.min(Math.max(1, Math.round(n) || 1), Math.max(1, ayatCount));
  const a = clamp(from);
  const b = clamp(to);
  return a <= b ? { from: a, to: b } : { from: b, to: a };
}

/**
 * Apa yang diputar setelah sebuah bacaan selesai. Ulangi ayat sampai `repeatEach`, lalu lanjut
 * ke ayat berikutnya. Di dalam rentang: setelah ayat terakhirnya kembali ke awal rentang sampai
 * `rangeRepeat` putaran. Di luar rentang (atau tanpa rentang) berlaku "audio lanjut otomatis".
 */
export function nextStep(
  position: MemorizePosition,
  settings: MemorizeSettings,
  context: { ayatCount: number; autoContinue: boolean; ayatDurationSec: number }
): MemorizeStep {
  const wait = pauseMs(settings.pause, context.ayatDurationSec);
  const play = (ayat: number, played: number, pass: number): MemorizeStep => ({
    kind: 'play',
    position: { ayat, played, pass },
    pauseMs: wait,
  });

  if (position.played < settings.repeatEach) return play(position.ayat, position.played + 1, position.pass);

  const range = settings.range;
  if (range && position.ayat >= range.from && position.ayat <= range.to) {
    if (position.ayat < range.to) return play(position.ayat + 1, 1, position.pass);
    if (position.pass < settings.rangeRepeat) return play(range.from, 1, position.pass + 1);
    return { kind: 'stop' };
  }

  if (context.autoContinue && position.ayat < context.ayatCount) return play(position.ayat + 1, 1, position.pass);
  return { kind: 'stop' };
}
