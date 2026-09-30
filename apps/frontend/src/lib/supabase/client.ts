import { createClient } from "@supabase/supabase-js";

/**
 * Anon-key Supabase client — the only way `lib/data` reaches the catalog.
 * Components never call this directly; they go through `lib/data`.
 *
 * Requires NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY in
 * .env.local (see .env.example); calling this without them throws. The key
 * is RLS-restricted to public browsing and placing orders — writes need an
 * admin session (`public.is_admin()`), so the service role key belongs in
 * neither app.
 */
export function getSupabaseClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !anonKey) {
    throw new Error(
      "Supabase is not configured yet — set NEXT_PUBLIC_SUPABASE_URL and " +
        "NEXT_PUBLIC_SUPABASE_ANON_KEY in .env.local once the project is connected."
    );
  }

  return createClient(url, anonKey);
}
