import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { publicEnv } from "@/lib/env";
import type { Database } from "@/lib/database.types";

/** Supabase client acting as the signed-in user (RLS applies). Server-only. */
export async function createClient() {
  const cookieStore = await cookies();
  return createServerClient<Database>(publicEnv.url, publicEnv.key, {
    cookies: {
      getAll: () => cookieStore.getAll(),
      setAll: (toSet) => {
        try {
          toSet.forEach(({ name, value, options }) => cookieStore.set(name, value, options));
        } catch {
          // Called from a Server Component: cookies are read-only there; proxy.ts refreshes sessions.
        }
      },
    },
  });
}

/** Returns the client plus the verified user (from JWT claims), or user: null. */
export async function getSessionUser() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;
  if (!claims?.sub) return { supabase, user: null };
  return { supabase, user: { id: claims.sub, email: String(claims.email ?? "") } };
}
