import { Link, Navigate, useLocation } from 'react-router-dom';
import { BookOpen, RotateCcw } from 'lucide-react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { PageError, PageLoading } from '../components/PageStatus';
import { useLearnProfile } from '../hooks/useLearnProfile';
import { BELAJAR_PATHS } from '../lib/journey';
import { LEVEL_INFO } from '../lib/placement';

// The lesson list and its unlock logic come in phase 4 (tasks/plan.md, T17–T18). Until then this
// page confirms the placement result.
export default function Path() {
  const { state } = useLocation();
  const { user, profile, isLoading, error, refetch } = useLearnProfile();

  if (isLoading) return <PageLoading />;
  if (error) return <PageError onRetry={() => refetch()} />;
  if (!user || !profile) return <Navigate to={BELAJAR_PATHS.landing} replace />;
  if (!profile.level) return <Navigate to={BELAJAR_PATHS.placement} replace />;

  const level = LEVEL_INFO[profile.level];
  const justPlaced = (state as { justPlaced?: boolean } | null)?.justPlaced === true;

  return (
    <div className="container mx-auto max-w-xl space-y-6 px-4 py-8 md:py-12">
      <div>
        <p className="text-sm font-medium text-muted-foreground">
          {justPlaced ? 'Hasil tes penempatan' : 'Jalur belajar Anda'}
        </p>
        <h1 className="mt-1 text-2xl font-bold text-foreground md:text-3xl">
          Level {profile.level}: {level.title}
        </h1>
        <p className="mt-2 text-muted-foreground">{level.description}</p>
      </div>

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
        <CardContent>
          <Button asChild variant="outline" size="sm">
            <Link to={`${BELAJAR_PATHS.placement}?ulang=1`}>
              <RotateCcw className="mr-2 h-4 w-4" />
              Ulangi tes penempatan
            </Link>
          </Button>
        </CardContent>
      </Card>

      {user.is_anonymous && (
        <Alert>
          <AlertTitle>Anda belajar sebagai tamu</AlertTitle>
          <AlertDescription>
            Kemajuan Anda tersimpan untuk browser ini. Jangan keluar akun atau menghapus data browser, supaya
            kemajuan tidak hilang. Menyambungkan ke akun akan segera tersedia.
          </AlertDescription>
        </Alert>
      )}
    </div>
  );
}
