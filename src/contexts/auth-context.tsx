import { createContext } from 'react';
import type { User } from '@supabase/supabase-js';

export interface AuthContextType {
    user: User | null;
    role: 'admin' | 'user' | null;
    isAdmin: boolean;
    isLoading: boolean;
    error: string | null;
    signIn: (email: string, password: string) => Promise<void>;
    signInWithGoogle: () => Promise<void>;
    /**
     * Link the current (guest) user to a Google account, keeping their data; redirects to Google
     * and back to returnPath (default: the current page). Resolves true when the browser is leaving
     * for Google, false when it could not start (the reason has been shown to the user).
     */
    linkGoogle: (returnPath?: string) => Promise<boolean>;
    signOut: () => Promise<void>;
    isAuthenticated: boolean;
}

export const AuthContext = createContext<AuthContextType | undefined>(undefined);
