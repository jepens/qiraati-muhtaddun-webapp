import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
    ARABIC_FONT_SIZE,
    AUDIO_SPEEDS,
    applyAudioSpeed,
    audioSpeedLabel,
    loadAudioSpeed,
    saveAudioSpeed,
    READER_FONT_SIZES,
    READER_THEMES,
    READER_THEME_CLASS,
    loadAutoContinue,
    loadFontSize,
    loadMemorizePrefs,
    loadReaderTheme,
    loadSimpleMode,
    nextReaderTheme,
    saveAutoContinue,
    saveFontSize,
    saveMemorizePrefs,
    saveReaderTheme,
    saveSimpleMode,
    simpleFontSize,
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

    it('tema baca bawaan gelap; pilihan tersimpan; nilai asing kembali ke gelap', () => {
        expect(loadReaderTheme()).toBe('dark');
        for (const theme of READER_THEMES) {
            saveReaderTheme(theme);
            expect(loadReaderTheme()).toBe(theme);
        }
        store.set('qiraati-reader-theme', 'ungu');
        expect(loadReaderTheme()).toBe('dark');
    });

    it('tombol tema berputar gelap → terang → kontras tinggi → gelap', () => {
        expect(nextReaderTheme('dark')).toBe('light');
        expect(nextReaderTheme('light')).toBe('contrast');
        expect(nextReaderTheme('contrast')).toBe('dark');
        expect(READER_THEME_CLASS.dark).toBe('');
        expect(READER_THEME_CLASS.light).toBe('reader-light');
        expect(READER_THEME_CLASS.contrast).toBe('reader-contrast');
    });

    it('pilihan mode hafalan tersimpan; nilai rusak atau asing kembali ke bawaan', () => {
        expect(loadMemorizePrefs()).toEqual({ repeatEach: 1, pause: 'none' });
        saveMemorizePrefs({ repeatEach: 5, pause: 'ayat' });
        expect(loadMemorizePrefs()).toEqual({ repeatEach: 5, pause: 'ayat' });
        store.set('qiraati-memorize', JSON.stringify({ repeatEach: 99, pause: 'lama' }));
        expect(loadMemorizePrefs()).toEqual({ repeatEach: 1, pause: 'none' });
        store.set('qiraati-memorize', '{rusak');
        expect(loadMemorizePrefs()).toEqual({ repeatEach: 1, pause: 'none' });
    });

    it('kecepatan audio bawaan 1×; pilihan tersimpan; nilai asing kembali ke 1×', () => {
        expect(loadAudioSpeed()).toBe(1);
        for (const speed of AUDIO_SPEEDS) {
            saveAudioSpeed(speed);
            expect(loadAudioSpeed()).toBe(speed);
        }
        store.set('qiraati-audio-speed', '3');
        expect(loadAudioSpeed()).toBe(1);
        store.set('qiraati-audio-speed', 'cepat');
        expect(loadAudioSpeed()).toBe(1);
    });

    it('tampilan sederhana mati sampai dinyalakan, dan tersimpan', () => {
        expect(loadSimpleMode()).toBe(false);
        saveSimpleMode(true);
        expect(loadSimpleMode()).toBe(true);
        saveSimpleMode(false);
        expect(loadSimpleMode()).toBe(false);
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
        expect(loadReaderTheme()).toBe('dark');
        expect(() => saveReaderTheme('light')).not.toThrow();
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

describe('kecepatan audio', () => {
    it('memberi label dengan koma desimal', () => {
        expect(AUDIO_SPEEDS.map(audioSpeedLabel)).toEqual(['0,75×', '1×', '1,25×', '1,5×']);
    });

    it('mengatur kecepatan sekarang dan bawaan (bertahan saat ayat berganti)', () => {
        const audio = { playbackRate: 1, defaultPlaybackRate: 1 };
        applyAudioSpeed(audio, 0.75);
        expect(audio).toEqual({ playbackRate: 0.75, defaultPlaybackRate: 0.75 });
    });
});

describe('tampilan sederhana', () => {
    it('huruf Arab minimal lg, ukuran lebih besar dibiarkan', () => {
        expect(simpleFontSize('sm')).toBe('lg');
        expect(simpleFontSize('md')).toBe('lg');
        expect(simpleFontSize('lg')).toBe('lg');
        expect(simpleFontSize('xl')).toBe('xl');
    });
});
