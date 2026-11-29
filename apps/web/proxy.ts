import type { NextRequest } from "next/server";

import { updateSession } from "@/lib/supabase/proxy";

export async function proxy(request: NextRequest) {
  return await updateSession(request);
}

export const config = {
  // Only admin routes run the proxy. The storefront stays static/ISR and
  // never touches auth cookies.
  matcher: ["/admin/:path*"],
};
