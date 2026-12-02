import type { DatabaseClient } from "../client";

/** Admin-only numbers for the dashboard. RLS returns nothing to anyone else. */

/** Orders placed since a time (any status). */
export async function countOrdersSince(db: DatabaseClient, since: string) {
  const { count, error } = await db
    .from("orders")
    .select("id", { count: "exact", head: true })
    .gte("created_at", since);

  if (error) {
    throw new Error(`countOrdersSince failed: ${error.message}`);
  }
  return count ?? 0;
}

/** Total of confirmed and completed orders since a time, in pence (cancelled and pending left out). */
export async function getSalesTotal(db: DatabaseClient, since: string) {
  const { data, error } = await db
    .from("orders")
    .select("total_pence")
    .in("status", ["confirmed", "completed"])
    .gte("created_at", since);

  if (error) {
    throw new Error(`getSalesTotal failed: ${error.message}`);
  }
  return data.reduce((sum, order) => sum + order.total_pence, 0);
}

/** The cheesecake ordered most (by number of cakes) since a time, leaving out cancelled orders. */
export async function getTopProduct(db: DatabaseClient, since: string) {
  const { data, error } = await db
    .from("order_items")
    .select("product_name, quantity, orders!inner ( created_at, status )")
    .gte("orders.created_at", since)
    .neq("orders.status", "cancelled");

  if (error) {
    throw new Error(`getTopProduct failed: ${error.message}`);
  }

  // Grouped by the name saved on the order, so renamed or deleted cakes still count.
  const totals = new Map<string, number>();
  for (const item of data) {
    totals.set(item.product_name, (totals.get(item.product_name) ?? 0) + item.quantity);
  }
  let top: { name: string; quantity: number } | null = null;
  for (const [name, quantity] of totals) {
    if (!top || quantity > top.quantity) {
      top = { name, quantity };
    }
  }
  return top;
}
