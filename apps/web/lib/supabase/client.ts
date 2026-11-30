import type { Database } from "@abigail/database";
import { createBrowserClient } from "@supabase/ssr";

import { getSupabaseEnv } from "./env";

/**
 * Supabase client for admin code running in the browser (photo uploads).
 * It uses the admin's login cookies, so Storage's admin-only rules apply.
 */
export function createBrowserAuthClient() {
  const { url, publishableKey } = getSupabaseEnv();
  return createBrowserClient<Database>(url, publishableKey);
}
