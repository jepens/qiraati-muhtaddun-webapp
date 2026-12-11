import { useState } from 'react';
import { Loader2 } from 'lucide-react';
import { Button, type ButtonProps } from '@/components/ui/button';
import { GoogleIcon } from '@/components/GoogleIcon';
import { useAuth } from '@/hooks/use-auth';

interface LinkGoogleButtonProps extends Omit<ButtonProps, 'onClick' | 'children'> {
  /** Page to come back to after Google; defaults to the current page. */
  returnPath?: string;
  label?: string;
}

/** Links the current guest account to Google (keeping all its data). Leaves the page for Google. */
export function LinkGoogleButton({ returnPath, label = 'Sambungkan ke Google', disabled, ...props }: LinkGoogleButtonProps) {
  const { linkGoogle } = useAuth();
  const [isRedirecting, setIsRedirecting] = useState(false);

  const handleClick = async () => {
    setIsRedirecting(true);
    // On success the page is about to unload, so the spinner stays until it does.
    if (!(await linkGoogle(returnPath))) setIsRedirecting(false);
  };

  return (
    <Button {...props} onClick={handleClick} disabled={disabled || isRedirecting}>
      {isRedirecting ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <GoogleIcon className="h-4 w-4" />}
      {label}
    </Button>
  );
}
