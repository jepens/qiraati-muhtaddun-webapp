// Doa harian dari equran.id lewat proxy same-origin, sama seperti /equran-api:
// - Pengembangan: proxy Vite   (/equran-doa → equran.id/api/doa)
// - Produksi:     proxy nginx  (/equran-doa → equran.id/api/doa), dengan cache
// Dulu lewat service Express terpisah (/api/doa) yang hanya meneruskan jawaban ini.
const BASE_URL = '/equran-doa';

export interface Doa {
    /** equran.id mengirim angka; dipakai sebagai segmen URL /doa/:id. */
    id: number | string;
    grup: string;
    nama: string;
    /** Teks Arab. */
    ar: string;
    /** Transliterasi. */
    tr: string;
    /** Terjemahan Indonesia. */
    idn: string;
    /** Keterangan dan sumber. */
    tentang: string;
    tag?: string[];
}

/** Daftar doa dari jawaban equran.id: `{ status, total, data: [...] }` atau langsung array. */
export const parseDoaList = (payload: unknown): Doa[] => {
    if (Array.isArray(payload)) return payload;
    const data = (payload as { data?: unknown } | null)?.data;
    if (Array.isArray(data)) return data;
    throw new Error('Format daftar doa tidak dikenal');
};

/** Satu doa dari jawaban equran.id: `{ status, data: {...} }` atau langsung objeknya. */
export const parseDoaDetail = (payload: unknown): Doa => {
    const data = (payload as { data?: unknown } | null)?.data ?? payload;
    if (data && typeof data === 'object' && !Array.isArray(data) && 'nama' in data) {
        return data as Doa;
    }
    throw new Error('Format detail doa tidak dikenal');
};

const getJson = async (url: string): Promise<unknown> => {
    const response = await fetch(url);
    if (!response.ok) throw new Error(`Permintaan doa gagal: HTTP ${response.status}`);
    return response.json();
};

export const fetchDoaList = async (): Promise<Doa[]> => parseDoaList(await getJson(BASE_URL));

export const fetchDoaDetail = async (id: string): Promise<Doa> => {
    // `id` berasal dari URL halaman (/doa/:id). Hanya angka yang diteruskan ke proxy.
    if (!/^\d+$/.test(id)) throw new Error('Nomor doa tidak valid');
    return parseDoaDetail(await getJson(`${BASE_URL}/${id}`));
};
