import { Link, Navigate } from 'react-router-dom';
import { ArrowLeft, BookOpenCheck, CalendarDays, Flame, Trophy } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { Progress } from '@/components/ui/progress';
import { GuestSaveCard } from '../components/GuestSaveCard';
import { MixedText } from '../components/MixedText';
import { PageError, PageLoading } from '../components/PageStatus';
import { useLearnProfile } from '../hooks/useLearnProfile';
import { useAllLessons, useCompletions } from '../hooks/useLessons';
import { BELAJAR_PATHS } from '../lib/journey';
import { LEVEL_INFO } from '../lib/placement';
import { formatWibDay, HIJAIYAH, knownLetters, LEVELS, levelProgress, recentCompletions, studyDays } from '../lib/progress';
import { jakartaDate, visibleStreak } from '../lib/streak';

function Stat({ icon: Icon, iconClass, value, label }: { icon: LucideIcon; iconClass: string; value: string; label: string }) {
  return (
    <div className="rounded-lg border p-3">
      <Icon className={`h-5 w-5 ${iconClass}`} aria-hidden="true" />
      <p className="mt-1 text-xl font-bold text-foreground">{value}</p>
      <p className="text-xs text-muted-foreground">{label}</p>
    </div>
  );
}

export default function ProgressPage() {
  const { user, profile, isLoading, error, refetch } = useLearnProfile();
  const lessons = useAllLessons();
  const completions = useCompletions(user?.id);

  if (isLoading) return <PageLoading />;
  if (error) return <PageError onRetry={() => refetch()} />;
  if (!user || !profile) return <Navigate to={BELAJAR_PATHS.landing} replace />;
  if (!profile.level) return <Navigate to={BELAJAR_PATHS.placement} replace />;
  if (lessons.isPending || completions.isPending) return <PageLoading />;
  if (lessons.isError || completions.isError) {
    return <PageError onRetry={() => Promise.all([lessons.refetch(), completions.refetch()])} />;
  }

  const completedIds = new Set(completions.data.map((completion) => completion.lesson_id));
  const perLevel = levelProgress(lessons.data, completedIds);
  const lessonsDone = LEVELS.reduce((sum, level) => sum + perLevel[level].done, 0);
  const known = knownLetters(profile.level, lessons.data, completedIds);
  const recent = recentCompletions(completions.data, lessons.data);
  const streakNow = visibleStreak(
    { current: profile.streak_current, best: profile.streak_best, lastDate: profile.last_activity_date },
    jakartaDate()
  );

  return (
    <div className="container mx-auto max-w-xl space-y-8 px-4 py-6 md:py-10">
      <div>
        <Link to={BELAJAR_PATHS.path} className="inline-flex items-center text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="mr-1 h-4 w-4" />
          Jalur belajar
        </Link>
        <h1 className="mt-4 text-2xl font-bold text-foreground md:text-3xl">Kemajuan belajar</h1>
        <p className="mt-1 text-muted-foreground">
          Level Anda sekarang: {profile.level}, {LEVEL_INFO[profile.level].title.toLowerCase()}.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <Stat icon={Flame} iconClass="text-orange-500" value={`${streakNow} hari`} label="belajar berturut-turut" />
        <Stat icon={Trophy} iconClass="text-amber-500" value={`${profile.streak_best} hari`} label="rekor berturut-turut" />
        <Stat icon={BookOpenCheck} iconClass="text-primary" value={String(lessonsDone)} label="pelajaran selesai" />
        <Stat icon={CalendarDays} iconClass="text-primary" value={String(studyDays(completions.data))} label="hari belajar" />
      </div>

      {user.is_anonymous && <GuestSaveCard />}

      <section aria-labelledby="huruf-heading">
        <h2 id="huruf-heading" className="text-lg font-semibold text-foreground">
          Huruf hijaiyah
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          {known.size === HIJAIYAH.length
            ? 'Semua huruf hijaiyah sudah Anda kenal.'
            : `${known.size} dari ${HIJAIYAH.length} huruf sudah Anda kenal.`}
        </p>
        <ul className="mt-3 grid grid-cols-6 gap-2 sm:grid-cols-8" dir="rtl" aria-label="Huruf hijaiyah yang sudah dikenal">
          {HIJAIYAH.map((char) => {
            const isKnown = known.has(char);
            return (
              <li
                key={char}
                lang="ar"
                aria-label={`${char}, ${isKnown ? 'sudah dikenal' : 'belum'}`}
                className={`flex aspect-square items-center justify-center rounded-lg border font-arabic text-2xl ${
                  isKnown ? 'border-primary bg-primary/10 text-foreground' : 'border-dashed text-muted-foreground/50'
                }`}
              >
                {char}
              </li>
            );
          })}
        </ul>
      </section>

      <section aria-labelledby="level-heading">
        <h2 id="level-heading" className="text-lg font-semibold text-foreground">
          Per level
        </h2>
        <ul className="mt-3 space-y-4">
          {LEVELS.map((level) => {
            const { done, total } = perLevel[level];
            return (
              <li key={level}>
                <div className="flex items-baseline justify-between gap-3 text-sm">
                  <span className="font-medium text-foreground">
                    Level {level}: {LEVEL_INFO[level].title}
                    {level === profile.level && <span className="ml-2 text-xs font-normal text-primary">level Anda</span>}
                  </span>
                  <span className="shrink-0 text-muted-foreground">{total === 0 ? 'segera hadir' : `${done}/${total}`}</span>
                </div>
                <Progress
                  value={total === 0 ? 0 : (done / total) * 100}
                  className="mt-2 h-2"
                  aria-label={`Level ${level}: ${done} dari ${total} pelajaran selesai`}
                />
              </li>
            );
          })}
        </ul>
      </section>

      <section aria-labelledby="recent-heading">
        <h2 id="recent-heading" className="text-lg font-semibold text-foreground">
          Terakhir diselesaikan
        </h2>
        {recent.length === 0 ? (
          <p className="mt-2 text-sm text-muted-foreground">
            Belum ada pelajaran yang selesai.{' '}
            <Link to={BELAJAR_PATHS.path} className="font-medium text-primary underline underline-offset-4">
              Mulai dari jalur belajar
            </Link>
            .
          </p>
        ) : (
          <ul className="mt-3 divide-y rounded-lg border">
            {recent.map(({ lesson, completedAt }) => (
              <li key={lesson.id} className="flex items-center justify-between gap-3 px-3 py-2.5 text-sm">
                <span className="min-w-0 truncate text-foreground">
                  <MixedText text={lesson.title} />
                </span>
                <span className="shrink-0 text-xs text-muted-foreground">{formatWibDay(completedAt)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
