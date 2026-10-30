import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

// A storage key unique to this browser tab (kept in sessionStorage, so it survives reloads).
// Supabase announces sign-ins and token refreshes to every tab using the same key; with a shared
// key, switching to a tab signed in as someone else made this tab reload.
function tabStorageKey() {
  const s = window.sessionStorage;
  let id = s.getItem('opc-tab-id');
  if (!id) {
    id = Math.random().toString(36).slice(2) + Date.now().toString(36);
    s.setItem('opc-tab-id', id);
    // Keep a login saved under the old shared key, so this update does not sign anyone out.
    const old = Object.keys(s).find((k) => k.startsWith('sb-') && k.endsWith('-auth-token'));
    if (old) {
      s.setItem(`opc-auth-${id}`, s.getItem(old) ?? '');
      s.removeItem(old);
    }
  }
  return `opc-auth-${id}`;
}

// Null when .env.local has no Supabase keys; the login form then says so.
// Each browser tab keeps its own login (sessionStorage), so an admin and a QA user can work
// side by side; with the shared default, the last login would silently take over every tab.
export const supabase: SupabaseClient | null =
  url && key
    ? createClient(
        url,
        key,
        typeof window === 'undefined'
          ? {}
          : { auth: { storage: window.sessionStorage, storageKey: tabStorageKey() } },
      )
    : null;
