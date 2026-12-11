import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '@/hooks/use-auth';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Loader2 } from 'lucide-react';
import { GoogleIcon } from '@/components/GoogleIcon';
import { LinkGoogleButton } from '@/components/LinkGoogleButton';

const Login = () => {
  const { user, signInWithGoogle, error: authError, isLoading } = useAuth();
  const isGuest = !!user?.is_anonymous;
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleGoogleLogin = async () => {
    try {
      setIsSubmitting(true);
      await signInWithGoogle();
      // Redirect is handled by Supabase OAuth flow
    } catch (err) {
      console.error('Google login failed:', err);
      setIsSubmitting(false);
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-background p-4">
      <Card className="w-full max-w-md shadow-xl">
        <CardHeader className="space-y-1 text-center">
          <CardTitle className="text-2xl font-bold">
            {isGuest ? 'Simpan kemajuan Anda' : 'Selamat Datang'}
          </CardTitle>
          <p className="text-sm text-muted-foreground">
            {isGuest
              ? 'Anda sedang memakai akun tamu. Sambungkan ke akun Google supaya kemajuan Anda tidak hilang.'
              : 'Silakan masuk untuk melanjutkan'}
          </p>
        </CardHeader>
        <CardContent>
          {authError && (
            <Alert variant="destructive" className="mb-4">
              <AlertDescription>{authError}</AlertDescription>
            </Alert>
          )}

          <div className="space-y-4">
            {isGuest && (
              <>
                <LinkGoogleButton returnPath="/" size="lg" className="w-full gap-3 py-6 text-base" />
                <p className="text-center text-sm text-muted-foreground">
                  Sudah pernah masuk dengan Google di situs ini? Masuk saja dengan akun itu. Kemajuan akun tamu ini tidak
                  ikut pindah.
                </p>
              </>
            )}
            <Button
              variant="outline"
              className="w-full py-6 flex items-center justify-center gap-3 text-base font-medium transition-transform hover:scale-[1.02]"
              onClick={handleGoogleLogin}
              disabled={isSubmitting}
            >
              {isSubmitting ? (
                <Loader2 className="h-5 w-5 animate-spin" />
              ) : (
                <GoogleIcon />
              )}
              {isGuest ? 'Masuk dengan akun itu' : 'Masuk dengan Google'}
            </Button>
            <p className="text-center text-xs text-muted-foreground">
              Dengan masuk{isGuest ? ' atau menyambungkan' : ''}, Anda menyetujui{' '}
              <Link to="/syarat-ketentuan" className="underline underline-offset-4 hover:text-foreground">Syarat &amp; Ketentuan</Link>{' '}
              dan{' '}
              <Link to="/kebijakan-privasi" className="underline underline-offset-4 hover:text-foreground">Kebijakan Privasi</Link>.
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

export default Login; 