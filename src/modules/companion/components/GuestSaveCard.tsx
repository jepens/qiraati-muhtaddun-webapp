import { Link } from 'react-router-dom';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { LinkGoogleButton } from '@/components/LinkGoogleButton';

/** Invites a guest learner to keep their progress by linking a Google account. */
export function GuestSaveCard() {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg">Simpan kemajuan Anda</CardTitle>
        <CardDescription>
          Saat ini kemajuan Anda hanya tersimpan di browser ini. Sambungkan ke akun Google supaya tidak hilang dan bisa
          dilanjutkan di HP atau komputer lain. Semua yang sudah Anda pelajari tetap tercatat.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <LinkGoogleButton variant="outline" className="w-full gap-2 sm:w-auto" />
        <p className="text-xs text-muted-foreground">
          Dengan menyambungkan, Anda menyetujui{' '}
          <Link to="/syarat-ketentuan" className="underline underline-offset-4 hover:text-foreground">
            Syarat &amp; Ketentuan
          </Link>{' '}
          dan{' '}
          <Link to="/kebijakan-privasi" className="underline underline-offset-4 hover:text-foreground">
            Kebijakan Privasi
          </Link>
          .
        </p>
      </CardContent>
    </Card>
  );
}
