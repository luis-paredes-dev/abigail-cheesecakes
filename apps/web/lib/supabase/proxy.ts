import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

import { getSupabaseEnv } from "./env";

/** Admin pages a visitor can open without being logged in. */
const PUBLIC_ADMIN_PATHS = ["/admin/login"];

/**
 * Refreshes the admin session cookie and redirects visitors who aren't admins.
 *
 * This is a convenience layer only. The real security boundary is RLS in
 * Postgres; admin pages and Server Actions must also check the user themselves.
 */
export async function updateSession(request: NextRequest) {
  const { url, publishableKey } = getSupabaseEnv();
  let response = NextResponse.next({ request });

  const supabase = createServerClient(url, publishableKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet, headers) {
        cookiesToSet.forEach(({ name, value }) => {
          request.cookies.set(name, value);
        });
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) => {
          response.cookies.set(name, value, options);
        });
        Object.entries(headers).forEach(([key, value]) => {
          response.headers.set(key, value);
        });
      },
    },
  });

  // Do not add code between createServerClient and getClaims():
  // getClaims() is what refreshes an expiring session. Removing or moving it
  // causes admins to be logged out at random.
  const { data } = await supabase.auth.getClaims();
  const isAdmin = data?.claims.app_metadata?.role === "admin";

  const isPublicPath = PUBLIC_ADMIN_PATHS.includes(request.nextUrl.pathname);
  if (!isAdmin && !isPublicPath) {
    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = "/admin/login";
    loginUrl.search = "";
    return NextResponse.redirect(loginUrl);
  }

  // Return this exact response: it carries the refreshed session cookies.
  return response;
}
