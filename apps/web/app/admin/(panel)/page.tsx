import { CakeSlice, ReceiptText, Settings } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { requireAdmin } from "@/lib/supabase/require-admin";

export const metadata: Metadata = {
  title: "Dashboard",
};

// Order numbers and shortcuts are added here later in Block 3.
export default async function AdminDashboardPage() {
  const { email } = await requireAdmin();

  return (
    <>
      <h1 className="text-2xl font-semibold">Welcome back</h1>
      <p className="mt-1 text-sm text-muted-foreground">Signed in as {email}</p>

      <div className="mt-8 grid gap-4 sm:grid-cols-2">
        <Link
          href="/admin/orders"
          className="group rounded-xl border bg-card p-5 transition-colors hover:border-primary"
        >
          <ReceiptText aria-hidden="true" className="size-6 text-primary" />
          <h2 className="mt-3 font-semibold group-hover:underline">Orders</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            See new orders and confirm, complete or cancel them.
          </p>
        </Link>
        <Link
          href="/admin/products"
          className="group rounded-xl border bg-card p-5 transition-colors hover:border-primary"
        >
          <CakeSlice aria-hidden="true" className="size-6 text-primary" />
          <h2 className="mt-3 font-semibold group-hover:underline">Products</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Add cheesecakes and change prices, photos and allergens.
          </p>
        </Link>
        <Link
          href="/admin/settings"
          className="group rounded-xl border bg-card p-5 transition-colors hover:border-primary"
        >
          <Settings aria-hidden="true" className="size-6 text-primary" />
          <h2 className="mt-3 font-semibold group-hover:underline">Settings</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            WhatsApp number, pickup discount, delivery areas and social media.
          </p>
        </Link>
      </div>
    </>
  );
}
