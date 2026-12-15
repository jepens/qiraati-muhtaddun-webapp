import { memo } from 'react';
import type { ReactNode } from 'react';
import { Bookmark, BookmarkCheck, BookOpenText, Copy, Pause, Play, Share2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { hasSajdahMark } from '@/utils/quranMeta';
import { ARABIC_FONT_SIZE, READING_TEXT_CLASS } from '@/lib/readerSettings';
import type { ReaderFontSize } from '@/lib/readerSettings';

export interface AyatText {
  nomorAyat: number;
  teksArab: string;
  teksLatin: string;
  teksIndonesia: string;
}

interface AyatCardProps {
  ayat: AyatText;
  surahNumber: number;
  isPlaying: boolean;
  isBookmarked: boolean;
  /** Sorotan sementara untuk ayat yang dibuka lewat tautan #ayat-N. */
  isHighlighted: boolean;
  fontSize: ReaderFontSize;
  /** Smart Mode menampilkan teks rata tengah. */
  centered: boolean;
  showTransliteration: boolean;
  showTranslation: boolean;
  /** Tampilan sederhana: hanya Putar dan Tandai, besar dan berlabel. */
  simple?: boolean;
  onPlay: (ayatNumber: number) => void;
  onToggleBookmark: (ayat: AyatText) => void;
  onTafsir: (ayatNumber: number) => void;
  onCopy: (ayat: AyatText) => void;
  onShare: (ayat: AyatText) => void;
}

interface ActionButtonProps {
  label: string;
  onClick: () => void;
  className?: string;
  pressed?: boolean;
  children: ReactNode;
}

/** Tombol ikon 44px: cukup besar untuk jari, dengan nama yang terbaca pembaca layar. */
const ActionButton = ({ label, onClick, className, pressed, children }: ActionButtonProps) => (
  <Button
    type="button"
    variant="ghost"
    size="icon"
    aria-label={label}
    aria-pressed={pressed}
    title={label}
    onClick={onClick}
    className={cn(
      'h-11 w-11 text-muted-foreground hover:bg-secondary hover:text-foreground [&_svg]:size-5',
      className
    )}
  >
    {children}
  </Button>
);

const AyatCardComponent = ({
  ayat,
  surahNumber,
  isPlaying,
  isBookmarked,
  isHighlighted,
  fontSize,
  centered,
  showTransliteration,
  showTranslation,
  simple = false,
  onPlay,
  onToggleBookmark,
  onTafsir,
  onCopy,
  onShare,
}: AyatCardProps) => {
  const number = ayat.nomorAyat;
  const sajdah = hasSajdahMark(ayat.teksArab);
  const sajdahBadge = (
    <span
      className="ml-auto inline-flex items-center gap-1 rounded-full border border-gold/50 bg-gold/10 px-2.5 py-1 text-xs font-medium text-gold"
      title="Ayat sajdah: disunnahkan sujud tilawah setelah membaca atau mendengar ayat ini"
    >
      <span aria-hidden="true" className="font-arabic text-base leading-none">۩</span>
      Ayat Sajdah
      <span className="sr-only">, disunnahkan sujud tilawah</span>
    </span>
  );
  const readingText = READING_TEXT_CLASS[fontSize];

  return (
    <div
      id={`ayat-${number}`}
      data-ayat-number={number}
      data-surah-number={surahNumber}
      className={cn(
        // scroll-mt: beri jarak dari bilah lengket saat ayat digulir ke atas layar.
        'scroll-mt-20 rounded-xl border p-3 transition-colors duration-300 sm:p-4 md:p-5',
        isPlaying
          ? 'border-primary/40 border-l-2 border-l-primary bg-primary/5 shadow-sm shadow-primary/10'
          : 'border-border/30 bg-card',
        isHighlighted && 'ring-2 ring-gold/70'
      )}
    >
      {simple ? (
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <span
            className={cn(
              'flex h-11 w-11 shrink-0 items-center justify-center rounded-full border-2 text-base font-semibold text-primary',
              isPlaying ? 'animate-pulse border-primary bg-primary/15' : 'border-primary/60'
            )}
          >
            <span className="sr-only">Ayat </span>
            {number}
          </span>
          <Button
            type="button"
            variant={isPlaying ? 'default' : 'outline'}
            className="h-11 gap-2 px-4 text-base"
            aria-label={isPlaying ? `Jeda ayat ${number}` : `Putar ayat ${number}`}
            onClick={() => onPlay(number)}
          >
            {isPlaying ? <Pause aria-hidden="true" /> : <Play aria-hidden="true" />}
            {isPlaying ? 'Jeda' : 'Putar'}
          </Button>
          <Button
            type="button"
            variant="outline"
            className={cn('h-11 gap-2 px-4 text-base', isBookmarked && 'text-bookmark hover:text-bookmark')}
            aria-label={isBookmarked ? `Hapus bookmark ayat ${number}` : `Bookmark ayat ${number}`}
            aria-pressed={isBookmarked}
            onClick={() => onToggleBookmark(ayat)}
          >
            {isBookmarked ? <BookmarkCheck aria-hidden="true" /> : <Bookmark aria-hidden="true" />}
            {isBookmarked ? 'Ditandai' : 'Tandai'}
          </Button>
          {sajdah && sajdahBadge}
        </div>
      ) : (
        <div className="mb-3 flex flex-wrap items-center">
          <span
            className={cn(
              'mr-1 flex h-9 w-9 shrink-0 items-center justify-center rounded-full border-2 text-sm font-semibold text-primary transition-colors duration-300',
              isPlaying ? 'animate-pulse border-primary bg-primary/15' : 'border-primary/60'
            )}
          >
            <span className="sr-only">Ayat </span>
            {number}
          </span>
  
          <ActionButton
            label={isPlaying ? `Jeda ayat ${number}` : `Putar ayat ${number}`}
            onClick={() => onPlay(number)}
            className={isPlaying ? 'text-primary hover:text-primary' : undefined}
          >
            {isPlaying ? <Pause aria-hidden="true" /> : <Play aria-hidden="true" />}
          </ActionButton>
  
          <ActionButton
            label={isBookmarked ? `Hapus bookmark ayat ${number}` : `Bookmark ayat ${number}`}
            pressed={isBookmarked}
            onClick={() => onToggleBookmark(ayat)}
            className={isBookmarked ? 'text-bookmark hover:text-bookmark' : undefined}
          >
            {isBookmarked ? <BookmarkCheck aria-hidden="true" /> : <Bookmark aria-hidden="true" />}
          </ActionButton>
  
          <ActionButton label={`Tafsir ayat ${number}`} onClick={() => onTafsir(number)}>
            <BookOpenText aria-hidden="true" />
          </ActionButton>
  
          <ActionButton label={`Salin ayat ${number}`} onClick={() => onCopy(ayat)}>
            <Copy aria-hidden="true" />
          </ActionButton>
  
          <ActionButton label={`Bagikan ayat ${number}`} onClick={() => onShare(ayat)}>
            <Share2 aria-hidden="true" />
          </ActionButton>
  
          {sajdah && sajdahBadge}
        </div>
      )}

      <p
        lang="ar"
        dir="rtl"
        className={cn('mb-3 font-arabic leading-[2.2] text-foreground', centered ? 'text-center' : 'text-right')}
        style={{ fontSize: ARABIC_FONT_SIZE[fontSize] }}
      >
        {ayat.teksArab}
      </p>

      {showTransliteration && (
        <p className={cn('mb-2 break-words italic leading-relaxed text-muted-foreground', readingText, centered && 'text-center')}>
          {ayat.teksLatin}
        </p>
      )}

      {showTranslation && (
        <p className={cn('break-words leading-relaxed text-foreground/90', readingText, centered && 'text-center')}>
          {ayat.teksIndonesia}
        </p>
      )}
    </div>
  );
};

/** Di-memo: saat audio pindah ayat, hanya dua kartu yang dirender ulang, bukan seluruh surat. */
export const AyatCard = memo(AyatCardComponent);
