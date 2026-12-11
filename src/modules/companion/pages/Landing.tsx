import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ArrowRight, Clock, Loader2, Lock, Mic, Sprout } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { useLearnProfile, useStartLearning } from '../hooks/useLearnProfile';
import { learnerHome } from '../lib/journey';
import { captureMosqueSlug } from '../lib/mosqueSlug';
import { GuestSignInError } from '../services/learnProfileService';

const FEATURES: { icon: LucideIcon; title: string; text: string }[] = [
  {
    icon: Sprout,
    title: 'Mulai dari level Anda',
    text: 'Tes penempatan singkat. Ada jalur untuk yang belum mengenal huruf hijaiyah, termasuk saudara-saudara kita para mualaf.',
  },
  {
    icon: Clock,
    title: '10–15 menit sehari',
    text: 'Kapan pun sempat, langsung di browser HP. Tanpa kelas, tanpa jadwal, tanpa install aplikasi.',
  },
  {
    icon: Mic,
    title: 'Rekam bacaan, dapat umpan balik ramah',
    text: 'Apa yang sudah bagus, dan satu-dua hal kecil untuk dirapikan. Segera hadir.',
  },
  {
    icon: Lock,
    title: 'Privat',
    text: 'Belajar sendiri, tanpa penonton. Kemajuan Anda hanya terlihat oleh Anda.',
  },
];

function StartError({ error }: { error: unknown }) {
  const reason = error instanceof GuestSignInError ? error.reason : 'failed';

  if (reason === 'disabled') {
    return (
      <Alert>
        <AlertTitle>Belajar sebagai tamu belum dibuka</AlertTitle>
        <AlertDescription>
          Untuk sementara, silakan{' '}
          <Link to="/login" className="font-medium text-primary underline underline-offset-4">
            masuk dengan akun Google
          </Link>{' '}
          terlebih dahulu, lalu buka lagi halaman ini.
        </AlertDescription>
      </Alert>
    );
  }

  return (
    <Alert variant="destructive">
      <AlertTitle>Belum berhasil memulai</AlertTitle>
      <AlertDescription>
        {reason === 'rate-limited'
          ? 'Terlalu banyak percobaan dari jaringan ini. Silakan coba lagi beberapa menit lagi.'
          : 'Periksa koneksi internet Anda, lalu coba lagi.'}
      </AlertDescription>
    </Alert>
  );
}

export default function Landing() {
  const { search } = useLocation();
  const navigate = useNavigate();
  const { user, profile, isLoading } = useLearnProfile();
  const start = useStartLearning();
  const [mosqueSlug, setMosqueSlug] = useState<string | null>(null);

  useEffect(() => {
    setMosqueSlug(captureMosqueSlug(search));
  }, [search]);

  const handleStart = () => {
    start.mutate(mosqueSlug, { onSuccess: (created) => navigate(learnerHome(created)) });
  };

  return (
    <div className="container mx-auto max-w-2xl px-4 py-10 md:py-16">
      <p className="mb-3 inline-block rounded-full bg-primary/10 px-3 py-1 text-xs font-medium text-primary">
        Masa uji coba · gratis
      </p>
      <h1 className="text-3xl font-bold leading-tight text-foreground md:text-4xl">
        Belajar mengaji dengan pendamping pribadi
      </h1>
      <p className="mt-4 text-base text-muted-foreground md:text-lg">
        Ingin bisa membaca Al-Qur&apos;an, tapi malu memulai dari nol? Anda tidak sendirian, dan tidak pernah ada
        kata terlambat.
      </p>

      <div className="mt-8 space-y-3">
        {profile ? (
          <Button asChild size="lg" className="w-full sm:w-auto">
            <Link to={learnerHome(profile)}>
              Lanjutkan belajar
              <ArrowRight className="ml-2 h-4 w-4" />
            </Link>
          </Button>
        ) : (
          <Button size="lg" className="w-full sm:w-auto" onClick={handleStart} disabled={isLoading || start.isPending}>
            {start.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
            Mulai belajar
            {start.isPending ? null : <ArrowRight className="ml-2 h-4 w-4" />}
          </Button>
        )}
        {!profile && !user && (
          <p className="text-sm text-muted-foreground">
            Tanpa perlu membuat akun lebih dulu. Dengan memulai, Anda menyetujui{' '}
            <Link to="/syarat-ketentuan" className="underline underline-offset-4 hover:text-foreground">
              Syarat &amp; Ketentuan
            </Link>{' '}
            dan{' '}
            <Link to="/kebijakan-privasi" className="underline underline-offset-4 hover:text-foreground">
              Kebijakan Privasi
            </Link>
            .
          </p>
        )}
        {start.isError && <StartError error={start.error} />}
      </div>

      <ul className="mt-10 grid gap-5 sm:grid-cols-2">
        {FEATURES.map(({ icon: Icon, title, text }) => (
          <li key={title} className="flex gap-3">
            <Icon className="mt-0.5 h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
            <div>
              <h2 className="font-semibold text-foreground">{title}</h2>
              <p className="mt-1 text-sm text-muted-foreground">{text}</p>
            </div>
          </li>
        ))}
      </ul>

      <figure className="mt-12 border-l-2 border-primary/40 pl-4">
        <blockquote className="text-sm italic text-muted-foreground">
          &ldquo;Sebaik-baik kalian adalah orang yang mempelajari Al-Qur&apos;an dan mengajarkannya.&rdquo;
        </blockquote>
        <figcaption className="mt-1 text-xs text-muted-foreground">HR. Bukhari</figcaption>
      </figure>
    </div>
  );
}
