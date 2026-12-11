import { useState } from 'react';
import { ArrowLeft, ArrowRight, Check } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { LetterItem } from '../../lib/lessonContent';
import { MixedText } from '../MixedText';

interface Props {
  letters: LetterItem[];
  finishing: boolean;
  onFinish: () => void;
}

/** One letter at a time: shape, how it is read with fathah, and where it is pronounced. */
export function LetterExercise({ letters, finishing, onFinish }: Props) {
  const [index, setIndex] = useState(0);
  const letter = letters[index];
  const isLast = index === letters.length - 1;

  return (
    <div>
      <p className="text-sm text-muted-foreground" aria-live="polite">
        Huruf {index + 1} dari {letters.length}
      </p>

      <div className="mt-3 rounded-xl border bg-card p-6 text-center">
        <p className="font-arabic text-8xl leading-tight text-foreground" lang="ar" aria-label={`Huruf ${letter.name}`}>
          {letter.char}
        </p>
        <p className="mt-2 text-xl font-semibold text-foreground">{letter.name}</p>
        <div className="mt-5 flex items-center justify-center gap-4">
          <span className="font-arabic text-5xl text-primary" lang="ar">
            {letter.voweled}
          </span>
          <span className="text-muted-foreground">dibaca</span>
          <span className="text-2xl font-semibold text-foreground">&ldquo;{letter.sound}&rdquo;</span>
        </div>
      </div>

      <p className="mt-4 text-sm text-foreground">
        <MixedText text={letter.tip} />
      </p>
      <p className="mt-2 text-sm text-muted-foreground">
        Ucapkan dengan suara beberapa kali: &ldquo;{letter.sound}&rdquo;.
      </p>

      <div className="mt-8 flex items-center justify-between gap-3">
        {index > 0 ? (
          <Button variant="ghost" onClick={() => setIndex(index - 1)} disabled={finishing}>
            <ArrowLeft className="mr-2 h-4 w-4" />
            Sebelumnya
          </Button>
        ) : (
          <span />
        )}
        {isLast ? (
          <Button onClick={onFinish} disabled={finishing}>
            <Check className="mr-2 h-4 w-4" />
            Selesai
          </Button>
        ) : (
          <Button onClick={() => setIndex(index + 1)}>
            Berikutnya
            <ArrowRight className="ml-2 h-4 w-4" />
          </Button>
        )}
      </div>
    </div>
  );
}
