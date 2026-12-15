import { createClient } from '@supabase/supabase-js';
import { captureLinkError } from './identityLink';
import { browserSupabaseKey } from './supabaseKey';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
// Kunci publishable; kunci anon lama hanya cadangan selama peralihan (lihat supabaseKey.ts).
const supabaseKey = browserSupabaseKey({
  VITE_SUPABASE_PUBLISHABLE_KEY: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
  VITE_SUPABASE_ANON_KEY: import.meta.env.VITE_SUPABASE_ANON_KEY,
});

if (!supabaseUrl || !supabaseKey) {
  throw new Error('Missing Supabase environment variables');
}

// Must run before the client is created: a failed or cancelled guest-to-Google link returns an
// error in the URL, and supabase-js would drop the guest's session on reading it. See identityLink.ts.
captureLinkError();

export const supabase = createClient(supabaseUrl, supabaseKey); 