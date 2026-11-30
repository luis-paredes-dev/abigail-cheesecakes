import type { DatabaseClient } from "../client";

/**
 * Admin-only product queries. They only work with a logged-in admin's client:
 * RLS rejects these writes for anyone else, and a rejected update changes
 * 0 rows without an error — so every write checks that a row really changed.
 */

const ADMIN_PRODUCT_LIST =
  "id, slug, name, image_path, is_active, sort_order, allergens, product_sizes ( id, price_pence, is_active )";

/** Every product, including hidden ones, in display order. */
export async function getAllProducts(db: DatabaseClient) {
  const { data, error } = await db
    .from("products")
    .select(ADMIN_PRODUCT_LIST)
    .order("sort_order")
    .order("name");

  if (error) {
    throw new Error(`getAllProducts failed: ${error.message}`);
  }
  return data;
}

export type AdminProductListItem = Awaited<ReturnType<typeof getAllProducts>>[number];

/** Shows or hides a product on the storefront. */
export async function setProductActive(db: DatabaseClient, id: string, isActive: boolean) {
  const { data, error } = await db
    .from("products")
    .update({ is_active: isActive })
    .eq("id", id)
    .select("id");

  if (error) {
    throw new Error(`setProductActive failed: ${error.message}`);
  }
  if (data.length === 0) {
    throw new Error("setProductActive: product not found or not allowed");
  }
}

/** Saves a new display order: the first id gets sort_order 1, and so on. */
export async function reorderProducts(db: DatabaseClient, orderedIds: string[]) {
  const results = await Promise.all(
    orderedIds.map((id, index) =>
      db
        .from("products")
        .update({ sort_order: index + 1 })
        .eq("id", id)
        .select("id"),
    ),
  );

  for (const { data, error } of results) {
    if (error) {
      throw new Error(`reorderProducts failed: ${error.message}`);
    }
    if (data.length === 0) {
      throw new Error("reorderProducts: product not found or not allowed");
    }
  }
}

/**
 * Deletes a product and its sizes. Past orders keep their own copy of the
 * name, size and price. Returns the photo path so the caller can remove the file.
 */
export async function deleteProduct(db: DatabaseClient, id: string) {
  const { data, error } = await db.from("products").delete().eq("id", id).select("image_path");

  if (error) {
    throw new Error(`deleteProduct failed: ${error.message}`);
  }
  const deleted = data[0];
  if (!deleted) {
    throw new Error("deleteProduct: product not found or not allowed");
  }
  return { imagePath: deleted.image_path };
}
