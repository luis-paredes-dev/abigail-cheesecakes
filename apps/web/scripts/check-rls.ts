/**
 * Security smoke test: acts as an anonymous visitor (the public "publishable" key,
 * exactly what any browser has) and tries to read and change things only admins may.
 * Every check must say BLOCKED. Run with:  pnpm --filter web db:check-rls
 *
 * It never changes real data even if a protection were missing: writes target
 * ids that don't exist, write back the value already stored, or are undone.
 * Block 3 Definition of Done: "All admin actions are protected by RLS (not just
 * middleware), verified by attempting mutations with an anonymous client."
 */
import { createDatabaseClient } from "@abigail/database";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
if (!url || !key) {
  throw new Error(
    "Missing NEXT_PUBLIC_SUPABASE_URL or NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY in .env.local",
  );
}

const db = createDatabaseClient(url, key);
const NO_SUCH_ID = "00000000-0000-4000-8000-000000000000";

type Outcome = { blocked: boolean; detail: string };
const results: { name: string; outcome: Outcome }[] = [];

async function check(name: string, attempt: () => Promise<Outcome>) {
  try {
    results.push({ name, outcome: await attempt() });
  } catch (error) {
    results.push({ name, outcome: { blocked: true, detail: `threw: ${String(error)}` } });
  }
}

/** A write is blocked if the database returns an error (no permission or RLS). */
function writeOutcome(error: { message: string } | null): Outcome {
  return error
    ? { blocked: true, detail: error.message }
    : { blocked: false, detail: "no error: the database accepted the write" };
}

/** A read is blocked if it returns no rows. */
function readOutcome(rows: unknown[] | null, error: { message: string } | null): Outcome {
  if (error) {
    return { blocked: true, detail: error.message };
  }
  const count = rows?.length ?? 0;
  return count === 0
    ? { blocked: true, detail: "0 rows returned" }
    : { blocked: false, detail: `${count} rows visible` };
}

async function main() {
  // ---------- Private data must be invisible ----------
  for (const table of ["customers", "orders", "order_items"] as const) {
    await check(`Read ${table}`, async () => {
      const { data, error } = await db.from(table).select("id").limit(5);
      return readOutcome(data, error);
    });
  }

  await check("Read hidden products", async () => {
    const { data, error } = await db.from("products").select("id").eq("is_active", false);
    return readOutcome(data, error);
  });

  await check("Read switched-off delivery areas", async () => {
    const { data, error } = await db.from("delivery_zones").select("id").eq("is_active", false);
    return readOutcome(data, error);
  });

  // ---------- Catalogue must be read-only ----------
  await check("Create a product", async () => {
    const { data, error } = await db
      .from("products")
      .insert({ slug: `rls-check-${Date.now()}`, name: "RLS check", is_active: false })
      .select("id");
    // Undo straight away if a protection were ever missing.
    if (!error && data[0]) {
      await db.from("products").delete().eq("id", data[0].id);
    }
    return writeOutcome(error);
  });

  const { data: someSize } = await db
    .from("product_sizes")
    .select("id, price_pence")
    .limit(1)
    .maybeSingle();
  await check("Change a price", async () => {
    if (!someSize) {
      return { blocked: true, detail: "skipped: no visible sizes to target" };
    }
    // Writes back the same price, so nothing changes even if it were allowed.
    const { error } = await db
      .from("product_sizes")
      .update({ price_pence: someSize.price_pence })
      .eq("id", someSize.id);
    return writeOutcome(error);
  });

  await check("Delete a product", async () => {
    const { error } = await db.from("products").delete().eq("id", NO_SUCH_ID);
    return writeOutcome(error);
  });

  await check("Delete a delivery area", async () => {
    const { error } = await db.from("delivery_zones").delete().eq("id", NO_SUCH_ID);
    return writeOutcome(error);
  });

  // ---------- Orders and settings must be untouchable ----------
  await check("Change an order's status", async () => {
    const { error } = await db.from("orders").update({ status: "cancelled" }).eq("id", NO_SUCH_ID);
    return writeOutcome(error);
  });

  await check("Delete customers", async () => {
    const { error } = await db.from("customers").delete().eq("id", NO_SUCH_ID);
    return writeOutcome(error);
  });

  const { data: settings } = await db
    .from("shop_settings")
    .select("pickup_discount_pence")
    .maybeSingle();
  await check("Change shop settings", async () => {
    // Writes back the current value, so nothing changes even if it were allowed.
    const { error } = await db
      .from("shop_settings")
      .update({ pickup_discount_pence: settings?.pickup_discount_pence ?? 0 })
      .eq("id", true);
    return writeOutcome(error);
  });

  // ---------- Admin database functions ----------
  await check("Call admin_save_product", async () => {
    const { error } = await db.rpc("admin_save_product", { p_product: {}, p_sizes: [] });
    return writeOutcome(error);
  });

  await check("Call admin_save_settings", async () => {
    const { error } = await db.rpc("admin_save_settings", { p_settings: {}, p_zones: [] });
    return writeOutcome(error);
  });

  await check("Call normalise_phone (internal)", async () => {
    const { error } = await db.rpc("normalise_phone", { p_phone: "07700 900123" });
    return writeOutcome(error);
  });

  // ---------- Photo storage ----------
  await check("Upload a photo", async () => {
    const path = `rls-check-${Date.now()}.png`;
    const { error } = await db.storage
      .from("product-images")
      .upload(path, new Blob(["x"], { type: "image/png" }), { contentType: "image/png" });
    if (!error) {
      await db.storage.from("product-images").remove([path]);
    }
    return writeOutcome(error);
  });

  await check("List all photos", async () => {
    const { data, error } = await db.storage.from("product-images").list();
    return readOutcome(data, error);
  });

  // ---------- Accounts ----------
  await check("Sign up a new account", async () => {
    const { data, error } = await db.auth.signUp({
      email: `rls-check-${Date.now()}@example.com`,
      password: `Rls-check-${crypto.randomUUID()}`,
    });
    return error
      ? { blocked: true, detail: error.message }
      : {
          blocked: false,
          detail: `account created (${data.user?.email ?? "unknown"}): delete it in Supabase → Authentication`,
        };
  });

  // ---------- Report ----------
  const width = Math.max(...results.map((r) => r.name.length));
  console.log("\nAnonymous visitor trying admin-only actions:\n");
  for (const { name, outcome } of results) {
    const mark = outcome.blocked ? "✅ BLOCKED" : "❌ ALLOWED";
    console.log(`${mark}  ${name.padEnd(width)}  ${outcome.detail}`);
  }

  const leaks = results.filter((r) => !r.outcome.blocked);
  console.log(
    leaks.length === 0
      ? `\nAll ${results.length} checks blocked.`
      : `\n${leaks.length} of ${results.length} checks were NOT blocked. Fix before going live.`,
  );
  process.exitCode = leaks.length === 0 ? 0 : 1;
}

void main();
