import { Loader2, RefreshCw } from 'lucide-react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';

export function PageLoading() {
  return (
    <div className="flex min-h-[50vh] items-center justify-center" role="status" aria-label="Memuat">
      <Loader2 className="h-8 w-8 animate-spin text-primary" />
    </div>
  );
}

export function PageError({ onRetry }: { onRetry: () => void }) {
  return (
    <div className="container mx-auto max-w-xl px-4 py-12">
      <Alert variant="destructive">
        <AlertTitle>Data belajar belum bisa dimuat</AlertTitle>
        <AlertDescription className="space-y-3">
          <p>Periksa koneksi internet Anda, lalu coba lagi.</p>
          <Button variant="outline" size="sm" onClick={onRetry}>
            <RefreshCw className="mr-2 h-4 w-4" />
            Coba lagi
          </Button>
        </AlertDescription>
      </Alert>
    </div>
  );
}
