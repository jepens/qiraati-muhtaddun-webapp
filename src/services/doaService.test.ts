import { afterEach, describe, expect, it, vi } from 'vitest';
import { fetchDoaDetail, fetchDoaList, parseDoaDetail, parseDoaList } from './doaService';

const doa = {
    id: 1,
    grup: 'Doa Sebelum dan Sesudah Tidur',
    nama: 'Doa Sebelum Tidur',
    ar: '…',
    tr: 'Bismika allahumma amuutu wa ahyaa',
    idn: 'Dengan nama-Mu ya Allah, aku mati dan aku hidup.',
    tentang: 'HR. Bukhari',
    tag: ['tidur'],
};

const jsonResponse = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

describe('parseDoaList', () => {
    it('membaca format equran.id { status, total, data }', () => {
        expect(parseDoaList({ status: 'success', total: 1, data: [doa] })).toEqual([doa]);
    });

    it('menerima array langsung', () => {
        expect(parseDoaList([doa])).toEqual([doa]);
    });

    it('daftar kosong tetap sah', () => {
        expect(parseDoaList({ status: 'success', total: 0, data: [] })).toEqual([]);
    });

    it('menolak format lain, bukan diam-diam mengembalikan daftar kosong', () => {
        expect(() => parseDoaList({ status: false, error: 'Failed to fetch doa list' })).toThrow();
        expect(() => parseDoaList(null)).toThrow();
        expect(() => parseDoaList('<!doctype html>')).toThrow();
    });
});

describe('parseDoaDetail', () => {
    it('membaca format equran.id { status, data }', () => {
        expect(parseDoaDetail({ status: 'success', data: doa })).toEqual(doa);
    });

    it('menerima objek doa langsung', () => {
        expect(parseDoaDetail(doa)).toEqual(doa);
    });

    it('menolak jawaban tanpa isi doa', () => {
        expect(() => parseDoaDetail({ status: false, error: 'Failed to fetch doa detail' })).toThrow();
        expect(() => parseDoaDetail({ status: 'success', data: [doa] })).toThrow();
        expect(() => parseDoaDetail(null)).toThrow();
    });
});

describe('permintaan ke proxy', () => {
    afterEach(() => {
        vi.unstubAllGlobals();
    });

    it('daftar doa diambil dari /equran-doa', async () => {
        const fetchMock = vi.fn(async () => jsonResponse({ status: 'success', total: 1, data: [doa] }));
        vi.stubGlobal('fetch', fetchMock);

        await expect(fetchDoaList()).resolves.toEqual([doa]);
        expect(fetchMock).toHaveBeenCalledExactlyOnceWith('/equran-doa');
    });

    it('detail doa diambil dari /equran-doa/{id}', async () => {
        const fetchMock = vi.fn(async () => jsonResponse({ status: 'success', data: doa }));
        vi.stubGlobal('fetch', fetchMock);

        await expect(fetchDoaDetail('1')).resolves.toEqual(doa);
        expect(fetchMock).toHaveBeenCalledExactlyOnceWith('/equran-doa/1');
    });

    it('nomor doa yang bukan angka ditolak tanpa mengirim permintaan', async () => {
        const fetchMock = vi.fn();
        vi.stubGlobal('fetch', fetchMock);

        await expect(fetchDoaDetail('../v2/surat')).rejects.toThrow('Nomor doa tidak valid');
        await expect(fetchDoaDetail('1?x=1')).rejects.toThrow('Nomor doa tidak valid');
        await expect(fetchDoaDetail('')).rejects.toThrow('Nomor doa tidak valid');
        expect(fetchMock).not.toHaveBeenCalled();
    });

    it('HTTP 404 dari equran.id menjadi error', async () => {
        vi.stubGlobal('fetch', vi.fn(async () => jsonResponse({ status: 'error' }, 404)));

        await expect(fetchDoaDetail('999999')).rejects.toThrow('HTTP 404');
    });

    it('halaman HTML dari server (proxy belum terpasang) menjadi error', async () => {
        vi.stubGlobal(
            'fetch',
            vi.fn(async () => new Response('<!doctype html><html></html>', { status: 200 }))
        );

        await expect(fetchDoaList()).rejects.toThrow();
    });
});
