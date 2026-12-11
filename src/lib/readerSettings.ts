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

/** Audio per ayat lanjut ke ayat berikutnya, kecuali pengguna mematikannya. */
export const loadAutoContinue = (): boolean => readItem(AUTO_CONTINUE_KEY) !== 'false';

export const saveAutoContinue = (enabled: boolean): void => writeItem(AUTO_CONTINUE_KEY, String(enabled));
