import { useCallback, useEffect, useRef } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/hooks/use-auth';
import { localDateStr, toGlobalAyat } from '@/utils/quranMeta';
import { readingKeys } from '@/hooks/useReadingProgress';

/** Ayat dianggap "dibaca" setelah terlihat selama ini (ms). */
const DWELL_MS = 2500;
/** Flush ke server tiap N ayat atau tiap interval. */
const FLUSH_THRESHOLD = 10;
const FLUSH_INTERVAL_MS = 20_000;
/** Toleransi lompatan maju untuk progres khatam (selaras dengan RPC advance_khatam). */
const KHATAM_GAP_TOLERANCE = 40;
/** Throttle update last-read dari scroll. */
const LAST_READ_THROTTLE_MS = 5_000;

/** Observer dipanggil tiap kelipatan 5% supaya ayat yang sangat panjang tetap terpantau. */
const VISIBILITY_THRESHOLDS = Array.from({ length: 21 }, (_, i) => i / 20);

/**
 * Ayat dianggap sedang dibaca bila separuhnya terlihat, atau, untuk ayat yang lebih
 * tinggi dari layar (separuhnya tidak akan pernah muat), bila ia mengisi separuh layar.
 */
const isVisibleEnough = (entry: IntersectionObserverEntry): boolean => {
    if (!entry.isIntersecting) return false;
    if (entry.intersectionRatio >= 0.5) return true;
    const rootHeight = entry.rootBounds?.height ?? window.innerHeight;
    return entry.intersectionRect.height >= rootHeight * 0.5;
};

interface UseReadingTrackerOptions {
    /** Elemen yang memuat semua elemen [data-ayat-number]. */
    containerRef: React.RefObject<HTMLElement | null>;
    /**
     * true bila halaman (viewport) yang menggulung; false bila `containerRef` sendiri
     * yang menggulung. Tanpa ini kontainer yang tidak menggulung akan menganggap semua
     * ayat di dalamnya "terlihat" dan menandai satu surat penuh sebagai sudah dibaca.
     */
    viewportRoot?: boolean;
    suratNomor?: number;
    suratNama?: string;
    enabled: boolean;
    /** Dipanggil (throttled) dengan posisi terjauh yang dibaca — dipakai untuk last_read. */
    onLastRead?: (suratNomor: number, suratNama: string, ayatNomor: number) => void;
}

/**
 * Auto-tracking bacaan:
 * - IntersectionObserver: ayat terhitung dibaca setelah terlihat ~2,5 dtk.
 * - trackAyat(): dipanggil manual saat audio ayat diputar.
 * Data di-batch lalu dikirim via RPC log_reading (streak) + advance_khatam (progres).
 * No-op untuk guest.
 */
export function useReadingTracker({
    containerRef,
    viewportRoot = false,
    suratNomor,
    suratNama,
    enabled,
    onLastRead,
}: UseReadingTrackerOptions) {
    const { user } = useAuth();
    const queryClient = useQueryClient();

    // Refs agar observer tidak perlu dibuat ulang tiap render
    const seenRef = useRef<Set<string>>(new Set());
    const pendingRef = useRef(0);
    const khatamPosRef = useRef<number | null>(null); // posisi server (cache)
    const khatamCandidateRef = useRef<number | null>(null);
    const furthestRef = useRef<{ surat: number; ayat: number } | null>(null);
    const lastReadTimerRef = useRef<number | null>(null);
    const metaRef = useRef({ suratNomor, suratNama, onLastRead, userId: user?.id });
    metaRef.current = { suratNomor, suratNama, onLastRead, userId: user?.id };

    // ── Ambil posisi khatam aktif sekali per login ──
    useEffect(() => {
        khatamPosRef.current = null;
        khatamCandidateRef.current = null;
        if (!user) return;
        let cancelled = false;
        supabase
            .from('khatam_target')
            .select('position')
            .is('completed_at', null)
            .limit(1)
            .maybeSingle()
            .then(({ data }) => {
                if (!cancelled && data) {
                    khatamPosRef.current = data.position;
                    khatamCandidateRef.current = data.position;
                }
            });
        return () => {
            cancelled = true;
        };
    }, [user]);

    // ── Flush batch ke server ──
    const flush = useCallback(async () => {
        const { userId } = metaRef.current;
        if (!userId) return;

        const count = pendingRef.current;
        const candidate = khatamCandidateRef.current;
        const serverPos = khatamPosRef.current;
        pendingRef.current = 0;

        try {
            if (count > 0) {
                const { error } = await supabase.rpc('log_reading', {
                    p_date: localDateStr(),
                    p_count: count,
                });
                if (error) throw error;
                queryClient.invalidateQueries({ queryKey: readingKeys.daily(userId) });
            }
            if (candidate !== null && serverPos !== null && candidate > serverPos) {
                const { error } = await supabase.rpc('advance_khatam', { p_position: candidate });
                if (error) throw error;
                khatamPosRef.current = candidate;
                queryClient.invalidateQueries({ queryKey: readingKeys.khatam(userId) });
            }
        } catch (e) {
            // Kembalikan hitungan agar dicoba lagi pada flush berikutnya
            pendingRef.current += count;
            console.error('Error flushing reading progress:', e);
        }
    }, [queryClient]);

    const flushRef = useRef(flush);
    flushRef.current = flush;

    // ── Catat satu ayat dibaca ──
    const markRead = useCallback((ayatNomor: number, source: 'view' | 'audio') => {
        const { suratNomor: surat, suratNama: nama, onLastRead: report, userId } = metaRef.current;
        if (!userId || !surat) return;

        const key = `${surat}:${ayatNomor}`;
        if (!seenRef.current.has(key)) {
            seenRef.current.add(key);
            pendingRef.current += 1;

            // Kandidat progres khatam: hanya maju & dalam toleransi gap
            const global = toGlobalAyat(surat, ayatNomor);
            const candidate = khatamCandidateRef.current;
            if (
                global !== null &&
                candidate !== null &&
                global > candidate &&
                global - candidate <= KHATAM_GAP_TOLERANCE
            ) {
                khatamCandidateRef.current = global;
            }

            if (pendingRef.current >= FLUSH_THRESHOLD) void flushRef.current();
        }

        // ── Last read: posisi terjauh dalam surah aktif, throttled ──
        if (!report || !nama) return;
        const furthest = furthestRef.current;
        const isFurther = !furthest || furthest.surat !== surat || ayatNomor > furthest.ayat;
        if (source === 'audio' || isFurther) {
            furthestRef.current = { surat, ayat: ayatNomor };
            if (source === 'audio') {
                // Audio = aksi eksplisit → update langsung (perilaku lama dipertahankan)
                if (lastReadTimerRef.current) {
                    window.clearTimeout(lastReadTimerRef.current);
                    lastReadTimerRef.current = null;
                }
                report(surat, nama, ayatNomor);
            } else if (lastReadTimerRef.current === null) {
                lastReadTimerRef.current = window.setTimeout(() => {
                    lastReadTimerRef.current = null;
                    const f = furthestRef.current;
                    const m = metaRef.current;
                    if (f && m.onLastRead && m.suratNama && f.surat === m.suratNomor) {
                        m.onLastRead(f.surat, m.suratNama, f.ayat);
                    }
                }, LAST_READ_THROTTLE_MS);
            }
        }
    }, []);

    /** Dipanggil dari handler audio per-ayat. */
    const trackAyat = useCallback(
        (ayatNomor: number) => markRead(ayatNomor, 'audio'),
        [markRead],
    );

    // ── IntersectionObserver dengan dwell time ──
    useEffect(() => {
        if (!enabled || !user || !suratNomor) return;
        const container = containerRef.current;
        if (!container) return;

        const timers = new Map<Element, number>();
        const observer = new IntersectionObserver(
            (entries) => {
                for (const entry of entries) {
                    const existing = timers.get(entry.target);
                    if (isVisibleEnough(entry)) {
                        if (existing) continue;
                        const num = Number(
                            (entry.target as HTMLElement).dataset.ayatNumber,
                        );
                        if (!Number.isFinite(num)) continue;
                        timers.set(
                            entry.target,
                            window.setTimeout(() => {
                                timers.delete(entry.target);
                                markRead(num, 'view');
                            }, DWELL_MS),
                        );
                    } else if (existing) {
                        window.clearTimeout(existing);
                        timers.delete(entry.target);
                    }
                }
            },
            { root: viewportRoot ? null : container, threshold: VISIBILITY_THRESHOLDS },
        );

        container
            .querySelectorAll('[data-ayat-number]')
            .forEach((el) => observer.observe(el));

        return () => {
            timers.forEach((t) => window.clearTimeout(t));
            observer.disconnect();
        };
    }, [enabled, user, suratNomor, containerRef, viewportRoot, markRead]);

    // ── Flush berkala + saat tab disembunyikan + saat unmount ──
    useEffect(() => {
        if (!user) return;
        const interval = window.setInterval(() => {
            if (pendingRef.current > 0) void flushRef.current();
        }, FLUSH_INTERVAL_MS);
        const onHidden = () => {
            if (document.visibilityState === 'hidden') void flushRef.current();
        };
        document.addEventListener('visibilitychange', onHidden);
        return () => {
            window.clearInterval(interval);
            document.removeEventListener('visibilitychange', onHidden);
            if (lastReadTimerRef.current) window.clearTimeout(lastReadTimerRef.current);
            void flushRef.current();
        };
    }, [user]);

    return { trackAyat };
}
