import type { Metadata } from "next";
import Link from "next/link";

import { countOrdersByStatus, getOrders, type OrderStatus } from "@abigail/database";
import { formatPrice } from "@abigail/shared";

import { OrderStatusBadge } from "@/components/admin/order-status-badge";
import { daysAgo, formatOrderTime, startOfShopDay } from "@/lib/shop-time";
import { requireAdmin } from "@/lib/supabase/require-admin";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Orders",
};

/** 🔧 The status pills. "Open" (the default) is everything that still needs doing. */
const STATUS_FILTERS: { value: string; label: string; statuses?: OrderStatus[] }[] = [
  { value: "open", label: "Open", statuses: ["pending", "confirmed"] },
  { value: "pending", label: "Pending", statuses: ["pending"] },
  { value: "confirmed", label: "Confirmed", statuses: ["confirmed"] },
  { value: "completed", label: "Completed", statuses: ["completed"] },
  { value: "cancelled", label: "Cancelled", statuses: ["cancelled"] },
  { value: "all", label: "All" },
];

const PERIOD_FILTERS = [
  { value: "all", label: "All time" },
  { value: "today", label: "Today" },
  { value: "week", label: "Last 7 days" },
] as const;

function periodStart(period: (typeof PERIOD_FILTERS)[number]["value"]): string | undefined {
  if (period === "today") {
    return startOfShopDay();
  }
  return period === "week" ? daysAgo(7) : undefined;
}

type Props = {
  searchParams: Promise<{ status?: string; period?: string }>;
};

export default async function AdminOrdersPage({ searchParams }: Props) {
  const { supabase } = await requireAdmin();
  const params = await searchParams;

  // The filters live in the address (?status=…&period=…), so the back button and refreshing keep them.
  const statusFilter = STATUS_FILTERS.find((f) => f.value === params.status) ?? STATUS_FILTERS[0]!;
  const period = PERIOD_FILTERS.find((p) => p.value === params.period) ?? PERIOD_FILTERS[0];
  const since = periodStart(period.value);

  const [orders, counts] = await Promise.all([
    getOrders(supabase, { statuses: statusFilter.statuses, since }),
    countOrdersByStatus(supabase, since),
  ]);

  const countFor = (filter: (typeof STATUS_FILTERS)[number]) =>
    (filter.statuses ?? (Object.keys(counts) as OrderStatus[])).reduce(
      (sum, status) => sum + counts[status],
      0,
    );

  const href = (status: string, periodValue: string) => ({
    pathname: "/admin/orders",
    query: {
      ...(status !== "open" ? { status } : {}),
      ...(periodValue !== "all" ? { period: periodValue } : {}),
    },
  });

  return (
    <>
      <h1 className="text-2xl font-semibold">Orders</h1>
      <p className="mt-1 text-sm text-muted-foreground">
        New orders appear here automatically. Tap an order to see the details and update it.
      </p>

      <nav aria-label="Filter by status" className="-mx-4 mt-6 overflow-x-auto px-4">
        <ul className="flex gap-2">
          {STATUS_FILTERS.map((filter) => {
            const active = filter.value === statusFilter.value;
            return (
              <li key={filter.value}>
                <Link
                  href={href(filter.value, period.value)}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "inline-flex h-10 items-center gap-2 rounded-full border px-4 text-sm font-medium whitespace-nowrap",
                    active
                      ? "border-primary bg-primary text-primary-foreground"
                      : "bg-card hover:bg-muted",
                  )}
                >
                  {filter.label}
                  <span
                    className={cn(
                      "rounded-full px-1.5 text-xs tabular-nums",
                      active ? "bg-primary-foreground/20" : "bg-muted",
                    )}
                  >
                    {countFor(filter)}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      <nav aria-label="Filter by date" className="mt-3 flex flex-wrap gap-1 text-sm">
        {PERIOD_FILTERS.map((option) => {
          const active = option.value === period.value;
          return (
            <Link
              key={option.value}
              href={href(statusFilter.value, option.value)}
              aria-current={active ? "page" : undefined}
              className={cn(
                "rounded-md px-3 py-1.5",
                active
                  ? "bg-secondary font-medium text-secondary-foreground"
                  : "text-muted-foreground hover:bg-muted",
              )}
            >
              {option.label}
            </Link>
          );
        })}
      </nav>

      {orders.length === 0 ? (
        <p className="mt-6 rounded-xl border border-dashed p-8 text-center text-muted-foreground">
          No {statusFilter.value === "all" ? "" : `${statusFilter.label.toLowerCase()} `}orders
          {period.value === "today"
            ? " today"
            : period.value === "week"
              ? " in the last 7 days"
              : ""}
          .
        </p>
      ) : (
        <ul className="mt-6 space-y-3">
          {orders.map((order) => {
            const items = order.order_items
              .map((item) => `${item.quantity} × ${item.product_name} (${item.size_label})`)
              .join(", ");
            return (
              <li key={order.id}>
                <Link
                  href={`/admin/orders/${order.id}`}
                  className="block rounded-xl border bg-card p-4 transition-colors hover:border-primary"
                >
                  <div className="flex items-start justify-between gap-4">
                    <div className="min-w-0">
                      <p className="truncate font-medium">{order.customer_name}</p>
                      <p className="line-clamp-1 text-sm text-muted-foreground">{items}</p>
                    </div>
                    <div className="flex shrink-0 flex-col items-end gap-1">
                      <p className="font-semibold tabular-nums">{formatPrice(order.total_pence)}</p>
                      <OrderStatusBadge status={order.status} />
                    </div>
                  </div>
                  <p className="mt-2 text-xs text-muted-foreground">
                    {formatOrderTime(order.created_at)} ·{" "}
                    {order.fulfilment_method === "delivery" ? "Delivery" : "Pickup"} ·{" "}
                    <span className="font-mono">{order.reference}</span>
                  </p>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
