import type { DatabaseClient } from "../client";
import { Constants, type Database } from "../types.generated";

/**
 * Admin-only order queries. RLS only lets signed-in admins read or change
 * orders; for anyone else these return nothing (or throw on writes).
 */

export type OrderStatus = Database["public"]["Enums"]["order_status"];

/** pending → confirmed → completed, or cancelled. */
export const ORDER_STATUSES: readonly OrderStatus[] = Constants.public.Enums.order_status;

/** 🔧 Most orders shown in the list at once. */
const LIST_LIMIT = 200;

const ORDER_LIST =
  "id, reference, status, created_at, fulfilment_method, customer_name, total_pence, order_items ( quantity, product_name, size_label )";

export type OrderListFilter = {
  /** Only these statuses; all statuses if missing. */
  statuses?: OrderStatus[];
  /** Only orders placed at or after this time (ISO string). */
  since?: string;
  /** At most this many (default 200). */
  limit?: number;
};

/** Orders for the admin list, newest first. */
export async function getOrders(db: DatabaseClient, filter: OrderListFilter = {}) {
  let query = db
    .from("orders")
    .select(ORDER_LIST)
    .order("created_at", { ascending: false })
    .limit(filter.limit ?? LIST_LIMIT);

  if (filter.statuses) {
    query = query.in("status", filter.statuses);
  }
  if (filter.since) {
    query = query.gte("created_at", filter.since);
  }

  const { data, error } = await query;
  if (error) {
    throw new Error(`getOrders failed: ${error.message}`);
  }
  return data;
}

export type AdminOrderListItem = Awaited<ReturnType<typeof getOrders>>[number];

/** How many orders have each status (optionally since a time), for the filter pills. */
export async function countOrdersByStatus(db: DatabaseClient, since?: string) {
  const counts = await Promise.all(
    ORDER_STATUSES.map(async (status) => {
      let query = db
        .from("orders")
        .select("id", { count: "exact", head: true })
        .eq("status", status);
      if (since) {
        query = query.gte("created_at", since);
      }
      const { count, error } = await query;
      if (error) {
        throw new Error(`countOrdersByStatus failed: ${error.message}`);
      }
      return [status, count ?? 0] as const;
    }),
  );
  return Object.fromEntries(counts) as Record<OrderStatus, number>;
}

const ORDER_DETAIL =
  "id, reference, status, created_at, updated_at, fulfilment_method, delivery_address, notes, customer_name, customer_email, subtotal_pence, delivery_fee_pence, discount_pence, total_pence, customer_id, customers ( phone, email ), delivery_zones ( name ), order_items ( id, quantity, product_name, size_label, unit_price_pence, line_total_pence )";

/** One order with its items, customer and delivery area. Null if it doesn't exist. */
export async function getOrderForAdmin(db: DatabaseClient, id: string) {
  const { data, error } = await db
    .from("orders")
    .select(ORDER_DETAIL)
    .eq("id", id)
    .order("created_at", { referencedTable: "order_items" })
    .maybeSingle();

  if (error) {
    throw new Error(`getOrderForAdmin failed: ${error.message}`);
  }
  return data;
}

export type AdminOrderDetail = NonNullable<Awaited<ReturnType<typeof getOrderForAdmin>>>;

/** A customer's other orders (matched by phone number), newest first. */
export async function getCustomerOrders(
  db: DatabaseClient,
  customerId: string,
  excludeOrderId: string,
) {
  const { data, error } = await db
    .from("orders")
    .select("id, reference, status, created_at, total_pence")
    .eq("customer_id", customerId)
    .neq("id", excludeOrderId)
    .order("created_at", { ascending: false })
    .limit(20);

  if (error) {
    throw new Error(`getCustomerOrders failed: ${error.message}`);
  }
  return data;
}

/** Changes an order's status. Throws if nothing changed (not found, or not an admin). */
export async function setOrderStatus(db: DatabaseClient, id: string, status: OrderStatus) {
  const { data, error } = await db.from("orders").update({ status }).eq("id", id).select("id");

  if (error) {
    throw new Error(`setOrderStatus failed: ${error.message}`);
  }
  if (data.length === 0) {
    throw new Error("setOrderStatus: order not found or not allowed");
  }
}
