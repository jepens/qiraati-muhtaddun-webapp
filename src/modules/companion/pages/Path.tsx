import { Link, Navigate, useLocation } from 'react-router-dom';
import { ArrowRight, BookOpen, BookOpenCheck, Flame, Loader2, PartyPopper, RotateCcw } from 'lucide-react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { LessonList } from '../components/LessonList';
import { PageError, PageLoading } from '../components/PageStatus';
import { useLearnProfile } from '../hooks/useLearnProfile';
import { useAdvanceLevel, useCompletedLessonIds, useLessons } from '../hooks/useLessons';
import { BELAJAR_PATHS } from '../lib/journey';
import { buildPath, isLevelComplete, nextLesson, nextLevel } from '../lib/pathLogic';
import { LEVEL_INFO } from '../lib/placement';
import { jakartaDate, visibleStreak } from '../lib/streak';
import { MixedText } from '../components/MixedText';

interface PathState {
  justPlaced?: boolean;
  finishedLesson?: string;
  streak?: number;
}

export default function Path() {
  const state = (useLocation().state ?? {}) as PathState;
  const { user, profile, isLoading, error, refetch } = useLearnProfile();
  const lessons = useLessons(profile?.level);
  const completed = useCompletedLessonIds(user?.id);
  const advance = useAdvanceLevel();

  if (isLoading) return <PageLoading />;
  if (error) return <PageError onRetry={() => refetch()} />;
  if (!user || !profile) return <Navigate to={BELAJAR_PATHS.landing} replace />;
  if (!profile.level) return <Navigate to={BELAJAR_PATHS.placement} replace />;
  if (lessons.isPending || completed.isPending) return <PageLoading />;
  if (lessons.isError || completed.isError) {
    return <PageError onRetry={() => Promise.all([lessons.refetch(), completed.refetch()])} />;
  }

  const level = LEVEL_INFO[profile.level];
  const path = buildPath(lessons.data, completed.data);
  const upcoming = nextLesson(path);
  const levelDone = isLevelComplete(path);
  const following = nextLevel(profile.level);
  const doneCount = path.filter((item) => item.status === 'done').length;
  const streak = visibleStreak(
    { current: profile.streak_current, best: profile.streak_best, lastDate: profile.last_activity_date },
    jakartaDate()
  );
  const showsDrafts = path.some((item) => item.lesson.status === 'draft');

  return (
    <div className="container mx-auto max-w-xl space-y-6 px-4 py-8 md:py-12">
      <div>
        <p className="text-sm font-medium text-muted-foreground">
          {state.justPlaced ? 'Hasil tes penempatan' : 'Jalur belajar Anda'}
        </p>
        <h1 className="mt-1 text-2xl font-bold text-foreground md:text-3xl">
          Level {profile.level}: {level.title}
        </h1>
        <p className="mt-2 text-muted-foreground">{level.description}</p>
      </div>

      {state.finishedLesson && (
        <Alert role="status">
          <PartyPopper className="h-4 w-4" />
          <AlertTitle>Alhamdulillah, &ldquo;<MixedText text={state.finishedLesson} />&rdquo; selesai</AlertTitle>
          <AlertDescription>
            {state.streak && state.streak > 1
              ? `Sudah ${state.streak} hari berturut-turut Anda belajar. Pertahankan!`
              : 'Langkah kecil setiap hari lebih baik daripada banyak sekaligus.'}
          </AlertDescription>
        </Alert>
      )}

      {path.length > 0 && (
        <div className="grid grid-cols-2 gap-3">
          <div className="rounded-lg border p-3">
            <Flame className="h-5 w-5 text-orange-500" aria-hidden="true" />
            <p className="mt-1 text-xl font-bold text-foreground">{streak} hari</p>
            <p className="text-xs text-muted-foreground">belajar berturut-turut</p>
          </div>
          <div className="rounded-lg border p-3">
            <BookOpenCheck className="h-5 w-5 text-primary" aria-hidden="true" />
            <p className="mt-1 text-xl font-bold text-foreground">
              {doneCount}/{path.length}
            </p>
            <p className="text-xs text-muted-foreground">pelajaran selesai</p>
          </div>
          <Link
            to={BELAJAR_PATHS.progress}
            className="col-span-2 inline-flex items-center justify-end text-sm font-medium text-primary hover:underline"
          >
            Lihat kemajuan lengkap
            <ArrowRight className="ml-1 h-4 w-4" />
          </Link>
        </div>
      )}

      {upcoming && (
        <Button asChild size="lg" className="w-full">
          <Link to={`/belajar/pelajaran/${upcoming.id}`}>
            {/* One flex item, so the spaces around the Arabic words survive the button's flex layout. */}
            <span>
              {doneCount === 0 ? 'Mulai' : 'Lanjutkan'}: <MixedText text={upcoming.title} />
            </span>
            <ArrowRight className="ml-2 h-4 w-4" />
          </Link>
        </Button>
      )}

      {levelDone && (
        <Card className="border-primary">
          <CardHeader>
            <CardTitle className="text-lg">Masya Allah, level {profile.level} selesai</CardTitle>
            <CardDescription>
              {following
                ? `Berikutnya: level ${following}, ${LEVEL_INFO[following].title.toLowerCase()}.`
                : 'Anda sudah menyelesaikan semua level. Terus jaga bacaan Anda setiap hari.'}
            </CardDescription>
          </CardHeader>
          {following && (
            <CardContent className="space-y-3">
              <Button onClick={() => advance.mutate({ userId: user.id, level: following })} disabled={advance.isPending}>
                {advance.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Lanjut ke level {following}
              </Button>
              {advance.isError && <p className="text-sm text-destructive">Belum tersimpan. Coba lagi.</p>}
            </CardContent>
          )}
        </Card>
      )}

      {showsDrafts && (
        <Alert>
          <AlertTitle>Pratinjau draf</AlertTitle>
          <AlertDescription>
            Pelajaran bertanda &ldquo;Draf&rdquo; hanya terlihat oleh admin. Pelajar baru melihatnya setelah diterbitkan.
          </AlertDescription>
        </Alert>
      )}

      {path.length > 0 ? (
        <LessonList path={path} />
      ) : (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg">
              <BookOpen className="h-5 w-5 text-primary" aria-hidden="true" />
              Pelajaran sedang disiapkan
            </CardTitle>
            <CardDescription>
              Materi untuk level ini sedang kami susun dan tinjau. Insya Allah segera hadir di halaman ini.
            </CardDescription>
          </CardHeader>
        </Card>
      )}

      <Button asChild variant="ghost" size="sm">
        <Link to={`${BELAJAR_PATHS.placement}?ulang=1`}>
          <RotateCcw className="mr-2 h-4 w-4" />
          Ulangi tes penempatan
        </Link>
      </Button>

      {user.is_anonymous && (
        <p className="text-sm text-muted-foreground">
          Anda belajar sebagai tamu: kemajuan tersimpan di browser ini. Menyambungkan ke akun akan segera tersedia.
        </p>
      )}
    </div>
  );
}
