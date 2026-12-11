import { Info } from 'lucide-react';
import { useAuth } from '@/hooks/use-auth';
import { canPostScore } from '@/lib/gameScores';

/**
 * Tells a guest (anonymous user from /belajar) that their score is not kept, before they play
 * and on the result screen. Renders nothing for visitors and permanent accounts.
 */
export function GuestScoreNotice({ className = '' }: { className?: string }) {
  const { user } = useAuth();
  if (!user || canPostScore(user)) return null;

  return (
    <p
      className={`mx-auto flex max-w-md items-start gap-2 rounded-lg border border-border/60 bg-muted/40 px-3 py-2 text-left text-sm text-muted-foreground ${className}`}
    >
      <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
      <span>
        Anda bermain sebagai tamu, jadi skor tidak disimpan dan tidak masuk papan peringkat. Papan peringkat hanya
        untuk akun terdaftar.
      </span>
    </p>
  );
}
