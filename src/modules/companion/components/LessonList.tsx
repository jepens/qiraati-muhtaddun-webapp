import { Link } from 'react-router-dom';
import { CheckCircle2, Lock, PlayCircle } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { LESSON_KIND_LABEL } from '../lib/lessonContent';
import type { LessonStatus, PathItem } from '../lib/pathLogic';
import type { Lesson } from '../types';
import { MixedText } from './MixedText';

const STATUS: Record<LessonStatus, { icon: LucideIcon; label: string; className: string }> = {
  done: { icon: CheckCircle2, label: 'Selesai', className: 'text-primary' },
  next: { icon: PlayCircle, label: 'Berikutnya', className: 'text-primary' },
  locked: { icon: Lock, label: 'Terkunci', className: 'text-muted-foreground' },
};

export function LessonList({ path }: { path: PathItem<Lesson>[] }) {
  return (
    <ol className="space-y-2" aria-label="Daftar pelajaran">
      {path.map(({ lesson, status }) => {
        const { icon: Icon, label, className } = STATUS[status];
        const body = (
          <>
            <Icon className={`h-6 w-6 shrink-0 ${className}`} aria-hidden="true" />
            <div className="min-w-0 flex-1">
              <p className="text-xs text-muted-foreground">
                Pelajaran {lesson.order_index} · {LESSON_KIND_LABEL[lesson.kind]}
                <span className="sr-only"> · {label}</span>
              </p>
              <p className="truncate font-medium text-foreground">
                <MixedText text={lesson.title} />
              </p>
            </div>
            {lesson.status === 'draft' && (
              <span className="shrink-0 rounded bg-amber-500/15 px-2 py-0.5 text-xs font-medium text-amber-600 dark:text-amber-400">
                Draf
              </span>
            )}
          </>
        );
        const base = 'flex items-center gap-3 rounded-lg border p-3';
        return (
          <li key={lesson.id}>
            {status === 'locked' ? (
              <div className={`${base} border-dashed opacity-60`} aria-disabled="true">
                {body}
              </div>
            ) : (
              <Link
                to={`/belajar/pelajaran/${lesson.id}`}
                className={`${base} transition-colors hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                  status === 'next' ? 'border-primary' : ''
                }`}
              >
                {body}
              </Link>
            )}
          </li>
        );
      })}
    </ol>
  );
}
