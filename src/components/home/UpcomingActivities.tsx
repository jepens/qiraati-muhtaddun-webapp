import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { CalendarDays, ChevronRight } from 'lucide-react';
import { Skeleton } from '@/components/ui/skeleton';
import { useActivities } from '@/hooks/use-activities';
import { toIsoDate } from '@/lib/prayerTimes';

const MAX_ITEMS = 3;
const SHORT_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

const relativeDayLabel = (isoDate: string, todayIso: string, tomorrowIso: string): string | null => {
  if (isoDate === todayIso) return 'Hari ini';
  if (isoDate === tomorrowIso) return 'Besok';
  return null;
};

/** Kartu beranda: kegiatan aktif terdekat mulai hari ini. */
export const UpcomingActivities = () => {
  const { activities, isLoading, error } = useActivities();

  const { upcoming, todayIso, tomorrowIso } = useMemo(() => {
    const now = new Date();
    const today = toIsoDate(now);
    const tomorrow = toIsoDate(new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1));
    return {
      todayIso: today,
      tomorrowIso: tomorrow,
      upcoming: activities
        // `date` berformat YYYY-MM-DD, jadi perbandingan teks sama dengan perbandingan tanggal.
        .filter((activity) => activity.is_active && activity.date.slice(0, 10) >= today)
        .sort((a, b) => a.date.localeCompare(b.date) || a.time.localeCompare(b.time))
        .slice(0, MAX_ITEMS),
    };
  }, [activities]);

  return (
    <section aria-labelledby="home-activities-title" className="rounded-xl border border-border bg-card p-4 md:p-6">
      <div className="flex items-start justify-between gap-3">
        <h2 id="home-activities-title" className="flex items-center gap-2 text-balance text-lg font-bold text-foreground md:text-xl">
          <CalendarDays className="h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
          Kegiatan Terdekat
        </h2>
        <Link
          to="/kegiatan"
          className="flex min-h-11 shrink-0 items-center gap-1 rounded-md text-sm font-medium text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          Semua
          <ChevronRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      </div>

      {isLoading ? (
        <div role="status" aria-busy="true" aria-label="Memuat kegiatan" className="mt-2 space-y-3">
          {Array.from({ length: 2 }).map((_, index) => (
            <Skeleton key={index} className="h-16 w-full" />
          ))}
        </div>
      ) : error ? (
        <p className="mt-2 rounded-lg bg-secondary px-4 py-3 text-sm text-muted-foreground">
          Daftar kegiatan belum bisa dimuat. Silakan coba lagi nanti.
        </p>
      ) : upcoming.length === 0 ? (
        <p className="mt-2 rounded-lg bg-secondary px-4 py-3 text-sm text-muted-foreground">
          Belum ada kegiatan terjadwal dalam waktu dekat.
        </p>
      ) : (
        <ul className="mt-2 divide-y divide-border">
          {upcoming.map((activity) => {
            const isoDate = activity.date.slice(0, 10);
            const [, month, day] = isoDate.split('-').map(Number);
            const relative = relativeDayLabel(isoDate, todayIso, tomorrowIso);
            return (
              <li key={activity.id} className="flex items-center gap-4 py-3">
                <div className="flex h-14 w-14 shrink-0 flex-col items-center justify-center rounded-lg bg-primary/10 text-primary">
                  <span className="text-xl font-bold leading-none tabular-nums">{day}</span>
                  <span className="mt-1 text-xs font-medium uppercase leading-none">{SHORT_MONTHS[month - 1]}</span>
                </div>
                <div className="min-w-0">
                  <p className="font-semibold text-foreground">{activity.title}</p>
                  <p className="text-sm text-muted-foreground">
                    {relative && <span className="font-medium text-primary">{relative} • </span>}
                    {activity.time.slice(0, 5)} • {activity.location}
                  </p>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
};
