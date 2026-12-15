import React, { useState, useRef, useEffect, useLayoutEffect, useCallback, useMemo } from 'react';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import {
  AArrowDown, AArrowUp, ArrowLeft, BookOpenText, ChevronDown, ChevronLeft, ChevronRight,
  Contrast, FastForward, Hand, Moon, Pause, Play, ScrollText, Settings2, Square, Sun, X,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { Switch } from '@/components/ui/switch';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import {
  useSurahList,
  useSurahDetail,
  useQariList,
  useTafsirAyat,
  useSurahNavigation,
  useAudioUrls,
} from '@/hooks/useQuran';
import { useBookmarks } from '@/hooks/useBookmarks';
import { useLastRead } from '@/hooks/useLastRead';
import { useReadingTracker } from '@/hooks/useReadingTracker';
import { useAyatAudio } from '@/hooks/useAyatAudio';
import { quranMediaTrack, useMediaSession } from '@/hooks/useMediaSession';
import { MemorizePanel } from '@/components/quran/MemorizePanel';
import { DEFAULT_MEMORIZE, progressLabel, type MemorizeSettings } from '@/lib/memorize';
import { useHandGesture, type HandCommand } from '@/hooks/useHandGesture';
import { useIsMobile } from '@/hooks/use-mobile';

import SmartReaderOverlay from '@/components/SmartReaderOverlay';
import { HandPointer } from '@/components/HandPointer';
import SmartModeOnboarding from '@/components/SmartModeOnboarding';
import SearchWidget from '@/components/SearchWidget';
import { useSmartReader } from '@/providers/SmartReaderHooks';
import SurahSidebar from '@/components/SurahSidebar';
import { AyatCard } from '@/components/quran/AyatCard';
import { juzStartingAt, surahJuzRange } from '@/utils/quranMeta';
import type { AyatText } from '@/components/quran/AyatCard';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';
import {
  AUDIO_SPEEDS,
  READER_FONT_SIZES,
  READER_THEMES,
  READER_THEME_CLASS,
  READER_THEME_LABEL,
  applyAudioSpeed,
  audioSpeedLabel,
  loadAudioSpeed,
  loadAutoContinue,
  loadFontSize,
  loadMemorizePrefs,
  loadReaderTheme,
  loadSimpleMode,
  nextReaderTheme,
  saveAudioSpeed,
  saveAutoContinue,
  saveFontSize,
  saveMemorizePrefs,
  saveReaderTheme,
  saveSimpleMode,
  simpleFontSize,
} from '@/lib/readerSettings';
import { currentAyat, saveLocalLastRead } from '@/lib/localLastRead';
import type { ReaderFontSize, ReaderTheme } from '@/lib/readerSettings';

const scrollSpeeds = { slow: 80, medium: 40, fast: 20 };
type ScrollSpeed = keyof typeof scrollSpeeds;
const SCROLL_SPEED_ORDER: ScrollSpeed[] = ['slow', 'medium', 'fast'];
const SCROLL_SPEED_LABEL: Record<ScrollSpeed, string> = { slow: 'Lambat', medium: 'Sedang', fast: 'Cepat' };

/** Tinggi bilah lengket di atas daftar ayat; ayat di baliknya tidak dihitung "terlihat". */
const STICKY_BAR_OFFSET = 64;
/** Tinggi header imersif di dalam kontainer gulir Smart Mode. */
const SMART_HEADER_OFFSET = 48;

/**
 * Posisi baca: ayat teratas yang terlihat, dan bagian mana darinya yang ada di garis baca.
 * Dipakai untuk mengembalikan posisi setelah tata letak berubah (ukuran huruf, Smart Mode).
 */
interface ReadingAnchor {
  el: HTMLElement;
  /** Untuk ayat yang awalnya sudah lewat di atas garis baca: pecahan tinggi ayat di garis itu. */
  ratio: number | null;
  /** Untuk ayat yang awalnya masih di bawah garis baca: jaraknya dari garis itu. */
  offset: number;
}

/** Garis baca: tepat di bawah bilah lengket, atau di bawah header imersif saat daftar menggulung sendiri. */
const getReadingLine = (list: HTMLElement, insideContainer: boolean): number =>
  insideContainer ? list.getBoundingClientRect().top + SMART_HEADER_OFFSET : STICKY_BAR_OFFSET;

const SurahDetail: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const { toast } = useToast();

  // Data hooks
  const { surah: surahData, loading } = useSurahDetail(id);
  const { surahs: allSurahs, loading: surahsLoading } = useSurahList();
  const { qariList } = useQariList();
  const { tafsirAyat, loading: tafsirLoading, fetchTafsirAyat, reset: resetTafsir } = useTafsirAyat();
  const nomor = id ? parseInt(id) : undefined;
  const { nextSurat, prevSurat } = useSurahNavigation(nomor);
  const { getAudioFull } = useAudioUrls();
  const { isBookmarked, toggleBookmark } = useBookmarks();
  const { updateLastRead } = useLastRead();
  const { isSmartMode, setIsSmartMode } = useSmartReader();

  // Refs
  // Daftar ayat. Hanya di Smart Mode elemen ini menggulung sendiri; selain itu halaman yang menggulung.
  const ayatListRef = useRef<HTMLDivElement>(null);
  const audioRef = useRef<HTMLAudioElement>(null);
  const autoPlayTimerRef = useRef<number>();
  const tafsirContentRef = useRef<HTMLDivElement>(null);
  const progressBarRef = useRef<HTMLDivElement>(null);
  const fontAnchorRef = useRef<ReadingAnchor | null>(null);
  const modeAnchorRef = useRef<ReadingAnchor | null>(null);

  // Auto-tracking bacaan (streak, khatam, last-read saat scroll)
  const { trackAyat } = useReadingTracker({
    containerRef: ayatListRef,
    viewportRoot: !isSmartMode,
    suratNomor: surahData?.nomor,
    suratNama: surahData?.namaLatin,
    enabled: !loading && !!surahData,
    onLastRead: updateLastRead,
  });

  // UI State
  const [isPlayingFull, setIsPlayingFull] = useState(false);
  const isPlayingFullRef = useRef(false);
  // Tampilan sederhana (tombol besar, pilihan sedikit); huruf Arab minimal "lg" di sana.
  const [simpleMode, setSimpleMode] = useState(loadSimpleMode);
  const [fontSize, setFontSize] = useState<ReaderFontSize>(() =>
    loadSimpleMode() ? simpleFontSize(loadFontSize()) : loadFontSize()
  );
  const [readerTheme, setReaderTheme] = useState<ReaderTheme>(loadReaderTheme);
  const [isMuted] = useState(false);
  const [autoScroll, setAutoScroll] = useState(false);
  const [scrollSpeed, setScrollSpeed] = useState<ScrollSpeed>('medium');
  const [autoContinue, setAutoContinue] = useState(loadAutoContinue);
  const [audioSpeed, setAudioSpeed] = useState(loadAudioSpeed);
  const [memorize, setMemorize] = useState<MemorizeSettings>(() => ({ ...DEFAULT_MEMORIZE, ...loadMemorizePrefs() }));
  const [highlightedAyat, setHighlightedAyat] = useState<number | null>(null);
  const [showTransliteration, setShowTransliteration] = useState(true);
  const [showTranslation, setShowTranslation] = useState(true);
  const [selectedQari, setSelectedQari] = useState<string>('05'); // Default: Misyari Rasyid

  // Audio per ayat. Ayat yang diputar ikut dicatat sebagai dibaca (+ update last read).
  const { playingAyat, progress: ayatProgress, toggle: toggleAyatAudio, halt: haltAyatAudio } = useAyatAudio({
    surahNumber: nomor,
    ayatCount: surahData?.jumlahAyat,
    qariId: selectedQari,
    autoContinue,
    onAyatStarted: trackAyat,
    memorize,
    speed: audioSpeed,
  });
  const [tafsirModalOpen, setTafsirModalOpen] = useState(false);
  const [tafsirModalAyat, setTafsirModalAyat] = useState<number | null>(null);
  const [smartOnboardingOpen, setSmartOnboardingOpen] = useState(false);
  const isMobile = useIsMobile();

  // Qari map for display
  const qariMap = useMemo(() => {
    const map: Record<string, string> = {
      '01': 'Abdullah Al-Juhany',
      '02': 'Abdul Muhsin Al-Qasim',
      '03': 'Abdurrahman as-Sudais',
      '04': 'Ibrahim Al-Dossari',
      '05': 'Misyari Rasyid Al-Afasi',
    };
    qariList.forEach((q) => {
      map[q.id] = q.name;
    });
    return map;
  }, [qariList]);

  // ─── Simpan pengaturan baca ───
  useEffect(() => {
    saveFontSize(fontSize);
  }, [fontSize]);
  useEffect(() => {
    saveSimpleMode(simpleMode);
    if (simpleMode) setFontSize((current) => simpleFontSize(current));
  }, [simpleMode]);
  useEffect(() => {
    saveAutoContinue(autoContinue);
  }, [autoContinue]);
  useEffect(() => {
    saveReaderTheme(readerTheme);
  }, [readerTheme]);
  useEffect(() => {
    saveMemorizePrefs(memorize);
  }, [memorize]);
  useEffect(() => {
    saveAudioSpeed(audioSpeed);
    // Audio satu surat yang sedang berbunyi ikut berubah kecepatannya.
    if (audioRef.current) applyAudioSpeed(audioRef.current, audioSpeed);
  }, [audioSpeed]);

  // ─── "Lanjutkan bacaan" di perangkat ini (untuk semua orang, juga tanpa akun) ───
  // Ayat yang sedang dibaca disimpan setelah gulir berhenti sebentar.
  useEffect(() => {
    if (!surahData || !nomor) return;
    let timer: number | undefined;
    const record = () => {
      const cards = [...document.querySelectorAll<HTMLElement>('[data-ayat-number]')].map((el) => ({
        ayat: Number(el.dataset.ayatNumber),
        bottom: el.getBoundingClientRect().bottom,
      }));
      const ayat = currentAyat(cards, 96); // garis baca: sedikit di bawah bilah atas
      if (ayat) saveLocalLastRead({ surah: nomor, ayat, surahName: surahData.namaLatin });
    };
    const onScroll = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(record, 800);
    };
    document.addEventListener('scroll', onScroll, { capture: true, passive: true });
    timer = window.setTimeout(record, 1500); // dibuka tanpa digulir: surat ini tetap diingat
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('scroll', onScroll, { capture: true });
    };
  }, [surahData, nomor]);
  // Rentang ayat milik surat yang sedang dibuka; pindah surat berarti mulai tanpa rentang.
  useEffect(() => {
    setMemorize((current) => (current.range ? { ...current, range: null, rangeRepeat: 1 } : current));
  }, [nomor]);

  // ─── Posisi gulir ───
  /** `insideContainer`: true saat Smart Mode, yaitu ketika daftar ayat menggulung sendiri. */
  const captureAnchor = useCallback((insideContainer: boolean): ReadingAnchor | null => {
    const list = ayatListRef.current;
    if (!list) return null;
    const line = getReadingLine(list, insideContainer);
    // Ayat yang tinggal menyisakan beberapa piksel di tepi atas tidak dianggap sedang dibaca.
    const el = Array.from(list.querySelectorAll<HTMLElement>('[data-ayat-number]')).find(
      (item) => item.getBoundingClientRect().bottom > line + 24
    );
    if (!el) return null;
    const rect = el.getBoundingClientRect();
    return rect.top < line && rect.height > 0
      ? { el, ratio: (line - rect.top) / rect.height, offset: 0 }
      : { el, ratio: null, offset: rect.top - line };
  }, []);

  const restoreAnchor = useCallback((anchor: ReadingAnchor | null, insideContainer: boolean) => {
    const list = ayatListRef.current;
    if (!anchor || !list || !anchor.el.isConnected) return;
    const line = getReadingLine(list, insideContainer);
    const rect = anchor.el.getBoundingClientRect();
    const targetTop = anchor.ratio === null ? line + anchor.offset : line - anchor.ratio * rect.height;
    const delta = rect.top - targetTop;
    if (Math.abs(delta) < 1) return;
    (insideContainer ? list : window).scrollBy({ top: delta, behavior: 'instant' });
  }, []);

  const scrollAyatIntoView = useCallback((ayatNumber: number, behavior: ScrollBehavior) => {
    const el = document.getElementById(`ayat-${ayatNumber}`);
    if (!el) return;
    // Ayat yang lebih tinggi dari layar digulir ke awalnya; kalau dipusatkan, awalnya tidak terlihat.
    const isTall = el.getBoundingClientRect().height > window.innerHeight * 0.7;
    el.scrollIntoView({ behavior, block: isTall ? 'start' : 'center' });
  }, []);

  // ─── Scroll progress (bilah tipis di bawah bilah atas) ───
  // Lebarnya diubah langsung lewat ref: menyimpan progres di state akan merender ulang
  // seluruh daftar ayat pada setiap frame gulir.
  useEffect(() => {
    if (isSmartMode || !surahData) return;
    let frame = 0;
    const update = () => {
      frame = 0;
      const list = ayatListRef.current;
      const bar = progressBarRef.current;
      if (!list || !bar) return;
      const rect = list.getBoundingClientRect();
      const total = rect.height - window.innerHeight;
      const progress = total > 0
        ? Math.min(1, Math.max(0, -rect.top / total))
        : rect.bottom <= window.innerHeight ? 1 : 0;
      bar.style.transform = `scaleX(${progress})`;
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    return () => {
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
      if (frame) cancelAnimationFrame(frame);
    };
  }, [isSmartMode, surahData]);

  // ─── Auto scroll ───
  useEffect(() => {
    if (!autoScroll) return;
    const container = ayatListRef.current;
    if (!container) return;
    let timer: number;
    const step = () => {
      if (isSmartMode) {
        if (container.scrollTop + container.clientHeight >= container.scrollHeight - 1) {
          setAutoScroll(false);
          return;
        }
        container.scrollTop += 1;
      } else {
        // Berhenti di akhir daftar ayat, bukan di akhir halaman (footer).
        if (container.getBoundingClientRect().bottom <= window.innerHeight) {
          setAutoScroll(false);
          return;
        }
        window.scrollBy(0, 1);
      }
      timer = window.setTimeout(step, scrollSpeeds[scrollSpeed]);
    };
    timer = window.setTimeout(step, scrollSpeeds[scrollSpeed]);
    return () => clearTimeout(timer);
  }, [autoScroll, scrollSpeed, isSmartMode]);

  // ─── Audio: Per Ayat ───
  /** Putar ayat; bila ayat itu sedang diputar, jeda. Setelah selesai lanjut ke ayat berikutnya. */
  const playAyat = useCallback((ayatNumber: number) => {
    if (!surahData || !nomor) return;

    // ─── Validate ayat number range ───
    if (ayatNumber < 1 || ayatNumber > surahData.jumlahAyat) {
      toast({
        variant: 'destructive',
        title: 'Ayat Tidak Ditemukan',
        description: `Surat ${surahData.namaLatin} hanya memiliki ${surahData.jumlahAyat} ayat. Ayat ${ayatNumber} tidak tersedia.`,
      });
      return;
    }

    // Stop full surah
    if (audioRef.current && isPlayingFullRef.current) {
      audioRef.current.pause();
      setIsPlayingFull(false);
      isPlayingFullRef.current = false;
    }

    toggleAyatAudio(ayatNumber);
  }, [surahData, nomor, toggleAyatAudio, toast]);

  const playAyatRef = useRef(playAyat);
  useEffect(() => { playAyatRef.current = playAyat; }, [playAyat]);

  /** Mode hafalan: mulai dari awal rentang (atau ayat 1), juga bila ayat itu sedang diputar. */
  const startMemorize = useCallback(() => {
    const from = memorize.range?.from ?? 1;
    if (playingAyat === from) haltAyatAudio();
    playAyat(from);
  }, [memorize.range, playingAyat, haltAyatAudio, playAyat]);

  // ─── Audio: Full Surah ───
  const playFullSurah = useCallback(async () => {
    if (!surahData || !nomor) return;

    // Use ref to avoid stale closure when called from gesture handler
    if (audioRef.current && isPlayingFullRef.current) {
      audioRef.current.pause();
      setIsPlayingFull(false);
      isPlayingFullRef.current = false;
      return;
    }

    try {
      const url = await getAudioFull(nomor, selectedQari);
      if (url && audioRef.current) {
        const audio = audioRef.current;
        // Dijeda di tengah surat yang sama: lanjutkan dari posisi itu, jangan mulai dari awal.
        const resumable = audio.src === url && !audio.ended && audio.currentTime > 0;
        if (!resumable) audio.src = url;
        applyAudioSpeed(audio, audioSpeed);
        audio.play().catch(console.error);
        setIsPlayingFull(true);
        isPlayingFullRef.current = true;
        haltAyatAudio();
      }
    } catch (e) {
      console.error('Error playing full surah:', e);
    }
  }, [surahData, nomor, selectedQari, getAudioFull, haltAyatAudio, audioSpeed]);

  // ─── Stop all audio ───
  const stopAllAudio = useCallback(() => {
    if (audioRef.current) {
      audioRef.current.pause();
      setIsPlayingFull(false);
      isPlayingFullRef.current = false;
    }
    haltAyatAudio();
    setAutoScroll(false);
  }, [haltAyatAudio]);

  // Pindah surat atau meninggalkan halaman: audio surat sebelumnya tidak boleh terus berjalan.
  useEffect(() => {
    return () => {
      window.clearTimeout(autoPlayTimerRef.current);
      stopAllAudio();
    };
  }, [nomor, stopAllAudio]);

  // ─── Auto-scroll to playing ayat ───
  useEffect(() => {
    if (playingAyat !== null) scrollAyatIntoView(playingAyat, 'smooth');
  }, [playingAyat, scrollAyatIntoView]);

  // ─── Auto-play from navigation state ───
  const lastProcessedState = useRef<unknown>(null);
  useEffect(() => {
    if (loading || !surahData || !location.state) return;
    if (location.state === lastProcessedState.current) return;
    const state = location.state as { autoPlayAyat?: number };
    const autoPlayAyat = state?.autoPlayAyat;
    if (autoPlayAyat) {
      lastProcessedState.current = location.state;
      autoPlayTimerRef.current = window.setTimeout(() => {
        playAyatRef.current(autoPlayAyat);
        scrollAyatIntoView(autoPlayAyat, 'smooth');
        window.history.replaceState({}, document.title);
      }, 1000);
    }
  }, [loading, surahData, location.state, scrollAyatIntoView]);

  // ─── Tautan #ayat-N (tombol Bagikan, halaman Bookmark) ───
  useEffect(() => {
    if (loading || !surahData) return;
    const match = /^#ayat-(\d+)$/.exec(location.hash);
    if (!match) return;
    const ayatNumber = Number(match[1]);
    scrollAyatIntoView(ayatNumber, 'auto');
    setHighlightedAyat(ayatNumber);
    const timer = window.setTimeout(() => setHighlightedAyat(null), 3000);
    return () => window.clearTimeout(timer);
  }, [loading, surahData, location.hash, scrollAyatIntoView]);

  // ─── Tafsir modal ───
  const openTafsir = useCallback(async (ayatNomor: number) => {
    if (!nomor) return;
    setTafsirModalAyat(ayatNomor);
    setTafsirModalOpen(true);
    await fetchTafsirAyat(nomor, ayatNomor);
  }, [nomor, fetchTafsirAyat]);

  const closeTafsir = useCallback(() => {
    setTafsirModalOpen(false);
    setTafsirModalAyat(null);
    resetTafsir();
  }, [resetTafsir]);

  // ─── Copy text ───
  const copyAyat = useCallback((ayat: AyatText) => {
    const text = `${ayat.teksArab}\n\n${ayat.teksLatin}\n\n${ayat.teksIndonesia}\n\n— ${surahData?.namaLatin} : ${ayat.nomorAyat}`;
    navigator.clipboard.writeText(text).then(() => {
      toast({ title: 'Berhasil Disalin', description: 'Teks ayat telah disalin ke clipboard.' });
    }).catch(() => {
      toast({ variant: 'destructive', title: 'Gagal', description: 'Gagal menyalin teks.' });
    });
  }, [surahData, toast]);

  // ─── Share ───
  const shareAyat = useCallback((ayat: AyatText) => {
    const url = `${window.location.origin}/qiraati/surat/${nomor}#ayat-${ayat.nomorAyat}`;
    const text = `${surahData?.namaLatin} Ayat ${ayat.nomorAyat}\n\n${ayat.teksArab}\n\n${ayat.teksIndonesia}`;

    if (navigator.share) {
      navigator.share({ title: `${surahData?.namaLatin} Ayat ${ayat.nomorAyat}`, text, url }).catch(() => { });
    } else {
      navigator.clipboard.writeText(`${text}\n\n${url}`).then(() => {
        toast({ title: 'Link Disalin', description: 'Link ayat telah disalin ke clipboard.' });
      }).catch(() => { });
    }
  }, [nomor, surahData, toast]);

  const handleToggleBookmark = useCallback((ayat: AyatText) => {
    if (!surahData) return;
    toggleBookmark(surahData.nomor, surahData.namaLatin, ayat.nomorAyat, ayat.teksArab);
  }, [surahData, toggleBookmark]);

  // ─── Font size ───
  // Bagian yang sedang dibaca tetap di tempatnya saat ukuran huruf berubah.
  const changeFontSize = useCallback((step: -1 | 1) => {
    fontAnchorRef.current = captureAnchor(false);
    setFontSize((current) => {
      const next = READER_FONT_SIZES[READER_FONT_SIZES.indexOf(current) + step] ?? current;
      return simpleMode ? simpleFontSize(next) : next;
    });
  }, [captureAnchor, simpleMode]);

  useLayoutEffect(() => {
    const anchor = fontAnchorRef.current;
    fontAnchorRef.current = null;
    restoreAnchor(anchor, false);
  }, [fontSize, restoreAnchor]);

  const cycleScrollSpeed = useCallback(() => {
    setScrollSpeed((current) => SCROLL_SPEED_ORDER[(SCROLL_SPEED_ORDER.indexOf(current) + 1) % SCROLL_SPEED_ORDER.length]);
  }, []);

  const goToSurah = useCallback((target: number) => {
    stopAllAudio();
    navigate(`/qiraati/surat/${target}`);
    // Smart Mode menggulung di dalam kontainer; gulir halaman dikembalikan ke atas oleh Layout.
    if (ayatListRef.current) ayatListRef.current.scrollTop = 0;
  }, [navigate, stopAllAudio]);

  // ─── Smart Reader (gestur tangan, layar lebar) ───

  // Smart Mode memindahkan gulir dari halaman ke kontainer daftar ayat (dan sebaliknya),
  // jadi posisi baca dicatat dulu lalu dikembalikan setelah tata letak berubah.
  const switchSmartMode = useCallback((on: boolean) => {
    modeAnchorRef.current = captureAnchor(isSmartMode);
    setIsSmartMode(on);
  }, [captureAnchor, isSmartMode, setIsSmartMode]);

  useLayoutEffect(() => {
    const anchor = modeAnchorRef.current;
    modeAnchorRef.current = null;
    if (!anchor) return;
    // Di Smart Mode halaman sendiri tidak digulir: kontrol di atas, daftar ayat di bawahnya.
    if (isSmartMode) window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    restoreAnchor(anchor, isSmartMode);
  }, [isSmartMode, restoreAnchor]);

  // Ref to always hold the latest playFullSurah (the gesture callback is created once).
  const playFullSurahRef = useRef(playFullSurah);
  useEffect(() => { playFullSurahRef.current = playFullSurah; }, [playFullSurah]);

  const handleCommand = useCallback((command: HandCommand) => {
    // Thumbs-up: play or pause the whole surah.
    if (command === 'Thumb_Up') playFullSurahRef.current();
  }, []);

  const {
    videoRef: handVideoRef,
    canvasRef: handCanvasRef,
    isReady: isHandReady,
    error: handError,
    pointerStore: handPointerStore,
    pinchRatioStore,
    gesture: currentGesture,
    isPinching,
    isGrabbing,
    isHandDetected,
  } = useHandGesture({
    enabled: isSmartMode,
    onCommand: handleCommand,
    scrollTargetRef: tafsirModalOpen ? tafsirContentRef : ayatListRef,
  });

  const isAudioActive = isPlayingFull || playingAyat !== null;

  // ─── Layar kunci HP (Media Session) ───
  // Audio terakhir yang diputar di surat ini, supaya layar kunci tetap menampilkannya saat dijeda
  // dan tombol putar di sana bisa melanjutkannya.
  const [lastAudio, setLastAudio] = useState<{ kind: 'ayat'; ayat: number } | { kind: 'full' } | null>(null);
  useEffect(() => {
    if (playingAyat !== null) setLastAudio({ kind: 'ayat', ayat: playingAyat });
  }, [playingAyat]);
  useEffect(() => {
    if (isPlayingFull) setLastAudio({ kind: 'full' });
  }, [isPlayingFull]);
  useEffect(() => {
    setLastAudio(null);
  }, [nomor]);

  const mediaIsFull = isPlayingFull || (playingAyat === null && lastAudio?.kind === 'full');
  const mediaAyat = mediaIsFull ? null : playingAyat ?? (lastAudio?.kind === 'ayat' ? lastAudio.ayat : null);
  const mediaTrack =
    surahData && (isAudioActive || lastAudio)
      ? quranMediaTrack({
          surahName: surahData.namaLatin,
          ayat: mediaAyat,
          ayatCount: surahData.jumlahAyat,
          qariName: qariMap[selectedQari],
        })
      : null;

  const pauseAudio = useCallback(() => {
    if (audioRef.current && isPlayingFullRef.current) {
      audioRef.current.pause();
      setIsPlayingFull(false);
      isPlayingFullRef.current = false;
    }
    haltAyatAudio();
  }, [haltAyatAudio]);

  useMediaSession(mediaTrack, isAudioActive ? 'playing' : lastAudio ? 'paused' : 'none', {
    play: () => {
      if (isAudioActive) return;
      if (lastAudio?.kind === 'full') void playFullSurahRef.current();
      else if (lastAudio?.kind === 'ayat') playAyatRef.current(lastAudio.ayat);
    },
    pause: pauseAudio,
    stop: () => {
      stopAllAudio();
      setLastAudio(null);
    },
    nexttrack:
      mediaAyat !== null && surahData && mediaAyat < surahData.jumlahAyat
        ? () => playAyatRef.current(mediaAyat + 1)
        : null,
    previoustrack: mediaAyat !== null && mediaAyat > 1 ? () => playAyatRef.current(mediaAyat - 1) : null,
  });

  return (
    <div className={cn('flex bg-background text-foreground', !isSmartMode && 'min-h-screen', READER_THEME_CLASS[readerTheme])}>
      {/* Sidebar (desktop only) — hidden in Smart Mode */}
      {!isSmartMode && <SurahSidebar surahs={allSurahs} currentNomor={nomor} loading={surahsLoading} />}

      {/* Main Content */}
      <div className="flex-1 min-w-0">
        {/* Bilah atas: kembali, nama surat, ukuran huruf — hidden in Smart Mode */}
        {!isSmartMode && (
          <div className="sticky top-0 z-10 border-b border-border/30 bg-background/95 backdrop-blur-sm">
            <div className="flex h-14 items-center gap-1 px-1 sm:gap-2 sm:px-4">
              <Button
                variant="ghost"
                className="h-11 shrink-0 px-3 hover:bg-secondary hover:text-foreground [&_svg]:size-5"
                onClick={() => navigate('/qiraati')}
                aria-label="Kembali ke daftar surat"
              >
                <ArrowLeft aria-hidden="true" />
                <span className="hidden sm:inline">Daftar Surat</span>
              </Button>
              <p className="min-w-0 flex-1 truncate text-base font-semibold text-foreground">
                {surahData ? `${surahData.nomor}. ${surahData.namaLatin}` : ''}
              </p>
              <Button
                variant="ghost"
                size="icon"
                className="h-11 w-11 shrink-0 hover:bg-secondary hover:text-foreground [&_svg]:size-5"
                onClick={() => setReaderTheme(nextReaderTheme)}
                aria-label={`Tema baca: ${READER_THEME_LABEL[readerTheme]}. Ketuk untuk tema ${READER_THEME_LABEL[nextReaderTheme(readerTheme)].toLowerCase()}.`}
                title={`Tema baca: ${READER_THEME_LABEL[readerTheme]}`}
              >
                {readerTheme === 'dark' ? <Moon aria-hidden="true" /> : readerTheme === 'light' ? <Sun aria-hidden="true" /> : <Contrast aria-hidden="true" />}
              </Button>
              <div role="group" aria-label="Ukuran huruf" className="flex shrink-0 items-center">
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-11 w-11 hover:bg-secondary hover:text-foreground [&_svg]:size-5"
                  onClick={() => changeFontSize(-1)}
                  disabled={fontSize === (simpleMode ? 'lg' : READER_FONT_SIZES[0])}
                  aria-label="Perkecil huruf"
                  title="Perkecil huruf"
                >
                  <AArrowDown aria-hidden="true" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-11 w-11 hover:bg-secondary hover:text-foreground [&_svg]:size-5"
                  onClick={() => changeFontSize(1)}
                  disabled={fontSize === READER_FONT_SIZES[READER_FONT_SIZES.length - 1]}
                  aria-label="Perbesar huruf"
                  title="Perbesar huruf"
                >
                  <AArrowUp aria-hidden="true" />
                </Button>
              </div>
            </div>
            {/* Progres baca surat ini */}
            <div aria-hidden="true" className="h-0.5 bg-border/30">
              <div ref={progressBarRef} className="h-full origin-left scale-x-0 bg-primary" />
            </div>
          </div>
        )}

        {loading ? (
          <div role="status" aria-busy="true" aria-label="Memuat surat" className="space-y-4 p-3 sm:p-4 md:p-6">
            <div className="rounded-xl border border-border/30 bg-card p-6">
              <Skeleton className="h-8 w-48 mb-2" />
              <Skeleton className="h-5 w-32" />
            </div>
            {Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="rounded-xl border border-border/30 bg-card p-6 space-y-4">
                <Skeleton className="h-12 w-full" />
                <Skeleton className="h-5 w-3/4" />
              </div>
            ))}
          </div>
        ) : surahData ? (
          <div className={isSmartMode ? '' : 'space-y-4 p-3 sm:p-4 md:p-6'}>
            {/* ── Surah Header — hidden in Smart Mode ── */}
            {!isSmartMode && (
              <div className="rounded-xl border border-border/30 bg-card p-4 md:p-6">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border-2 border-primary">
                      <span className="text-sm font-bold text-primary">{surahData.nomor}</span>
                    </div>
                    <div className="min-w-0">
                      <h1 className="text-xl md:text-2xl font-bold text-foreground">
                        {surahData.namaLatin}
                        <span className="text-muted-foreground font-normal text-base ml-2">• {surahData.arti}</span>
                      </h1>
                      <p className="text-sm text-muted-foreground">
                        {surahData.tempatTurun} • {surahData.jumlahAyat} Ayat
                        {(() => {
                          const range = surahJuzRange(surahData.nomor);
                          if (!range) return null;
                          return ` • Juz ${range[0] === range[1] ? range[0] : `${range[0]}–${range[1]}`}`;
                        })()}
                      </p>
                    </div>
                  </div>
                  <span className="shrink-0 font-arabic text-2xl leading-none text-primary md:text-3xl" lang="ar" dir="rtl">
                    {surahData.nama}
                  </span>
                </div>
              </div>
            )}

            {/* ── Tampilan sederhana: satu tombol besar untuk mendengarkan ── */}
            {simpleMode && !isSmartMode && (
              <Button size="lg" className="h-auto min-h-14 w-full gap-3 whitespace-normal py-3 text-lg" onClick={playFullSurah}>
                {isPlayingFull ? <Pause className="!size-6" aria-hidden="true" /> : <Play className="!size-6" aria-hidden="true" />}
                {isPlayingFull ? 'Jeda murattal' : 'Dengarkan surat ini'}
              </Button>
            )}

            {/* ── Controls Bar (not in the simple view) ── */}
            {(!simpleMode || isSmartMode) && (
              <div data-hand-controls="true" className={`rounded-xl border border-border/30 bg-card px-3 py-2 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 md:gap-x-4 text-sm ${isSmartMode ? 'sticky top-0 z-50 shadow-lg backdrop-blur-sm bg-card/95 mx-auto max-w-fit' : ''}`}>

                {/* Prev Surah */}
                {prevSurat && (
                  <Button
                    variant="ghost"
                    size="sm"
                    className="flex h-10 gap-1 text-muted-foreground hover:text-foreground"
                    onClick={() => goToSurah(prevSurat.nomor)}
                    aria-label={`Surat sebelumnya: ${prevSurat.namaLatin}`}
                  >
                    <ChevronLeft className="w-4 h-4" aria-hidden="true" />
                    <span className="hidden lg:inline text-xs">{prevSurat.namaLatin}</span>
                  </Button>
                )}

                {/* Qari Selector */}
                <div className="flex items-center gap-2">
                  <span className="text-muted-foreground hidden sm:inline">Qari:</span>
                  <Select value={selectedQari} onValueChange={(v) => { setSelectedQari(v); stopAllAudio(); }}>
                    <SelectTrigger aria-label="Pilih qari" className="h-10 w-[200px] text-sm md:w-[220px]">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {Object.entries(qariMap).map(([qid, name]) => (
                        <SelectItem key={qid} value={qid}>{name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="hidden md:block w-px h-6 bg-border/50" />

                {/* Transliteration Toggle */}
                <label className="flex min-h-10 items-center gap-2 cursor-pointer">
                  <span className="text-muted-foreground">Transliterasi</span>
                  <Switch checked={showTransliteration} onCheckedChange={setShowTransliteration} />
                </label>

                {/* Translation Toggle */}
                <label className="flex min-h-10 items-center gap-2 cursor-pointer">
                  <span className="text-muted-foreground">Terjemahan</span>
                  <Switch checked={showTranslation} onCheckedChange={setShowTranslation} />
                </label>

                <div className="hidden md:block w-px h-6 bg-border/50" />

                {/* Play Full */}
                <Button variant="ghost" size="sm" onClick={playFullSurah} className="h-10 text-primary hover:text-primary/80">
                  {isPlayingFull ? <Pause className="w-4 h-4 mr-1" aria-hidden="true" /> : <Play className="w-4 h-4 mr-1" aria-hidden="true" />}
                  {isPlayingFull ? 'Jeda Murattal' : 'Putar Satu Surat'}
                </Button>

                {/* Next Surah */}
                {nextSurat && (
                  <Button
                    variant="ghost"
                    size="sm"
                    className="flex h-10 gap-1 text-muted-foreground hover:text-foreground"
                    onClick={() => goToSurah(nextSurat.nomor)}
                    aria-label={`Surat berikutnya: ${nextSurat.namaLatin}`}
                  >
                    <span className="hidden lg:inline text-xs">{nextSurat.namaLatin}</span>
                    <ChevronRight className="w-4 h-4" aria-hidden="true" />
                  </Button>
                )}
              </div>
            )}

            {/* ── Pengaturan baca — hidden in Smart Mode ── */}
            {!isSmartMode && (
              <details className="group rounded-xl border border-border/30 bg-card">
                <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 px-4 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground [&::-webkit-details-marker]:hidden">
                  <Settings2 className="h-4 w-4" aria-hidden="true" />
                  Pengaturan Baca
                  <ChevronDown className="ml-auto h-4 w-4 transition-transform group-open:rotate-180" aria-hidden="true" />
                </summary>
                <div className="space-y-3 px-4 pb-4 pt-1">
                  {/* Tampilan sederhana */}
                  <label className="flex min-h-10 cursor-pointer items-center justify-between gap-3">
                    <span className="text-sm text-muted-foreground">Tampilan sederhana (tombol besar, huruf besar)</span>
                    <Switch checked={simpleMode} onCheckedChange={setSimpleMode} />
                  </label>
                  {/* Tema baca */}
                  <div role="group" aria-label="Tema baca" className="flex flex-wrap items-center gap-3">
                    <span className="min-w-[7.5rem] text-sm text-muted-foreground">Tema baca</span>
                    {READER_THEMES.map((theme) => (
                      <Button
                        key={theme}
                        size="sm"
                        className="h-10"
                        variant={readerTheme === theme ? 'default' : 'outline'}
                        aria-pressed={readerTheme === theme}
                        onClick={() => setReaderTheme(theme)}
                      >
                        {theme === 'dark' ? <Moon aria-hidden="true" /> : theme === 'light' ? <Sun aria-hidden="true" /> : <Contrast aria-hidden="true" />}
                        {READER_THEME_LABEL[theme]}
                      </Button>
                    ))}
                  </div>
                  {/* Auto Scroll */}
                  <div className="flex flex-wrap items-center gap-3">
                    <span className="min-w-[7.5rem] text-sm text-muted-foreground">Gulir otomatis</span>
                    <Button size="sm" className="h-10" variant={autoScroll ? 'default' : 'outline'} onClick={() => setAutoScroll((on) => !on)}>
                      <ScrollText aria-hidden="true" /> {autoScroll ? 'Hentikan' : 'Mulai'}
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-10"
                      onClick={cycleScrollSpeed}
                      aria-label={`Kecepatan gulir: ${SCROLL_SPEED_LABEL[scrollSpeed]}. Ketuk untuk mengubah.`}
                    >
                      <FastForward aria-hidden="true" /> {SCROLL_SPEED_LABEL[scrollSpeed]}
                    </Button>
                  </div>
                  {/* Audio lanjut otomatis */}
                  <label className="flex min-h-10 cursor-pointer items-center justify-between gap-3">
                    <span className="text-sm text-muted-foreground">Audio lanjut otomatis ke ayat berikutnya</span>
                    <Switch checked={autoContinue} onCheckedChange={setAutoContinue} />
                  </label>
                  {/* Kecepatan audio */}
                  <div role="group" aria-label="Kecepatan audio" className="flex flex-wrap items-center gap-2">
                    <span className="min-w-[7.5rem] text-sm text-muted-foreground">Kecepatan audio</span>
                    {AUDIO_SPEEDS.map((speed) => (
                      <Button
                        key={speed}
                        size="sm"
                        className="h-10"
                        variant={audioSpeed === speed ? 'default' : 'outline'}
                        aria-pressed={audioSpeed === speed}
                        onClick={() => setAudioSpeed(speed)}
                      >
                        {audioSpeedLabel(speed)}
                      </Button>
                    ))}
                  </div>
                  {surahData && (
                    <MemorizePanel
                      settings={memorize}
                      onChange={setMemorize}
                      ayatCount={surahData.jumlahAyat}
                      onStart={startMemorize}
                    />
                  )}
                </div>
              </details>
            )}

            {/* ── Ayat List ── */}
            {/* Halaman yang menggulung. Hanya di Smart Mode daftar ini menggulung sendiri setinggi layar. */}
            <div
              ref={ayatListRef}
              className={cn('space-y-3', isSmartMode && 'h-dvh overflow-y-auto scroll-smooth')}
              style={isSmartMode ? { paddingBottom: 'calc(5rem + env(safe-area-inset-bottom, 0px))' } : undefined}
            >
              {/* ── Immersive Header (Smart Mode only, inside scroll container for sticky) ── */}
              {isSmartMode && surahData && (
                <div className="sticky top-0 z-10 flex items-center justify-between bg-background/90 backdrop-blur-md border-b border-border/20 px-4 py-2">
                  <div className="flex items-center gap-2">
                    <div className="w-7 h-7 rounded-full border-2 border-primary flex items-center justify-center">
                      <span className="text-[10px] font-bold text-primary">{surahData.nomor}</span>
                    </div>
                    <span className="text-sm font-semibold text-foreground">{surahData.namaLatin}</span>
                    <span className="text-xs text-muted-foreground">• {surahData.jumlahAyat} Ayat</span>
                  </div>
                  <span className="font-arabic text-lg text-primary">{surahData.nama}</span>
                </div>
              )}
              {surahData.ayat.map((ayat) => {
                const juz = juzStartingAt(surahData.nomor, ayat.nomorAyat);
                return (
                  <React.Fragment key={ayat.nomorAyat}>
                    {juz !== null && (
                      <div role="separator" aria-label={`Awal juz ${juz}`} className="flex items-center gap-3 py-1 text-primary">
                        <span className="h-px flex-1 bg-primary/30" aria-hidden="true" />
                        <span className="rounded-full border border-primary/40 bg-primary/10 px-3 py-1 text-sm font-semibold">
                          Juz {juz}
                        </span>
                        <span className="h-px flex-1 bg-primary/30" aria-hidden="true" />
                      </div>
                    )}
                    <AyatCard
                      ayat={ayat}
                      surahNumber={surahData.nomor}
                      isPlaying={playingAyat === ayat.nomorAyat}
                      isBookmarked={isBookmarked(surahData.nomor, ayat.nomorAyat)}
                      isHighlighted={highlightedAyat === ayat.nomorAyat}
                      fontSize={fontSize}
                      centered={isSmartMode}
                      simple={simpleMode && !isSmartMode}
                      showTransliteration={showTransliteration}
                      showTranslation={showTranslation}
                      onPlay={playAyat}
                      onToggleBookmark={handleToggleBookmark}
                      onTafsir={openTafsir}
                      onCopy={copyAyat}
                      onShare={shareAyat}
                    />
                  </React.Fragment>
                );
              })}
            </div>

            {/* ── Next/Prev Navigation ── */}
            <nav aria-label="Surat sebelumnya dan berikutnya" className="flex items-center justify-between gap-3 pt-4">
              {prevSurat ? (
                <Button
                  variant="outline"
                  onClick={() => goToSurah(prevSurat.nomor)}
                  className="h-12 min-w-0 max-w-[48%] gap-2"
                  aria-label={`Surat sebelumnya: ${prevSurat.namaLatin}`}
                >
                  <ChevronLeft aria-hidden="true" />
                  <span className="truncate">{prevSurat.namaLatin}</span>
                </Button>
              ) : <div />}
              {nextSurat ? (
                <Button
                  variant="outline"
                  onClick={() => goToSurah(nextSurat.nomor)}
                  className="h-12 min-w-0 max-w-[48%] gap-2"
                  aria-label={`Surat berikutnya: ${nextSurat.namaLatin}`}
                >
                  <span className="truncate">{nextSurat.namaLatin}</span>
                  <ChevronRight aria-hidden="true" />
                </Button>
              ) : <div />}
            </nav>
          </div>
        ) : (
          <div className="text-center py-16">
            <p className="text-muted-foreground">Surat tidak ditemukan.</p>
            <Button variant="link" onClick={() => navigate('/qiraati')} className="mt-4">
              Kembali ke Daftar Surat
            </Button>
          </div>
        )}
      </div>

      {/* ── Kontrol melayang: tetap terjangkau saat halaman digulir jauh dari kontrol di atas ── */}
      {!isSmartMode && (isAudioActive || autoScroll) && (
        <div
          className="fixed left-1/2 z-40 flex -translate-x-1/2 flex-col items-center gap-2"
          style={{ bottom: 'calc(1rem + env(safe-area-inset-bottom, 0px))' }}
        >
          {autoScroll && (
            <div className="flex items-center rounded-full border border-border bg-card text-sm font-medium shadow-lg">
              <button
                type="button"
                onClick={() => setAutoScroll(false)}
                aria-label="Stop gulir otomatis"
                className="flex h-11 items-center gap-2 whitespace-nowrap rounded-l-full pl-4 pr-3 text-foreground hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <Square className="h-4 w-4 text-primary" aria-hidden="true" />
                Stop
              </button>
              <button
                type="button"
                onClick={cycleScrollSpeed}
                aria-label={`Kecepatan gulir: ${SCROLL_SPEED_LABEL[scrollSpeed]}. Ketuk untuk mengubah.`}
                className="h-11 whitespace-nowrap rounded-r-full border-l border-border pl-3 pr-4 text-muted-foreground hover:bg-secondary hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                {SCROLL_SPEED_LABEL[scrollSpeed]}
              </button>
            </div>
          )}
          {isAudioActive && (
            <button
              type="button"
              onClick={() => (playingAyat !== null ? playAyat(playingAyat) : playFullSurah())}
              aria-label={playingAyat !== null ? `Jeda audio ayat ${playingAyat}` : 'Jeda audio satu surat'}
              className="flex h-11 items-center gap-2 whitespace-nowrap rounded-full border border-border bg-card px-4 text-sm font-medium text-foreground shadow-lg hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <Pause className="h-4 w-4 text-primary" aria-hidden="true" />
              {playingAyat !== null ? progressLabel(playingAyat, ayatProgress, memorize) : 'Satu surat'}
            </button>
          )}
        </div>
      )}

      {/* ── Tafsir Modal ── */}
      <Dialog open={tafsirModalOpen} onOpenChange={(open) => { if (!open) closeTafsir(); }}>
        <DialogContent ref={tafsirContentRef} className={cn('max-w-2xl max-h-[80vh] overflow-y-auto', READER_THEME_CLASS[readerTheme])}>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-3">
              <BookOpenText className="w-5 h-5 text-primary" />
              Tafsir {surahData?.namaLatin} Ayat {tafsirModalAyat}
            </DialogTitle>
            {surahData && tafsirModalAyat && (
              <div className="flex items-center gap-2 mt-2">
                <span className="px-2.5 py-1 rounded-full bg-primary/10 text-primary text-xs font-medium">
                  {surahData.namaLatin}
                </span>
                <span className="px-2.5 py-1 rounded-full bg-secondary text-secondary-foreground text-xs font-medium">
                  Ayat {tafsirModalAyat}
                </span>
              </div>
            )}
          </DialogHeader>

          <div className="py-4 space-y-4">
            {/* Arabic text of the ayat */}
            {surahData && tafsirModalAyat && (
              <div className="bg-muted/50 rounded-lg p-4">
                <p className="font-arabic text-right text-xl leading-[2] text-foreground">
                  {surahData.ayat.find(a => a.nomorAyat === tafsirModalAyat)?.teksArab}
                </p>
              </div>
            )}

            {/* Tafsir content */}
            {tafsirLoading ? (
              <div className="space-y-3">
                <Skeleton className="h-4 w-full" />
                <Skeleton className="h-4 w-5/6" />
                <Skeleton className="h-4 w-4/5" />
                <Skeleton className="h-4 w-full" />
              </div>
            ) : tafsirAyat ? (
              <div className="prose prose-sm prose-invert max-w-none text-foreground/90 leading-relaxed">
                <p className="whitespace-pre-line">{tafsirAyat.teks}</p>
              </div>
            ) : (
              <p className="text-muted-foreground text-center py-8">Tafsir tidak tersedia.</p>
            )}
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={closeTafsir}>
              Tutup
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Audio element */}
      <audio ref={audioRef} onEnded={() => { setIsPlayingFull(false); isPlayingFullRef.current = false; }} muted={isMuted} />

      {/* ── Smart Reader Overlay — floating widget ── */}
      {isSmartMode && (
        <SmartReaderOverlay
          videoRef={handVideoRef}
          canvasRef={handCanvasRef}
          isReady={isHandReady}
          error={handError}
          gesture={currentGesture}
          isHandDetected={isHandDetected}
          isPinching={isPinching}
          isGrabbing={isGrabbing}
          pinchRatioStore={pinchRatioStore}
          onClose={() => switchSmartMode(false)}
        />
      )}

      {/* ── Hand Pointer ── */}
      {isSmartMode && (
        <HandPointer
          pointerStore={handPointerStore}
          isPinching={isPinching}
          isGrabbing={isGrabbing}
          isActive={isHandDetected}
          onAyatPlay={(num) => playAyat(num)}
          onAyatBookmark={(num) => {
            if (surahData) toggleBookmark(surahData.nomor, surahData.namaLatin, num);
          }}
          onAyatTafsir={(num) => openTafsir(num)}
          onAyatCopy={(num) => {
            const ayat = surahData?.ayat.find(a => a.nomorAyat === num);
            if (ayat) {
              navigator.clipboard.writeText(ayat.teksArab);
              toast({ title: 'Tersalin', description: `Ayat ${num} disalin ke clipboard` });
            }
          }}
        />
      )}

      {/* ── Close Smart Mode — Fixed Bottom Center ── */}
      {isSmartMode && (
        <button
          onClick={() => switchSmartMode(false)}
          className="
            fixed z-40 left-1/2 -translate-x-1/2
            flex items-center gap-2
            bg-red-600/90 hover:bg-red-500 active:bg-red-700
            text-white shadow-lg shadow-red-600/30
            rounded-full transition-all duration-200 active:scale-95
            px-5 py-2.5 backdrop-blur-sm
          "
          style={{ bottom: 'calc(1rem + env(safe-area-inset-bottom, 0px))' }}
          title="Matikan Smart Mode"
        >
          <X className="w-4 h-4" />
          <span className="text-sm font-medium">Matikan Smart Mode</span>
        </button>
      )}

      {/* ── Smart Mode button — tablet and desktop (hand gestures need room in front of the camera) ── */}
      {!isSmartMode && !isMobile && !simpleMode && (
        <button
          onClick={() => {
            if (localStorage.getItem('smartmode-onboarding-skip-hand') === 'true') {
              switchSmartMode(true);
            } else {
              setSmartOnboardingOpen(true);
            }
          }}
          className="
            fixed z-40 right-4
            flex items-center gap-2
            bg-sky-600 hover:bg-sky-500 active:bg-sky-700
            text-white shadow-lg shadow-sky-600/30 hover:shadow-sky-500/40
            rounded-full transition-all duration-200 active:scale-95
            px-4 py-3 sm:px-5
          "
          style={{ bottom: 'calc(1rem + env(safe-area-inset-bottom, 0px))' }}
          title="Smart Mode — kendali dengan gerakan tangan"
          aria-label="Smart Mode: kendali dengan gerakan tangan"
        >
          <Hand className="w-5 h-5" aria-hidden="true" />
          <span className="text-sm font-medium hidden sm:inline">Smart Mode</span>
        </button>
      )}

      {/* ── Smart Mode Onboarding Drawer ── */}
      <SmartModeOnboarding
        open={smartOnboardingOpen}
        onOpenChange={setSmartOnboardingOpen}
        onActivate={() => switchSmartMode(true)}
      />

      {/* ── Search Widget (FAB + Drawer) ── */}
      {/* In hand mode: FAB hidden but widget controllable via gestures */}
      <SearchWidget
        hideFab={isSmartMode || simpleMode}
        allSurahs={allSurahs}
        surahData={surahData}
        onPlayFullSurah={playFullSurah}
        onStopAudio={stopAllAudio}
        onPlayAyat={playAyat}
        onToggleBookmark={toggleBookmark}
        isBookmarked={isBookmarked}
        isPlayingFull={isPlayingFull}
      />
    </div>
  );
};

export default SurahDetail;