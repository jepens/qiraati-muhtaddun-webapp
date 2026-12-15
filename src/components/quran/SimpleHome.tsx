import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { BookOpen, ChevronDown, ChevronRight, History, List, Moon, Sun } from 'lucide-react';
import type { Surat } from '@/types/quran';
import type { LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';
import { loadLocalLastRead } from '@/lib/localLastRead';

/** Pilihan tampilan halaman Al-Qur'an: sederhana (tombol besar) atau lengkap. */
export function ViewModeToggle({ simple, onChange }: { simple: boolean; onChange: (simple: boolean) => void }) {
  const option = (value: boolean, label: string) => (
    <button
      type="button"
      aria-pressed={simple === value}
      onClick={() => onChange(value)}
      className={cn(
        'min-h-11 flex-auto rounded-full px-4 text-base font-medium transition-colors',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
        simple === value ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground'
      )}
    >
      {label}
    </button>
  );
  return (
    <div role="group" aria-label="Tampilan" className="mx-auto flex w-full max-w-xs flex-wrap rounded-3xl border border-border bg-card p-1">
      {option(true, 'Sederhana')}
      {option(false, 'Lengkap')}
    </div>
  );
}

/** Hari ini Jumat (waktu Jakarta)? Al-Kahfi disunnahkan dibaca pada hari Jumat. */
const isFridayInJakarta = () =>
  new Date().toLocaleDateString('en-US', { weekday: 'short', timeZone: 'Asia/Jakarta' }) === 'Fri';

interface BigTileProps {
  icon: LucideIcon;
  title: string;
  subtitle: string;
  onClick: () => void;
  primary?: boolean;
  /** Untuk tombol yang membuka daftar di bawahnya. */
  expanded?: boolean;
}

function BigTile({ icon: Icon, title, subtitle, onClick, primary, expanded }: BigTileProps) {
  const Chevron = expanded === undefined ? ChevronRight : ChevronDown;
  return (
    <button
      type="button"
      onClick={onClick}
      aria-expanded={expanded}
      className={cn(
        'flex w-full min-h-[4.5rem] items-center gap-4 rounded-2xl border px-5 py-4 text-left transition-colors',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background',
        primary
          ? 'border-primary bg-primary text-primary-foreground hover:bg-primary/90'
          : 'border-border bg-card text-foreground hover:bg-secondary'
      )}
    >
      <Icon className="h-7 w-7 shrink-0" aria-hidden="true" />
      <span className="min-w-0 flex-1">
        <span className="block text-xl font-semibold leading-snug">{title}</span>
        <span className={cn('block text-base leading-snug', primary ? 'text-primary-foreground/90' : 'text-muted-foreground')}>
          {subtitle}
        </span>
      </span>
      <Chevron className={cn('h-6 w-6 shrink-0 transition-transform', expanded && 'rotate-180')} aria-hidden="true" />
    </button>
  );
}

function SimpleSurahList({ surahs, onOpen }: { surahs: Surat[]; onOpen: (nomor: number) => void }) {
  return (
    <ul className="space-y-2 pl-2">
      {surahs.map((surah) => (
        <li key={surah.nomor}>
          <button
            type="button"
            onClick={() => onOpen(surah.nomor)}
            className="flex w-full min-h-14 items-center gap-3 rounded-xl border border-border bg-card px-4 py-3 text-left hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border-2 border-primary/60 text-base font-semibold text-primary">
              {surah.nomor}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-lg font-semibold text-foreground">{surah.namaLatin}</span>
              <span className="block text-sm text-muted-foreground">
                {surah.arti} • {surah.jumlahAyat} ayat
              </span>
            </span>
            <span className="font-arabic text-xl text-primary" lang="ar" dir="rtl">
              {surah.nama}
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}

/**
 * Beranda Al-Qur'an tampilan sederhana: beberapa tombol besar untuk yang paling sering dibaca
 * jamaah, lalu daftar surat bila diperlukan.
 */
export function SimpleHome({ surahs }: { surahs: Surat[] }) {
  const navigate = useNavigate();
  const [lastRead] = useState(loadLocalLastRead);
  const [openList, setOpenList] = useState<'amma' | 'all' | null>(null);
  const open = (nomor: number) => navigate(`/qiraati/surat/${nomor}`);
  const toggle = (list: 'amma' | 'all') => setOpenList((current) => (current === list ? null : list));
  const friday = isFridayInJakarta();

  return (
    <section aria-label="Pilihan cepat" className="space-y-3">
      <BigTile
        icon={lastRead ? History : BookOpen}
        title={lastRead ? 'Lanjutkan Bacaan' : 'Mulai Membaca'}
        subtitle={lastRead ? `${lastRead.surahName}, ayat ${lastRead.ayat}` : 'Al-Fatihah, ayat 1'}
        onClick={() => (lastRead ? navigate(`/qiraati/surat/${lastRead.surah}#ayat-${lastRead.ayat}`) : open(1))}
        primary
      />
      <BigTile icon={BookOpen} title="Surat Yasin" subtitle="Surat ke-36 • 83 ayat" onClick={() => open(36)} />
      <BigTile
        icon={Sun}
        title="Surat Al-Kahfi"
        subtitle={friday ? 'Hari ini Jumat: sunnah dibaca hari ini' : 'Sunnah dibaca pada hari Jumat'}
        onClick={() => open(18)}
      />
      <BigTile icon={Moon} title="Surat Al-Mulk" subtitle="Dibaca sebelum tidur" onClick={() => open(67)} />
      <BigTile
        icon={List}
        title="Juz 'Amma"
        subtitle="Surat-surat pendek (juz 30)"
        onClick={() => toggle('amma')}
        expanded={openList === 'amma'}
      />
      {openList === 'amma' && <SimpleSurahList surahs={surahs.filter((s) => s.nomor >= 78)} onOpen={open} />}
      <BigTile
        icon={List}
        title="Semua Surat"
        subtitle={`${surahs.length || 114} surat`}
        onClick={() => toggle('all')}
        expanded={openList === 'all'}
      />
      {openList === 'all' && <SimpleSurahList surahs={surahs} onOpen={open} />}
    </section>
  );
}
