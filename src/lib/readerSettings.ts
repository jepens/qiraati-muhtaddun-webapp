import { PAUSE_OPTIONS, REPEAT_OPTIONS, type MemorizeSettings } from '@/lib/memorize';

export type ReaderFontSize = 'sm' | 'md' | 'lg' | 'xl';

export const READER_FONT_SIZES: ReaderFontSize[] = ['sm', 'md', 'lg', 'xl'];

/** Ukuran teks Arab. Harakat baru terbaca nyaman di HP mulai sekitar 24px. */
export const ARABIC_FONT_SIZE: Record<ReaderFontSize, string> = {
  sm: '1.5rem',
  md: '1.875rem',
  lg: '2.25rem',
  xl: '2.75rem',
};

/** Ukuran transliterasi dan terjemahan, mengikuti pilihan ukuran huruf. */
export const READING_TEXT_CLASS: Record<ReaderFontSize, string> = {
  sm: 'text-base',
  md: 'text-base',
  lg: 'text-lg',
  xl: 'text-lg',
};

/** Tema area baca. Gelap mengikuti warna situs; terang dan kontras tinggi untuk membaca di siang hari atau mata yang lelah. */
export type ReaderTheme = 'dark' | 'light' | 'contrast';

export const READER_THEMES: ReaderTheme[] = ['dark', 'light', 'contrast'];

export const READER_THEME_LABEL: Record<ReaderTheme, string> = {
  dark: 'Gelap',
  light: 'Terang',
  contrast: 'Kontras tinggi',
};

/** Kelas di index.css yang menimpa warna di area baca saja (navbar dan halaman lain tetap). */
export const READER_THEME_CLASS: Record<ReaderTheme, string> = {
  dark: '',
  light: 'reader-light',
  contrast: 'reader-contrast',
};

export const nextReaderTheme = (theme: ReaderTheme): ReaderTheme =>
  READER_THEMES[(READER_THEMES.indexOf(theme) + 1) % READER_THEMES.length];

const FONT_SIZE_KEY = 'qiraati-font-size';
const THEME_KEY = 'qiraati-reader-theme';
const MEMORIZE_KEY = 'qiraati-memorize';
const AUDIO_SPEED_KEY = 'qiraati-audio-speed';
const SIMPLE_MODE_KEY = 'qiraati-simple-mode';
const AUTO_CONTINUE_KEY = 'qiraati-audio-auto-continue';

const readItem = (key: string): string | null => {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
};

const writeItem = (key: string, value: string): void => {
  try {
    localStorage.setItem(key, value);
  } catch {
    // localStorage tidak tersedia (mode privat tertentu): pengaturan berlaku untuk sesi ini saja.
  }
};

export const loadFontSize = (): ReaderFontSize => {
  const saved = readItem(FONT_SIZE_KEY);
  return READER_FONT_SIZES.includes(saved as ReaderFontSize) ? (saved as ReaderFontSize) : 'md';
};

export const saveFontSize = (size: ReaderFontSize): void => writeItem(FONT_SIZE_KEY, size);

export const loadReaderTheme = (): ReaderTheme => {
  const saved = readItem(THEME_KEY);
  return READER_THEMES.includes(saved as ReaderTheme) ? (saved as ReaderTheme) : 'dark';
};

export const saveReaderTheme = (theme: ReaderTheme): void => writeItem(THEME_KEY, theme);

/** Pilihan mode hafalan yang dibawa antar-surat. Rentang ayat berlaku per surat, jadi tidak disimpan. */
export type MemorizePrefs = Pick<MemorizeSettings, 'repeatEach' | 'pause'>;

export const loadMemorizePrefs = (): MemorizePrefs => {
  const fallback: MemorizePrefs = { repeatEach: 1, pause: 'none' };
  try {
    const saved = JSON.parse(readItem(MEMORIZE_KEY) ?? 'null') as Partial<MemorizePrefs> | null;
    if (!saved) return fallback;
    const repeatEach = (REPEAT_OPTIONS as readonly number[]).includes(saved.repeatEach as number) ? (saved.repeatEach as number) : 1;
    const pause = PAUSE_OPTIONS.some((option) => option.value === saved.pause) ? (saved.pause as MemorizePrefs['pause']) : 'none';
    return { repeatEach, pause };
  } catch {
    return fallback;
  }
};

export const saveMemorizePrefs = (prefs: MemorizePrefs): void =>
  writeItem(MEMORIZE_KEY, JSON.stringify({ repeatEach: prefs.repeatEach, pause: prefs.pause }));

/** Kecepatan murattal: lebih lambat untuk belajar dan menirukan, lebih cepat untuk murajaah. */
export const AUDIO_SPEEDS = [0.75, 1, 1.25, 1.5] as const;

/** "0,75×" — koma desimal seperti tulisan Indonesia. */
export const audioSpeedLabel = (speed: number): string => `${String(speed).replace('.', ',')}×`;

export const loadAudioSpeed = (): number => {
  const saved = Number(readItem(AUDIO_SPEED_KEY));
  return (AUDIO_SPEEDS as readonly number[]).includes(saved) ? saved : 1;
};

export const saveAudioSpeed = (speed: number): void => writeItem(AUDIO_SPEED_KEY, String(speed));

/** Pasang kecepatan pada elemen audio. defaultPlaybackRate ikut diatur karena browser
 *  mengembalikan playbackRate ke nilai bawaan setiap kali sumber audio berganti (tiap ayat). */
export const applyAudioSpeed = (audio: Pick<HTMLMediaElement, 'playbackRate' | 'defaultPlaybackRate'>, speed: number): void => {
  audio.defaultPlaybackRate = speed;
  audio.playbackRate = speed;
};

/**
 * Tampilan sederhana: tombol besar dan pilihan sedikit, untuk jamaah lansia atau yang baru
 * memakai aplikasi. Mati sampai dinyalakan.
 */
export const loadSimpleMode = (): boolean => readItem(SIMPLE_MODE_KEY) === 'true';

export const saveSimpleMode = (enabled: boolean): void => writeItem(SIMPLE_MODE_KEY, String(enabled));

/** Di tampilan sederhana huruf Arab minimal "lg". */
export const simpleFontSize = (size: ReaderFontSize): ReaderFontSize =>
  READER_FONT_SIZES.indexOf(size) < READER_FONT_SIZES.indexOf('lg') ? 'lg' : size;

/** Audio per ayat lanjut ke ayat berikutnya, kecuali pengguna mematikannya. */
export const loadAutoContinue = (): boolean => readItem(AUTO_CONTINUE_KEY) !== 'false';

export const saveAutoContinue = (enabled: boolean): void => writeItem(AUTO_CONTINUE_KEY, String(enabled));
