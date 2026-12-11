import { BookOpen, Clock, Gamepad2, GraduationCap, Heart, Home, Image, Info, Users } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';

export interface NavItem {
  name: string;
  /** Label pendek untuk navigasi bawah di layar kecil. */
  shortName?: string;
  /** Label di bilah atas desktop bila nama lengkap membuat nama masjid terpotong (layar 1280 px). */
  barName?: string;
  path: string;
  icon: LucideIcon;
}

/** Tujuan utama: selalu terlihat, di navigasi bawah (HP) maupun bilah atas (desktop). */
export const primaryNavItems: NavItem[] = [
  { name: 'Beranda', path: '/', icon: Home },
  { name: 'Qiraati', path: '/qiraati', icon: BookOpen },
  { name: 'Jadwal Sholat', shortName: 'Jadwal', path: '/jadwal-sholat', icon: Clock },
  { name: 'Kegiatan', path: '/kegiatan', icon: Users },
];

/** Tujuan lain: di balik tombol "Lainnya" pada HP, sejajar dengan yang utama di desktop. */
export const secondaryNavItems: NavItem[] = [
  // AI Qur'an Companion (src/modules/companion): its one link in the host navigation (MVP_SPEC.md).
  { name: 'Belajar Mengaji', barName: 'Belajar', path: '/belajar', icon: GraduationCap },
  { name: 'Doa', path: '/doa', icon: Heart },
  { name: 'Game Hub', path: '/game', icon: Gamepad2 },
  { name: 'Galeri', path: '/galeri', icon: Image },
  { name: 'Tentang Kami', path: '/tentang-kami', icon: Info },
];

export const isNavItemActive = (pathname: string, path: string): boolean =>
  path === '/' ? pathname === '/' : pathname === path || pathname.startsWith(`${path}/`);
