// "Lanjutkan bacaan" untuk semua orang, juga pengunjung tanpa akun: ayat terakhir yang dibaca
// di perangkat ini, disimpan di localStorage. (Catatan bacaan di akun ada di Supabase dan
// hanya untuk yang masuk; ini melengkapinya, tidak menggantikannya.)

const KEY = 'qiraati-last-read-local';

export interface LocalLastRead {
  surah: number;
  ayat: number;
  /** Nama Latin surat, untuk ditampilkan tanpa memuat data surat. */
  surahName: string;
  /** Waktu (ms) terakhir diperbarui. */
  at: number;
}

type Storage = Pick<globalThis.Storage, 'getItem' | 'setItem'>;

const defaultStorage = (): Storage | undefined => {
  try {
    return typeof localStorage === 'undefined' ? undefined : localStorage;
  } catch {
    return undefined;
  }
};

export function loadLocalLastRead(storage: Storage | undefined = defaultStorage()): LocalLastRead | null {
  try {
    const value = JSON.parse(storage?.getItem(KEY) ?? 'null') as Partial<LocalLastRead> | null;
    if (
      !value ||
      !Number.isInteger(value.surah) || value.surah! < 1 || value.surah! > 114 ||
      !Number.isInteger(value.ayat) || value.ayat! < 1 ||
      typeof value.surahName !== 'string' || !value.surahName
    ) {
      return null;
    }
    return { surah: value.surah!, ayat: value.ayat!, surahName: value.surahName, at: Number(value.at) || 0 };
  } catch {
    return null;
  }
}

export function saveLocalLastRead(
  entry: Omit<LocalLastRead, 'at'>,
  storage: Storage | undefined = defaultStorage(),
  now: number = Date.now()
): void {
  try {
    storage?.setItem(KEY, JSON.stringify({ ...entry, at: now }));
  } catch {
    // Penyimpanan penuh atau diblokir: fitur ini sekadar membantu, boleh dilewati.
  }
}

/**
 * Ayat yang sedang dibaca: kartu ayat pertama yang bagian bawahnya masih di bawah garis baca
 * (sedikit di bawah bilah atas). `cards` adalah elemen [data-ayat-number] berurutan.
 */
export function currentAyat(cards: readonly { bottom: number; ayat: number }[], readingLine: number): number | null {
  for (const card of cards) {
    if (card.bottom > readingLine) return card.ayat;
  }
  return cards.length ? cards[cards.length - 1].ayat : null;
}
