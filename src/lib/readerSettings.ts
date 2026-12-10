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

const FONT_SIZE_KEY = 'qiraati-font-size';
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

/** Audio per ayat lanjut ke ayat berikutnya, kecuali pengguna mematikannya. */
export const loadAutoContinue = (): boolean => readItem(AUTO_CONTINUE_KEY) !== 'false';

export const saveAutoContinue = (enabled: boolean): void => writeItem(AUTO_CONTINUE_KEY, String(enabled));
