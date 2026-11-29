import type { Database } from "@abigail/database";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

import { getSupabaseEnv } from "./env";

/**
 * Supabase client for admin Server Components and Server Actions.
 *
 * Unlike `getDb()` (storefront, no session), this client reads the logged-in
 * user's session from cookies, so RLS sees them as an authenticated admin.
 * Create a new one per request — never store it in a module-level variable.
 */
export async function createAuthClient() {
  const { url, publishableKey } = getSupabaseEnv();
  const cookieStore = await cookies();

  return createServerClient<Database>(url, publishableKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) => {
            cookieStore.set(name, value, options);
          });
        } catch {
          // Called from a Server Component, which can't write cookies.
          // Safe to ignore: proxy.ts refreshes the session on every admin request.
        }
      },
    },
  });
}
