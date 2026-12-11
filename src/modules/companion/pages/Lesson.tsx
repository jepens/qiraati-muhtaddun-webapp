import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { DrillExercise } from '../components/exercises/DrillExercise';
import { LetterExercise } from '../components/exercises/LetterExercise';
import { ReadingExercise } from '../components/exercises/ReadingExercise';
import { PageError, PageLoading } from '../components/PageStatus';
import { useLearnProfile } from '../hooks/useLearnProfile';
import { useCompletedLessonIds, useCompleteLesson, useLessons } from '../hooks/useLessons';
import { BELAJAR_PATHS } from '../lib/journey';
import { LESSON_KIND_LABEL, parseLessonContent } from '../lib/lessonContent';
import { buildPath } from '../lib/pathLogic';
import { MixedText } from '../components/MixedText';

export default function LessonPage() {
  const { lessonId } = useParams();
  const navigate = useNavigate();
  const { user, profile, isLoading, error, refetch } = useLearnProfile();
  const lessons = useLessons(profile?.level);
  const completed = useCompletedLessonIds(user?.id);
  const complete = useCompleteLesson();

  if (isLoading) return <PageLoading />;
  if (error) return <PageError onRetry={() => refetch()} />;
  if (!user || !profile) return <Navigate to={BELAJAR_PATHS.landing} replace />;
  if (!profile.level) return <Navigate to={BELAJAR_PATHS.placement} replace />;
  if (lessons.isPending || completed.isPending) return <PageLoading />;
  if (lessons.isError || completed.isError) {
    return <PageError onRetry={() => Promise.all([lessons.refetch(), completed.refetch()])} />;
  }

  const item = buildPath(lessons.data, completed.data).find((entry) => entry.lesson.id === lessonId);
  // Unknown, from another level, or not unlocked yet: back to the path, which shows what is open.
  if (!item || item.status === 'locked') return <Navigate to={BELAJAR_PATHS.path} replace />;

  const { lesson } = item;
  const content = parseLessonContent(lesson.kind, lesson.content);
  const finishing = complete.isPending;
  const finish = () =>
    complete.mutate(
      { profile, lessonId: lesson.id },
      { onSuccess: (streak) => navigate(BELAJAR_PATHS.path, { state: { finishedLesson: lesson.title, streak: streak.current } }) }
    );

  return (
    <div className="container mx-auto max-w-xl px-4 py-6 md:py-10">
      <Link
        to={BELAJAR_PATHS.path}
        className="inline-flex items-center text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="mr-1 h-4 w-4" />
        Jalur belajar
      </Link>

      <p className="mt-4 text-sm font-medium text-muted-foreground">
        Pelajaran {lesson.order_index} · {LESSON_KIND_LABEL[lesson.kind]}
        {lesson.status === 'draft' && ' · Draf'}
      </p>
      <h1 className="mt-1 text-2xl font-bold text-foreground">
        <MixedText text={lesson.title} />
      </h1>

      {content ? (
        <>
          <p className="mt-3 text-muted-foreground">
            <MixedText text={content.intro} />
          </p>
          {/* Keyed by lesson, so exercise progress never carries over to another lesson. */}
          <div className="mt-6" key={lesson.id}>
            {content.kind === 'letter' && <LetterExercise letters={content.letters} finishing={finishing} onFinish={finish} />}
            {content.kind === 'drill' && <DrillExercise questions={content.questions} finishing={finishing} onFinish={finish} />}
            {content.kind === 'reading' && <ReadingExercise content={content} finishing={finishing} onFinish={finish} />}
          </div>
        </>
      ) : (
        <Alert className="mt-6">
          <AlertTitle>Materi ini belum bisa ditampilkan</AlertTitle>
          <AlertDescription>Isi pelajaran sedang diperbaiki. Silakan kembali ke jalur belajar.</AlertDescription>
        </Alert>
      )}

      {complete.isError && (
        <Alert variant="destructive" className="mt-6">
          <AlertDescription>Belum tersimpan. Periksa koneksi internet Anda, lalu tekan tombolnya lagi.</AlertDescription>
        </Alert>
      )}
    </div>
  );
}
