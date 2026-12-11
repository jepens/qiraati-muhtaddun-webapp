import { useEffect, useRef, useState } from 'react';
import { ArrowRight, Check, CheckCircle2, RotateCcw, XCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { hasArabic, type DrillQuestion } from '../../lib/lessonContent';
import { MixedText } from '../MixedText';

interface Props {
  questions: DrillQuestion[];
  finishing: boolean;
  onFinish: () => void;
}

/** Multiple choice, answered one question at a time with immediate, gentle feedback. */
export function DrillExercise({ questions, finishing, onFinish }: Props) {
  const [index, setIndex] = useState(0);
  const [chosen, setChosen] = useState<number | null>(null);
  const [correctCount, setCorrectCount] = useState(0);
  const [done, setDone] = useState(false);
  const nextRef = useRef<HTMLButtonElement>(null);

  // The options turn disabled once answered; keep keyboard and screen-reader users in place.
  useEffect(() => {
    if (chosen !== null) nextRef.current?.focus();
  }, [chosen]);

  const restart = () => {
    setIndex(0);
    setChosen(null);
    setCorrectCount(0);
    setDone(false);
  };

  if (done) {
    const allRight = correctCount === questions.length;
    return (
      <div className="rounded-xl border bg-card p-6 text-center">
        <p className="text-4xl font-bold text-foreground">
          {correctCount}/{questions.length}
        </p>
        <p className="mt-2 text-foreground">
          {allRight ? 'Masya Allah, semuanya benar!' : 'Bagus, Anda sudah berlatih. Yang keliru akan makin mudah jika diulang.'}
        </p>
        <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:justify-center">
          {!allRight && (
            <Button variant="outline" onClick={restart} disabled={finishing}>
              <RotateCcw className="mr-2 h-4 w-4" />
              Ulangi latihan
            </Button>
          )}
          <Button onClick={onFinish} disabled={finishing}>
            <Check className="mr-2 h-4 w-4" />
            Selesai
          </Button>
        </div>
      </div>
    );
  }

  const question = questions[index];
  const answered = chosen !== null;
  const isRight = chosen === question.answer;

  const choose = (option: number) => {
    if (answered) return;
    setChosen(option);
    if (option === question.answer) setCorrectCount((count) => count + 1);
  };

  const next = () => {
    if (index === questions.length - 1) {
      setDone(true);
      return;
    }
    setIndex(index + 1);
    setChosen(null);
  };

  return (
    <div>
      <p className="text-sm text-muted-foreground">
        Soal {index + 1} dari {questions.length}
      </p>
      <h2 className="mt-2 text-lg font-semibold text-foreground">
        <MixedText text={question.prompt} />
      </h2>
      {question.display && (
        <p className="mt-3 text-center font-arabic text-7xl leading-tight text-foreground" lang="ar">
          {question.display}
        </p>
      )}

      <div className="mt-5 grid gap-3" role="group" aria-label="Pilihan jawaban">
        {question.options.map((option, i) => {
          const arabic = hasArabic(option);
          const state = !answered ? 'idle' : i === question.answer ? 'right' : i === chosen ? 'wrong' : 'idle';
          return (
            <button
              key={option}
              type="button"
              onClick={() => choose(i)}
              disabled={answered}
              aria-pressed={chosen === i}
              className={`flex min-h-14 items-center justify-between gap-3 rounded-lg border px-4 py-3 text-left transition-colors disabled:cursor-default ${
                state === 'right'
                  ? 'border-primary bg-primary/10'
                  : state === 'wrong'
                    ? 'border-destructive bg-destructive/10'
                    : 'border-border hover:bg-muted/50'
              }`}
            >
              <span className={arabic ? 'font-arabic text-3xl text-foreground' : 'text-base text-foreground'} lang={arabic ? 'ar' : undefined}>
                {option}
              </span>
              {state === 'right' && <CheckCircle2 className="h-5 w-5 shrink-0 text-primary" aria-label="Jawaban benar" />}
              {state === 'wrong' && <XCircle className="h-5 w-5 shrink-0 text-destructive" aria-label="Pilihan Anda" />}
            </button>
          );
        })}
      </div>

      {answered && (
        <div className="mt-5 space-y-4" role="status">
          <p className="text-foreground">
            <span className="font-semibold">{isRight ? 'Benar.' : 'Belum tepat.'}</span>{' '}
            <MixedText text={question.explain ?? (isRight ? '' : `Jawabannya: ${question.options[question.answer]}.`)} />
          </p>
          <div className="flex justify-end">
            <Button ref={nextRef} onClick={next}>
              {index === questions.length - 1 ? 'Lihat hasil' : 'Lanjut'}
              <ArrowRight className="ml-2 h-4 w-4" />
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
