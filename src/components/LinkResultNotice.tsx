import { useEffect, useRef, useState } from 'react';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { useAuth } from '@/hooks/use-auth';
import { useToast } from '@/hooks/use-toast';
import { clearLinkPending, isLinkPending, takeLinkResult } from '@/lib/identityLink';

/**
 * Tells the user how linking their guest account to Google went, after the redirect back from
 * Google. Mounted once in App.
 */
export function LinkResultNotice() {
  const { user, isLoading, signInWithGoogle } = useAuth();
  const { toast } = useToast();
  const [alreadyLinked, setAlreadyLinked] = useState(false);
  // Checked once per page load, as soon as the session is known. Checking again later could clear
  // a link that is just being started (the user object can change before the page leaves for Google).
  const checked = useRef(false);

  useEffect(() => {
    if (isLoading || checked.current) return;
    checked.current = true;

    const result = takeLinkResult();
    if (result) {
      clearLinkPending();
      if (result.code === 'identity_already_exists') {
        setAlreadyLinked(true);
      } else if (result.error === 'access_denied' || result.code === 'access_denied') {
        toast({ title: 'Penyambungan dibatalkan', description: 'Anda tetap belajar sebagai tamu, dan kemajuan Anda aman.' });
      } else {
        toast({
          variant: 'destructive',
          title: 'Akun belum tersambung',
          description: 'Silakan coba lagi nanti. Kemajuan Anda sebagai tamu tetap aman.',
        });
      }
      return;
    }

    // No error came back. If a link was pending, the user is either linked now or came back from
    // Google without finishing (the Back button), in which case they are still a guest.
    if (!isLinkPending()) return;
    clearLinkPending();
    if (user && !user.is_anonymous) {
      toast({
        title: 'Akun tersambung ke Google',
        description: 'Kemajuan Anda kini tersimpan di akun Google dan bisa dibuka di perangkat lain.',
      });
    }
  }, [isLoading, user, toast]);

  return (
    <AlertDialog open={alreadyLinked} onOpenChange={setAlreadyLinked}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Akun Google ini sudah terdaftar</AlertDialogTitle>
          <AlertDialogDescription>
            Akun Google yang Anda pilih sudah pernah dipakai di situs ini, jadi tidak bisa disambungkan ke akun tamu.
            Anda bisa tetap belajar sebagai tamu, atau masuk dengan akun Google itu. Bila masuk, kemajuan Anda sebagai
            tamu tidak ikut pindah.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Tetap sebagai tamu</AlertDialogCancel>
          <AlertDialogAction onClick={() => void signInWithGoogle()}>Masuk dengan akun itu</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
