import React, { useState, useEffect, useRef } from 'react';
import { supabase } from '@/lib/supabase';
import type { User } from '@supabase/supabase-js';
import { AuthContext } from '@/contexts/auth-context';
import { toast } from '@/hooks/use-toast';
import { clearLinkPending, markLinkPending, missingGoogleProfile } from '@/lib/identityLink';

interface AuthProviderProps {
    children: React.ReactNode;
}

export const AuthProvider: React.FC<AuthProviderProps> = ({ children }) => {
    const [user, setUser] = useState<User | null>(null);
    const [role, setRole] = useState<'admin' | 'user' | null>(null);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    // The user whose role is loaded (or loading); lets repeated auth events for the same user
    // pass without reloading.
    const roleUserId = useRef<string | null>(null);
    // The user whose Google name and photo were last filled in (once per page load).
    const profileFilledFor = useRef<string | null>(null);

    const fetchRole = async (userId: string) => {
        try {
            const { data, error } = await supabase
                .from('profiles')
                .select('role')
                .eq('id', userId)
                .single();

            if (error) {
                console.error('Error fetching role:', error);
                return;
            }
            if (data) {
                setRole(data.role as 'admin' | 'user');
            }
        } catch (err) {
            console.error('Error fetching role failed:', err);
        }
    };

    useEffect(() => {
        // Get initial session
        const initSession = async () => {
            const { data: { session } } = await supabase.auth.getSession();
            setUser(session?.user ?? null);
            if (session?.user) {
                roleUserId.current = session.user.id;
                await fetchRole(session.user.id);
            }
            setIsLoading(false);
        };
        initSession();

        // Listen for auth changes.
        //
        // supabase-js runs this callback while it holds its auth lock (on page load with a stored
        // session, among others). Any Supabase call awaited here needs that same lock to read the
        // session, so awaiting fetchRole() deadlocked: every visit with a saved login hung on the
        // loading screen. The callback therefore only records the user and defers the query.
        //
        // SIGNED_IN also fires when the tab regains focus. Showing the loading state for the same
        // user unmounted running games and lessons, so the role is reloaded only when the user
        // actually changes.
        const {
            data: { subscription },
        } = supabase.auth.onAuthStateChange((_event, session) => {
            const nextUser = session?.user ?? null;
            setUser(nextUser);
            if (!nextUser) {
                roleUserId.current = null;
                setRole(null);
                setIsLoading(false);
                return;
            }
            if (nextUser.id === roleUserId.current) return;
            roleUserId.current = nextUser.id;
            setIsLoading(true);
            setTimeout(() => {
                void fetchRole(nextUser.id).finally(() => setIsLoading(false));
            }, 0);
        });

        return () => subscription.unsubscribe();
    }, []);

    // A guest who linked Google keeps their account, but Supabase does not copy the Google name
    // and photo into it the way a Google sign-up does. Copy them once, so the navbar and the game
    // leaderboard show the name. Runs outside the auth callback (which holds the auth lock).
    useEffect(() => {
        if (!user || profileFilledFor.current === user.id) return;
        const missing = missingGoogleProfile(user);
        if (!missing) return;
        profileFilledFor.current = user.id;
        void supabase.auth.updateUser({ data: missing }).then(({ error: updateError }) => {
            if (updateError) console.error('Error copying the Google profile:', updateError);
        });
    }, [user]);

    const signIn = async (email: string, password: string) => {
        try {
            setError(null);
            const { error: signInError } = await supabase.auth.signInWithPassword({
                email,
                password,
            });

            if (signInError) throw signInError;
        } catch (err) {
            console.error('Error signing in:', err);
            setError('Failed to sign in');
            throw err;
        }
    };

    const signInWithGoogle = async () => {
        try {
            setError(null);
            const { error: signInError } = await supabase.auth.signInWithOAuth({
                provider: 'google',
                options: {
                    queryParams: {
                        access_type: 'offline',
                        prompt: 'consent',
                    },
                    redirectTo: `${window.location.origin}/`,
                },
            });
            if (signInError) throw signInError;
        } catch (err: any) {
            console.error('Error signing in with Google:', err);
            setError(err.message || 'Failed to sign in with Google');
            throw err;
        }
    };

    // Turns a guest (anonymous user) into a Google account without changing the user id, so every
    // bookmark, score and lesson stays theirs. The outcome after the redirect back is shown by
    // LinkResultNotice; an error before the redirect is shown here.
    const linkGoogle = async (returnPath?: string) => {
        markLinkPending();
        const { error: linkError } = await supabase.auth.linkIdentity({
            provider: 'google',
            options: {
                redirectTo: `${window.location.origin}${returnPath ?? window.location.pathname}`,
                queryParams: { prompt: 'select_account' },
            },
        });
        if (!linkError) return true; // the browser is on its way to Google
        clearLinkPending();
        console.error('Error linking Google account:', linkError);
        toast({
            variant: 'destructive',
            title: 'Akun belum bisa disambungkan',
            description:
                linkError.code === 'manual_linking_disabled'
                    ? 'Fitur menyambungkan akun belum diaktifkan oleh pengelola situs.'
                    : 'Periksa koneksi internet Anda, lalu coba lagi. Kemajuan Anda tetap aman.',
        });
        return false;
    };

    const signOut = async () => {
        try {
            setError(null);
            const { error: signOutError } = await supabase.auth.signOut();
            if (signOutError) throw signOutError;
            setRole(null);
        } catch (err) {
            console.error('Error signing out:', err);
            setError('Failed to sign out');
            throw err;
        }
    };

    const value = {
        user,
        role,
        isAdmin: role === 'admin',
        isLoading,
        error,
        signIn,
        signInWithGoogle,
        linkGoogle,
        signOut,
        isAuthenticated: !!user,
    };

    return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};
