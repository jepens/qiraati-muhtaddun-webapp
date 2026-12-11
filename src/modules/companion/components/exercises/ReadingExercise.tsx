import { Check, Mic } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { ReadingContent } from '../../lib/lessonContent';
import { MixedText } from '../MixedText';

interface Props {
  content: ReadingContent;
  finishing: boolean;
  onFinish: () => void;
}

// Until recording and AI feedback arrive (MVP plan phase 3), the learner reads aloud on their
// own and marks the lesson done, so reading lessons do not block the rest of the path.
export function ReadingExercise({ content, finishing, onFinish }: Props) {
  return (
    <div>
      <div className="rounded-xl border bg-card px-4 py-8">
        <p className="text-center font-arabic text-4xl leading-[2.2] text-foreground md:text-5xl" dir="rtl" lang="ar">
          {content.text}
        </p>
      </div>
      {content.tip && (
        <p className="mt-4 text-sm text-foreground">
          <MixedText text={content.tip} />
        </p>
      )}

      <div className="mt-5 flex gap-3 rounded-lg bg-muted/50 p-4 text-sm text-muted-foreground">
        <Mic className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
        <p>
          Rekam bacaan dan umpan balik pendamping segera hadir. Untuk sekarang, bacalah dengan suara beberapa kali
          sampai lancar, lalu tandai selesai.
        </p>
      </div>

      <div className="mt-8 flex justify-end">
        <Button onClick={onFinish} disabled={finishing}>
          <Check className="mr-2 h-4 w-4" />
          Sudah saya baca
        </Button>
      </div>
    </div>
  );
}
