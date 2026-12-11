import { useState } from 'react';
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Loader2 } from 'lucide-react';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { PageError, PageLoading } from '../components/PageStatus';
import { useLearnProfile, useSavePlacement } from '../hooks/useLearnProfile';
import { BELAJAR_PATHS } from '../lib/journey';
import { isPlacementAnswers, PLACEMENT_QUESTIONS } from '../lib/placement';
import type { PlacementAnswers } from '../types';

export default function Placement() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const { user, profile, isLoading, error, refetch } = useLearnProfile();
  const save = useSavePlacement();
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState<Partial<PlacementAnswers>>({});

  if (isLoading) return <PageLoading />;
  if (error) return <PageError onRetry={() => refetch()} />;
  if (!user || !profile) return <Navigate to={BELAJAR_PATHS.landing} replace />;
  // Reloading or going back must not repeat a finished test; retaking is an explicit choice.
  if (profile.level && params.get('ulang') !== '1') return <Navigate to={BELAJAR_PATHS.path} replace />;

  const question = PLACEMENT_QUESTIONS[step];
  const selected = answers[question.id];
  const isLast = step === PLACEMENT_QUESTIONS.length - 1;

  const handleNext = () => {
    if (!isLast) {
      setStep(step + 1);
      return;
    }
    if (!isPlacementAnswers(answers)) return;
    save.mutate(
      { userId: user.id, answers },
      { onSuccess: () => navigate(BELAJAR_PATHS.path, { replace: true, state: { justPlaced: true } }) }
    );
  };

  return (
    <div className="container mx-auto max-w-xl px-4 py-8 md:py-12">
      <p className="text-sm font-medium text-muted-foreground">
        Tes penempatan · pertanyaan {step + 1} dari {PLACEMENT_QUESTIONS.length}
      </p>
      <Progress
        value={((step + 1) / PLACEMENT_QUESTIONS.length) * 100}
        className="mt-2 h-2"
        aria-label={`Pertanyaan ${step + 1} dari ${PLACEMENT_QUESTIONS.length}`}
      />

      <h1 id="placement-question" className="mt-6 text-xl font-bold leading-snug text-foreground md:text-2xl">
        {question.title}
      </h1>
      {question.sample && (
        <p className="mt-3 font-arabic text-3xl leading-loose text-foreground" dir="rtl" lang="ar">
          {question.sample}
        </p>
      )}

      <RadioGroup
        key={question.id}
        value={selected ?? ''}
        onValueChange={(value) => setAnswers((current) => ({ ...current, [question.id]: value }))}
        aria-labelledby="placement-question"
        className="mt-6 gap-3"
      >
        {question.options.map((option) => {
          const id = `${question.id}-${option.value}`;
          const checked = selected === option.value;
          return (
            <label
              key={option.value}
              htmlFor={id}
              className={`flex cursor-pointer items-center gap-3 rounded-lg border p-4 transition-colors ${
                checked ? 'border-primary bg-primary/5' : 'border-border hover:bg-muted/50'
              }`}
            >
              <RadioGroupItem value={option.value} id={id} />
              <span className="text-base text-foreground">{option.label}</span>
            </label>
          );
        })}
      </RadioGroup>

      {save.isError && (
        <Alert variant="destructive" className="mt-6">
          <AlertDescription>Hasil tes belum tersimpan. Periksa koneksi internet Anda, lalu coba lagi.</AlertDescription>
        </Alert>
      )}

      <div className="mt-8 flex items-center justify-between gap-3">
        {step > 0 ? (
          <Button variant="ghost" onClick={() => setStep(step - 1)} disabled={save.isPending}>
            <ArrowLeft className="mr-2 h-4 w-4" />
            Kembali
          </Button>
        ) : (
          <span />
        )}
        <Button onClick={handleNext} disabled={!selected || save.isPending}>
          {save.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          {isLast ? 'Lihat hasil' : 'Lanjut'}
          {!save.isPending && <ArrowRight className="ml-2 h-4 w-4" />}
        </Button>
      </div>
    </div>
  );
}
