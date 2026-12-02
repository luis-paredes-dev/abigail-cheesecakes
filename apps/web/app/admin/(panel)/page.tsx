import {
  CakeSlice,
  CircleCheck,
  ReceiptText,
  Settings,
  TriangleAlert,
  type LucideIcon,
} from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import {
  countOrdersByStatus,
  countOrdersSince,
  getAllProducts,
  getOrders,
  getSalesTotal,
  getShopSettings,
  getTopProduct,
} from "@abigail/database";
import { formatPrice } from "@abigail/shared";

import { daysAgo, formatOrderTime, startOfShopDay, startOfShopMonth } from "@/lib/shop-time";
import { requireAdmin } from "@/lib/supabase/require-admin";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Dashboard",
};

function StatCard({
  label,
  value,
  detail,
  href,
  highlight = false,
}: {
  label: string;
  value: string;
  detail?: string;
  href?: string;
  /** Draws attention, e.g. when orders are waiting. */
  highlight?: boolean;
}) {
  const body = (
    <>
      <p className="text-sm text-muted-foreground">{label}</p>
      <p className="mt-1 truncate text-2xl font-semibold tabular-nums">{value}</p>
      {detail && <p className="mt-0.5 truncate text-sm text-muted-foreground">{detail}</p>}
    </>
  );
  const className = cn(
    "block rounded-xl border bg-card p-4",
    highlight && "border-amber-300 bg-amber-50",
    href && "transition-colors hover:border-primary",
  );
  return href ? (
    <Link href={href} className={className}>
      {body}
    </Link>
  ) : (
    <div className={className}>{body}</div>
  );
}

const SHORTCUTS: { href: string; title: string; text: string; icon: LucideIcon }[] = [
  {
    href: "/admin/orders",
    title: "Orders",
    text: "See new orders and confirm, complete or cancel them.",
    icon: ReceiptText,
  },
  {
    href: "/admin/products",
    title: "Products",
    text: "Add cheesecakes and change prices, photos and allergens.",
    icon: CakeSlice,
  },
  {
    href: "/admin/settings",
    title: "Settings",
    text: "WhatsApp number, pickup discount, delivery areas and social media.",
    icon: Settings,
  },
];

/** The admin home page: today's numbers, what needs attention, and shortcuts. */
export default async function AdminDashboardPage() {
  const { supabase, email } = await requireAdmin();

  const [ordersToday, statusCounts, salesThisMonth, topProduct, pendingOrders, products, settings] =
    await Promise.all([
      countOrdersSince(supabase, startOfShopDay()),
      countOrdersByStatus(supabase),
      getSalesTotal(supabase, startOfShopMonth()),
      getTopProduct(supabase, daysAgo(30)),
      getOrders(supabase, { statuses: ["pending"], limit: 5 }),
      getAllProducts(supabase),
      getShopSettings(supabase),
    ]);

  const pending = statusCounts.pending;
  const shown = products.filter((p) => p.is_active);

  // 🔧 Setup reminders: only shown when they apply.
  const reminders: { text: string; href: string }[] = [];
  if (!settings.whatsapp_number) {
    reminders.push({
      text: "No WhatsApp number: online ordering is paused.",
      href: "/admin/settings",
    });
  }
  const noAllergens = shown.filter((p) => p.allergens === null).length;
  if (noAllergens > 0) {
    reminders.push({
      text: `${noAllergens} ${noAllergens === 1 ? "cheesecake on the site has" : "cheesecakes on the site have"} no allergen information.`,
      href: "/admin/products",
    });
  }
  const noPhoto = shown.filter((p) => !p.image_path).length;
  if (noPhoto > 0) {
    reminders.push({
      text: `${noPhoto} ${noPhoto === 1 ? "cheesecake on the site has" : "cheesecakes on the site have"} no photo.`,
      href: "/admin/products",
    });
  }
  const noSizes = shown.filter((p) => !p.product_sizes.some((s) => s.is_active)).length;
  if (noSizes > 0) {
    reminders.push({
      text: `${noSizes} ${noSizes === 1 ? "cheesecake on the site has" : "cheesecakes on the site have"} no sizes, so ${noSizes === 1 ? "it" : "they"} can't be ordered.`,
      href: "/admin/products",
    });
  }

  const allClear = pending === 0 && reminders.length === 0;

  return (
    <>
      <h1 className="text-2xl font-semibold">Welcome back</h1>
      <p className="mt-1 text-sm text-muted-foreground">Signed in as {email}</p>

      <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard
          label="Orders today"
          value={String(ordersToday)}
          href="/admin/orders?status=all&period=today"
        />
        <StatCard
          label="Waiting for you"
          value={String(pending)}
          detail={pending === 1 ? "pending order" : "pending orders"}
          href="/admin/orders?status=pending"
          highlight={pending > 0}
        />
        <StatCard
          label="Sales this month"
          value={formatPrice(salesThisMonth)}
          detail="Confirmed and completed"
        />
        <StatCard
          label="Most ordered (30 days)"
          value={topProduct ? topProduct.name : "—"}
          detail={
            topProduct
              ? `${topProduct.quantity} ${topProduct.quantity === 1 ? "cake" : "cakes"}`
              : "No orders yet"
          }
        />
      </div>

      <section aria-labelledby="attention-heading" className="mt-8">
        <h2 id="attention-heading" className="text-lg font-semibold">
          Needs your attention
        </h2>

        {allClear ? (
          <p className="mt-3 flex items-center gap-2 rounded-xl border bg-card p-4 text-sm">
            <CircleCheck aria-hidden="true" className="size-5 text-emerald-700" />
            All caught up. No pending orders and nothing to fix.
          </p>
        ) : (
          <div className="mt-3 space-y-3">
            {reminders.length > 0 && (
              <ul className="space-y-2">
                {reminders.map((reminder) => (
                  <li key={reminder.text}>
                    <Link
                      href={reminder.href}
                      className="flex items-start gap-2 rounded-xl border border-destructive/30 bg-destructive/5 p-3 text-sm hover:border-destructive/60"
                    >
                      <TriangleAlert
                        aria-hidden="true"
                        className="mt-0.5 size-4 shrink-0 text-destructive"
                      />
                      <span>{reminder.text}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}

            {pendingOrders.length > 0 && (
              <ul className="divide-y rounded-xl border bg-card">
                {pendingOrders.map((order) => (
                  <li key={order.id}>
                    <Link
                      href={`/admin/orders/${order.id}`}
                      className="flex items-center justify-between gap-4 p-4 hover:bg-muted/50"
                    >
                      <span className="min-w-0">
                        <span className="block truncate font-medium">{order.customer_name}</span>
                        <span className="text-sm text-muted-foreground">
                          {formatOrderTime(order.created_at)} ·{" "}
                          {order.fulfilment_method === "delivery" ? "Delivery" : "Pickup"}
                        </span>
                      </span>
                      <span className="shrink-0 font-semibold tabular-nums">
                        {formatPrice(order.total_pence)}
                      </span>
                    </Link>
                  </li>
                ))}
                {pending > pendingOrders.length && (
                  <li>
                    <Link
                      href="/admin/orders?status=pending"
                      className="block p-3 text-center text-sm text-primary hover:underline"
                    >
                      See all {pending} pending orders
                    </Link>
                  </li>
                )}
              </ul>
            )}
          </div>
        )}
      </section>

      <section aria-labelledby="manage-heading" className="mt-8">
        <h2 id="manage-heading" className="text-lg font-semibold">
          Manage
        </h2>
        <div className="mt-3 grid gap-3 sm:grid-cols-3">
          {SHORTCUTS.map(({ href, title, text, icon: Icon }) => (
            <Link
              key={href}
              href={href}
              className="group rounded-xl border bg-card p-5 transition-colors hover:border-primary"
            >
              <Icon aria-hidden="true" className="size-6 text-primary" />
              <h3 className="mt-3 font-semibold group-hover:underline">{title}</h3>
              <p className="mt-1 text-sm text-muted-foreground">{text}</p>
            </Link>
          ))}
        </div>
      </section>
    </>
  );
}
