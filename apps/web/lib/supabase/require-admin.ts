import { redirect } from "next/navigation";

import { createAuthClient } from "./server";

/**
 * Second layer of admin protection, after proxy.ts.
 * Call it at the top of every admin page and every admin Server Action:
 * the proxy does not run for Server Actions, so this check is what stops them.
 *
 * Returns the session-aware Supabase client so the caller can query as the admin.
 */
export async function requireAdmin() {
  const supabase = await createAuthClient();
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;

  if (!claims || claims.app_metadata?.role !== "admin") {
    redirect("/admin/login");
  }

  return { supabase, userId: claims.sub, email: claims.email ?? "" };
}
