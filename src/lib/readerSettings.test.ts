import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
    ARABIC_FONT_SIZE,
    READER_FONT_SIZES,
    loadAutoContinue,
    loadFontSize,
    saveAutoContinue,
    saveFontSize,
} from './readerSettings';

describe('pengaturan pembaca di localStorage', () => {
    let store: Map<string, string>;

    beforeEach(() => {
        store = new Map();
        vi.stubGlobal('localStorage', {
            getItem: (key: string) => store.get(key) ?? null,
            setItem: (key: string, value: string) => {
                store.set(key, value);
            },
        });
    });

    afterEach(() => {
        vi.unstubAllGlobals();
    });

    it('ukuran huruf bawaan adalah "md"', () => {
        expect(loadFontSize()).toBe('md');
    });

    it('ukuran huruf yang disimpan terbaca kembali', () => {
        for (const size of READER_FONT_SIZES) {
            saveFontSize(size);
            expect(loadFontSize()).toBe(size);
        }
    });

    it('nilai tersimpan yang tidak dikenal kembali ke "md"', () => {
        store.set('qiraati-font-size', 'raksasa');
        expect(loadFontSize()).toBe('md');
    });

    it('audio lanjut otomatis menyala sampai pengguna mematikannya', () => {
        expect(loadAutoContinue()).toBe(true);
        saveAutoContinue(false);
        expect(loadAutoContinue()).toBe(false);
        saveAutoContinue(true);
        expect(loadAutoContinue()).toBe(true);
    });
});

describe('pengaturan pembaca tanpa localStorage', () => {
    beforeEach(() => {
        const blocked = () => {
            throw new Error('SecurityError');
        };
        vi.stubGlobal('localStorage', { getItem: blocked, setItem: blocked });
    });

    afterEach(() => {
        vi.unstubAllGlobals();
    });

    it('membaca memberi nilai bawaan dan menyimpan tidak melempar error', () => {
        expect(loadFontSize()).toBe('md');
        expect(loadAutoContinue()).toBe(true);
        expect(() => saveFontSize('xl')).not.toThrow();
        expect(() => saveAutoContinue(false)).not.toThrow();
    });
});

describe('ARABIC_FONT_SIZE', () => {
    it('membesar di setiap tingkat dan tidak pernah di bawah 24px', () => {
        const rems = READER_FONT_SIZES.map((size) => parseFloat(ARABIC_FONT_SIZE[size]));
        expect(rems[0]).toBeGreaterThanOrEqual(1.5);
        for (let i = 1; i < rems.length; i++) {
            expect(rems[i]).toBeGreaterThan(rems[i - 1]);
        }
    });
});
