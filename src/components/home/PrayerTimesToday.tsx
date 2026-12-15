import { Link } from 'react-router-dom';
import { ChevronRight, Clock } from 'lucide-react';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';
import { DAILY_PRAYERS, formatDuration } from '@/lib/prayerTimes';
import { useTodayPrayerTimes } from '@/hooks/useTodayPrayerTimes';

const MONTHS = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
];

/** Kartu beranda: lima waktu shalat hari ini dan shalat berikutnya. */
export const PrayerTimesToday = () => {
  const { location, today, nextPrayer, isLoading, isError } = useTodayPrayerTimes();

  return (
    <section aria-labelledby="home-prayer-title" className="rounded-xl border border-border bg-card p-4 md:p-6">
      <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1">
        <h2 id="home-prayer-title" className="flex items-center gap-2 text-balance text-lg font-bold text-foreground md:text-xl">
          <Clock className="h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
          Jadwal Sholat Hari Ini
        </h2>
        <Link
          to="/jadwal-sholat"
          className="flex min-h-11 shrink-0 items-center gap-1 rounded-md text-sm font-medium text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          Sebulan
          <ChevronRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      </div>
      <p className="text-sm text-muted-foreground">
        {today && (
          <>
            {today.hari}, {today.tanggal} {MONTHS[Number(today.tanggal_lengkap.split('-')[1]) - 1]} •{' '}
          </>
        )}
        {location.city}
      </p>

      {isLoading ? (
        <div role="status" aria-busy="true" aria-label="Memuat jadwal sholat" className="mt-4 space-y-3">
          <Skeleton className="h-12 w-full" />
          <div className="grid gap-1.5 min-[360px]:grid-cols-5 sm:gap-3">
            {DAILY_PRAYERS.map((prayer) => (
              <Skeleton key={prayer.key} className="h-10 min-[360px]:h-16" />
            ))}
          </div>
        </div>
      ) : isError || !today || !nextPrayer ? (
        <p className="mt-4 rounded-lg bg-secondary px-4 py-3 text-sm text-muted-foreground">
          Jadwal sholat belum bisa dimuat. Periksa koneksi internet Anda, lalu buka halaman{' '}
          <Link to="/jadwal-sholat" className="font-medium text-primary underline underline-offset-2">
            Jadwal Sholat
          </Link>
          .
        </p>
      ) : (
        <>
          <p className="mt-4 flex flex-wrap items-baseline justify-between gap-x-3 rounded-lg bg-primary/10 px-4 py-3">
            <span>
              <span className="text-sm text-muted-foreground">Berikutnya</span>{' '}
              <strong className="text-lg font-bold text-primary">
                {nextPrayer.label} {nextPrayer.time}
              </strong>
            </span>
            <span className="text-sm text-muted-foreground">
              {nextPrayer.isTomorrow ? 'besok, ' : ''}
              {formatDuration(nextPrayer.minutesUntil)} lagi
            </span>
          </p>

          {/* Lima kolom butuh lebar minimal 360px; di layar lebih sempit tampil sebagai baris. */}
          <ol className="mt-3 grid gap-1.5 min-[360px]:grid-cols-5 sm:gap-3">
            {DAILY_PRAYERS.map((prayer) => {
              const isNext = prayer.key === nextPrayer.key;
              return (
                <li
                  key={prayer.key}
                  className={cn(
                    'flex items-center justify-between rounded-lg border px-3 py-2',
                    'min-[360px]:block min-[360px]:px-1 min-[360px]:py-2.5 min-[360px]:text-center',
                    isNext ? 'border-primary bg-primary/10' : 'border-border bg-background'
                  )}
                >
                  <span className={cn('block text-sm font-medium min-[360px]:text-xs sm:text-sm', isNext ? 'text-primary' : 'text-muted-foreground')}>
                    {prayer.label}
                  </span>
                  <span className={cn('block text-base font-bold tabular-nums min-[360px]:mt-0.5 sm:text-xl', isNext ? 'text-primary' : 'text-foreground')}>
                    {today[prayer.key]}
                  </span>
                  {isNext && <span className="sr-only">(berikutnya)</span>}
                </li>
              );
            })}
          </ol>
        </>
      )}
    </section>
  );
};
