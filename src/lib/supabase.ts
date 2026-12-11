import { createClient } from '@supabase/supabase-js';
import { captureLinkError } from './identityLink';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseKey) {
  throw new Error('Missing Supabase environment variables');
}

// Must run before the client is created: a failed or cancelled guest-to-Google link returns an
// error in the URL, and supabase-js would drop the guest's session on reading it. See identityLink.ts.
captureLinkError();

export const supabase = createClient(supabaseUrl, supabaseKey); 