import { useCallback, useEffect, useRef, useState } from 'react';
import { useAudioUrls } from '@/hooks/useQuran';
import { useToast } from '@/hooks/use-toast';
import { applyAudioSpeed } from '@/lib/readerSettings';
import {
  DEFAULT_MEMORIZE,
  nextStep,
  type AyatAudioProgress,
  type MemorizePosition,
  type MemorizeSettings,
} from '@/lib/memorize';

interface UseAyatAudioOptions {
  surahNumber: number | undefined;
  /** Jumlah ayat surat ini; audio berhenti setelah ayat terakhir. */
  ayatCount: number | undefined;
  qariId: string;
  /** Setelah satu ayat selesai, lanjut ke ayat berikutnya. */
  autoContinue: boolean;
  /** Dipanggil ketika sebuah ayat benar-benar mulai terdengar. */
  onAyatStarted?: (ayatNumber: number) => void;
  /** Mode hafalan: ulangi ayat, jeda untuk menirukan, rentang ayat (lib/memorize.ts). */
  memorize?: MemorizeSettings;
  /** Kecepatan putar (1 = normal). */
  speed?: number;
}


/**
 * Pemutar audio per ayat.
 *
 * Semua ayat memakai satu elemen audio. iOS hanya mengizinkan play() tanpa sentuhan pada
 * elemen yang pernah diputar lewat sentuhan pengguna, jadi lanjut otomatis ke ayat
 * berikutnya harus mengganti `src` pada elemen yang sama, bukan membuat elemen baru.
 */
export const useAyatAudio = ({
  surahNumber,
  ayatCount,
  qariId,
  autoContinue,
  onAyatStarted,
  memorize = DEFAULT_MEMORIZE,
  speed = 1,
}: UseAyatAudioOptions) => {
  const { getAudioAyat } = useAudioUrls();
  const { toast } = useToast();
  const [playingAyat, setPlayingAyat] = useState<number | null>(null);
  const [progress, setProgress] = useState<AyatAudioProgress | null>(null);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const latestSpeedRef = useRef(speed);
  latestSpeedRef.current = speed;
  // Ganti kecepatan saat audio sedang berbunyi: langsung berlaku.
  useEffect(() => {
    if (audioRef.current) applyAudioSpeed(audioRef.current, speed);
  }, [speed]);
  const playingRef = useRef<number | null>(null);
  // Bertambah tiap kali audio dimulai atau dihentikan, supaya hasil permintaan lama diabaikan.
  const requestRef = useRef(0);
  // Nilai terbaru dibaca saat audio selesai, tanpa membuat ulang fungsi putar.
  const latestRef = useRef({ autoContinue, onAyatStarted, memorize });
  latestRef.current = { autoContinue, onAyatStarted, memorize };
  // Jeda antar-bacaan yang sedang berjalan (mode hafalan).
  const pauseTimerRef = useRef<number | null>(null);

  const clearPauseTimer = useCallback(() => {
    if (pauseTimerRef.current !== null) {
      window.clearTimeout(pauseTimerRef.current);
      pauseTimerRef.current = null;
    }
  }, []);

  const setPlaying = useCallback((ayatNumber: number | null) => {
    playingRef.current = ayatNumber;
    setPlayingAyat(ayatNumber);
  }, []);

  /** Hentikan audio dan batalkan permintaan putar yang masih berjalan. */
  const halt = useCallback(() => {
    requestRef.current += 1;
    clearPauseTimer();
    audioRef.current?.pause();
    setPlaying(null);
    setProgress(null);
  }, [setPlaying, clearPauseTimer]);

  const startRef = useRef<(ayatNumber: number, position?: MemorizePosition) => Promise<void>>(async () => undefined);

  const start = useCallback(async (ayatNumber: number, position?: MemorizePosition) => {
    if (!surahNumber || !ayatCount) return;
    clearPauseTimer();
    const here: MemorizePosition = position ?? { ayat: ayatNumber, played: 1, pass: 1 };
    const request = ++requestRef.current;
    const isCurrent = () => request === requestRef.current;
    const fail = (description: string) => {
      requestRef.current += 1;
      setPlaying(null);
      setProgress(null);
      toast({ variant: 'destructive', title: 'Gagal Memutar Audio', description });
    };

    if (!audioRef.current) audioRef.current = new Audio();
    const audio = audioRef.current;
    audio.pause();
    setPlaying(ayatNumber);
    setProgress({ played: here.played, repeatEach: latestRef.current.memorize.repeatEach, pass: here.pass, waiting: false });

    try {
      const url = await getAudioAyat(surahNumber, ayatNumber, qariId);
      if (!isCurrent()) return;
      if (!url) {
        fail('Audio ayat ini tidak tersedia.');
        return;
      }

      audio.onended = () => {
        if (!isCurrent()) return;
        const { autoContinue: continueOn, memorize: settings } = latestRef.current;
        // Jeda "sepanjang ayat" mengikuti lama dengar sebenarnya, bukan durasi berkas.
        const heardSec = audio.duration / (audio.playbackRate || 1);
        const step = nextStep(here, settings, { ayatCount, autoContinue: continueOn, ayatDurationSec: heardSec });
        if (step.kind === 'stop') {
          setPlaying(null);
          setProgress(null);
          return;
        }
        if (step.pauseMs <= 0) {
          void startRef.current(step.position.ayat, step.position);
          return;
        }
        // Jeda untuk menirukan bacaan. Dibatalkan oleh halt() atau ayat lain yang diputar.
        setProgress((current) => (current ? { ...current, waiting: true } : current));
        pauseTimerRef.current = window.setTimeout(() => {
          pauseTimerRef.current = null;
          if (isCurrent()) void startRef.current(step.position.ayat, step.position);
        }, step.pauseMs);
      };
      audio.onerror = () => {
        if (isCurrent()) fail('Audio ayat tidak dapat dimuat. Periksa koneksi internet Anda.');
      };
      audio.src = url;
      applyAudioSpeed(audio, latestSpeedRef.current);
      await audio.play();
      if (isCurrent()) latestRef.current.onAyatStarted?.(ayatNumber);
    } catch (error) {
      if (!isCurrent()) return;
      const errorName = error instanceof DOMException ? error.name : '';
      // AbortError: play() disela oleh jeda atau ayat lain, bukan kegagalan.
      if (errorName === 'AbortError') return;
      console.error('Error playing ayat:', error);
      if (errorName === 'NotAllowedError') {
        // Peramban menolak audio yang tidak dimulai lewat sentuhan (mis. putar otomatis dari bookmark).
        requestRef.current += 1;
        setPlaying(null);
        setProgress(null);
        toast({
          title: 'Ketuk Tombol Putar',
          description: 'Peramban menahan audio otomatis. Ketuk tombol putar pada ayat untuk memulai.',
        });
        return;
      }
      fail('Audio tidak dapat diputar. Periksa koneksi internet Anda, lalu coba lagi.');
    }
  }, [surahNumber, ayatCount, qariId, getAudioAyat, setPlaying, clearPauseTimer, toast]);

  startRef.current = start;

  /** Putar ayat; bila ayat itu yang sedang diputar, jeda. */
  const toggle = useCallback((ayatNumber: number) => {
    if (playingRef.current === ayatNumber) {
      halt();
    } else {
      void start(ayatNumber);
    }
  }, [halt, start]);

  // Meninggalkan halaman: jangan biarkan audio berjalan tanpa tombol untuk menghentikannya.
  useEffect(() => {
    return () => {
      requestRef.current += 1;
      clearPauseTimer();
      audioRef.current?.pause();
    };
  }, [clearPauseTimer]);

  return { playingAyat, progress, toggle, halt };
};
