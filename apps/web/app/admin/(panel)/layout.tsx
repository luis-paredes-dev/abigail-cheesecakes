import { ExternalLink, LogOut } from "lucide-react";
import Link from "next/link";

import { signOut } from "@/app/admin/actions";
import { AdminNav } from "@/components/admin/admin-nav";
import { OrdersLiveUpdates } from "@/components/admin/orders-live-updates";
import { Button } from "@/components/ui/button";
import { Toaster } from "@/components/ui/toast";
import { requireAdmin } from "@/lib/supabase/require-admin";

/**
 * Shell for every admin page except login: header, navigation and pop-up messages.
 *
 * ⚠️ This check only protects the first page load. Layouts don't re-run on every
 * navigation, so each admin page and Server Action still calls requireAdmin() itself.
 */
export default async function AdminPanelLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  await requireAdmin();

  return (
    <Toaster>
      {/* New-order pop-ups on every admin page. */}
      <OrdersLiveUpdates />
      <header className="sticky top-0 z-40 border-b bg-background/90 backdrop-blur">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-4 pt-3">
          <Link href="/admin" className="font-semibold">
            Abigail&apos;s Cheesecakes{" "}
            <span className="font-normal text-muted-foreground">Admin</span>
          </Link>
          <div className="flex items-center gap-1">
            <a
              href="/"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-sm hover:bg-muted"
            >
              <ExternalLink aria-hidden="true" className="size-4" />
              <span className="hidden sm:inline">View site</span>
              <span className="sr-only sm:hidden">View site</span>
            </a>
            <form action={signOut}>
              <Button type="submit" variant="ghost">
                <LogOut aria-hidden="true" />
                <span className="hidden sm:inline">Sign out</span>
                <span className="sr-only sm:hidden">Sign out</span>
              </Button>
            </form>
          </div>
        </div>
        <AdminNav />
      </header>

      <main id="main" className="mx-auto w-full max-w-5xl flex-1 px-4 py-8">
        {children}
      </main>
    </Toaster>
  );
}
