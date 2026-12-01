import { ArrowLeft, Mail, MapPin, Phone, StickyNote } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { getCustomerOrders, getOrderForAdmin } from "@abigail/database";
import { formatPrice } from "@abigail/shared";
import { recordIdSchema } from "@abigail/validation";

import { OrderStatusActions } from "@/components/admin/order-status-actions";
import { OrderStatusBadge } from "@/components/admin/order-status-badge";
import { formatWhatsappNumber } from "@/lib/contact";
import { formatOrderTime } from "@/lib/shop-time";
import { requireAdmin } from "@/lib/supabase/require-admin";

export const metadata: Metadata = {
  title: "Order",
};

type Props = {
  params: Promise<{ id: string }>;
};

function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-xl border bg-card p-4 sm:p-5">
      <h2 className="font-semibold">{title}</h2>
      <div className="mt-3">{children}</div>
    </section>
  );
}

export default async function AdminOrderPage({ params }: Props) {
  const { supabase } = await requireAdmin();
  const { id } = await params;
  if (!recordIdSchema.safeParse(id).success) {
    notFound();
  }

  const order = await getOrderForAdmin(supabase, id);
  if (!order) {
    notFound();
  }
  const history = await getCustomerOrders(supabase, order.customer_id, order.id);

  const phone = order.customers?.phone ?? null;
  const email = order.customer_email ?? order.customers?.email ?? null;
  const mapsUrl = order.delivery_address
    ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(order.delivery_address)}`
    : null;

  return (
    <>
      <Link
        href="/admin/orders"
        className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft aria-hidden="true" className="size-4" />
        Orders
      </Link>

      <div className="mt-3 flex flex-wrap items-center gap-3">
        <h1 className="text-2xl font-semibold">
          Order <span className="font-mono">{order.reference}</span>
        </h1>
        <OrderStatusBadge status={order.status} className="text-sm" />
      </div>
      <p className="mt-1 text-sm text-muted-foreground">
        Placed {formatOrderTime(order.created_at)} by {order.customer_name}
      </p>

      <div className="mt-6 grid gap-6 md:grid-cols-[1fr_20rem]">
        <div className="space-y-6">
          {order.notes && (
            <section className="flex gap-3 rounded-xl border border-amber-300 bg-amber-50 p-4 text-amber-950">
              <StickyNote aria-hidden="true" className="mt-0.5 size-5 shrink-0" />
              <div>
                <h2 className="font-semibold">Customer notes</h2>
                <p className="mt-1 whitespace-pre-line">{order.notes}</p>
              </div>
            </section>
          )}

          <Card title="Items">
            <ul className="divide-y">
              {order.order_items.map((item) => (
                <li key={item.id} className="flex justify-between gap-4 py-2">
                  <span>
                    {item.quantity} × {item.product_name}{" "}
                    <span className="text-muted-foreground">({item.size_label})</span>
                  </span>
                  <span className="tabular-nums">{formatPrice(item.line_total_pence ?? 0)}</span>
                </li>
              ))}
            </ul>
            <dl className="mt-3 space-y-1 border-t pt-3 text-sm">
              <div className="flex justify-between">
                <dt>Subtotal</dt>
                <dd className="tabular-nums">{formatPrice(order.subtotal_pence)}</dd>
              </div>
              {order.fulfilment_method === "delivery" && (
                <div className="flex justify-between">
                  <dt>Delivery{order.delivery_zones ? ` (${order.delivery_zones.name})` : ""}</dt>
                  <dd className="tabular-nums">{formatPrice(order.delivery_fee_pence)}</dd>
                </div>
              )}
              {order.discount_pence > 0 && (
                <div className="flex justify-between">
                  <dt>Pickup discount</dt>
                  <dd className="tabular-nums">−{formatPrice(order.discount_pence)}</dd>
                </div>
              )}
              <div className="flex justify-between text-base font-semibold">
                <dt>Total</dt>
                <dd className="tabular-nums">{formatPrice(order.total_pence)}</dd>
              </div>
            </dl>
          </Card>

          <Card title={order.fulfilment_method === "delivery" ? "Delivery" : "Pickup"}>
            {order.fulfilment_method === "delivery" ? (
              <div className="space-y-2">
                <p className="whitespace-pre-line">{order.delivery_address}</p>
                {mapsUrl && (
                  <a
                    href={mapsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-sm text-primary hover:underline"
                  >
                    <MapPin aria-hidden="true" className="size-4" />
                    Open in Google Maps
                  </a>
                )}
              </div>
            ) : (
              <p className="text-muted-foreground">
                The customer collects it. Send them the pickup details on WhatsApp.
              </p>
            )}
          </Card>
        </div>

        <aside className="space-y-6">
          <OrderStatusActions
            orderId={order.id}
            status={order.status}
            customerName={order.customer_name}
            reference={order.reference}
            phone={phone}
          />

          <Card title="Customer">
            <p className="font-medium">{order.customer_name}</p>
            <ul className="mt-2 space-y-2 text-sm">
              {phone && (
                <li>
                  <a
                    href={`tel:${phone}`}
                    className="inline-flex items-center gap-2 hover:underline"
                  >
                    <Phone aria-hidden="true" className="size-4 text-muted-foreground" />
                    {formatWhatsappNumber(phone.replace(/\D/g, ""))}
                  </a>
                </li>
              )}
              {email && (
                <li>
                  <a
                    href={`mailto:${email}`}
                    className="inline-flex items-center gap-2 break-all hover:underline"
                  >
                    <Mail aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
                    {email}
                  </a>
                </li>
              )}
            </ul>

            <h3 className="mt-4 text-sm font-semibold">
              {history.length === 0
                ? "First order from this customer"
                : `Previous orders (${history.length})`}
            </h3>
            {history.length > 0 && (
              <ul className="mt-2 divide-y text-sm">
                {history.map((previous) => (
                  <li key={previous.id}>
                    <Link
                      href={`/admin/orders/${previous.id}`}
                      className="flex items-center justify-between gap-2 py-2 hover:underline"
                    >
                      <span>
                        {formatOrderTime(previous.created_at)}
                        <span className="ml-2 font-mono text-xs text-muted-foreground">
                          {previous.reference}
                        </span>
                      </span>
                      <span className="flex items-center gap-2">
                        <span className="tabular-nums">{formatPrice(previous.total_pence)}</span>
                        <OrderStatusBadge status={previous.status} />
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </aside>
      </div>
    </>
  );
}
