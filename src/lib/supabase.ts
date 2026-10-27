import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

// Null when .env.local has no Supabase keys; the login form then says so.
// Each browser tab keeps its own login (sessionStorage), so an admin and a QA user can work
// side by side; with the shared default, the last login would silently take over every tab.
export const supabase: SupabaseClient | null = url && key
  ? createClient(url, key, { auth: { storage: typeof window === 'undefined' ? undefined : window.sessionStorage } })
  : null;
