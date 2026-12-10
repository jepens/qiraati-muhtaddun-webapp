import { describe, expect, it } from 'vitest';
import { isNavItemActive, primaryNavItems, secondaryNavItems } from './navigation';

describe('isNavItemActive', () => {
    it('Beranda hanya aktif di "/" persis', () => {
        expect(isNavItemActive('/', '/')).toBe(true);
        expect(isNavItemActive('/qiraati', '/')).toBe(false);
        expect(isNavItemActive('/doa/12', '/')).toBe(false);
    });

    it('aktif di halaman itu sendiri dan sub-halamannya', () => {
        expect(isNavItemActive('/qiraati', '/qiraati')).toBe(true);
        expect(isNavItemActive('/qiraati/surat/36', '/qiraati')).toBe(true);
        expect(isNavItemActive('/game/tebak-ayat', '/game')).toBe(true);
    });

    it('tidak aktif untuk path lain yang hanya berawalan sama', () => {
        expect(isNavItemActive('/galeri-lama', '/galeri')).toBe(false);
        expect(isNavItemActive('/doaku', '/doa')).toBe(false);
    });
});

describe('daftar navigasi', () => {
    const all = [...primaryNavItems, ...secondaryNavItems];

    it('setiap tujuan hanya muncul sekali', () => {
        const paths = all.map((item) => item.path);
        expect(new Set(paths).size).toBe(paths.length);
    });

    it('tepat satu tujuan yang aktif untuk setiap halaman utama', () => {
        for (const item of all) {
            const active = all.filter((candidate) => isNavItemActive(item.path, candidate.path));
            expect(active.map((candidate) => candidate.path)).toEqual([item.path]);
        }
    });
});
