import type { Allergen } from "../allergens";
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

const PRODUCT_FOR_EDIT =
  "id, slug, name, description, image_path, is_active, allergens, allergen_note, product_sizes ( id, label, price_pence, serves, diameter_mm, height_mm, weight_g, sort_order )";

/** One product with all its sizes, for the editor. Null if it doesn't exist. */
export async function getProductForEdit(db: DatabaseClient, id: string) {
  const { data, error } = await db
    .from("products")
    .select(PRODUCT_FOR_EDIT)
    .eq("id", id)
    .order("sort_order", { referencedTable: "product_sizes" })
    .maybeSingle();

  if (error) {
    throw new Error(`getProductForEdit failed: ${error.message}`);
  }
  return data;
}

export type ProductForEdit = NonNullable<Awaited<ReturnType<typeof getProductForEdit>>>;

/** The first free slug: "lemon-ricotta", then "lemon-ricotta-2", "lemon-ricotta-3", … */
export async function findFreeSlug(db: DatabaseClient, base: string) {
  const { data, error } = await db.from("products").select("slug").like("slug", `${base}%`);

  if (error) {
    throw new Error(`findFreeSlug failed: ${error.message}`);
  }
  const taken = new Set(data.map((row) => row.slug));
  if (!taken.has(base)) {
    return base;
  }
  for (let n = 2; ; n += 1) {
    const candidate = `${base}-${n}`;
    if (!taken.has(candidate)) {
      return candidate;
    }
  }
}

export type SaveProductInput = {
  /** Missing when creating. */
  id?: string;
  /** Only used when creating; the slug never changes afterwards. */
  slug?: string;
  name: string;
  description: string;
  imagePath: string | null;
  isActive: boolean;
  allergens: Allergen[] | null;
  allergenNote: string;
  sizes: {
    id?: string;
    label: string;
    pricePence: number;
    serves?: number;
    diameterMm?: number;
    heightMm?: number;
    weightG?: number;
  }[];
};

/**
 * Saves a product and all its sizes in one database transaction
 * (the admin_save_product function). Returns the product id.
 */
export async function saveProduct(db: DatabaseClient, input: SaveProductInput) {
  const { data, error } = await db.rpc("admin_save_product", {
    p_product: {
      id: input.id ?? null,
      slug: input.slug ?? null,
      name: input.name,
      description: input.description,
      image_path: input.imagePath,
      is_active: input.isActive,
      allergens: input.allergens,
      allergen_note: input.allergenNote,
    },
    p_sizes: input.sizes.map((size) => ({
      id: size.id ?? null,
      label: size.label,
      price_pence: size.pricePence,
      serves: size.serves ?? null,
      diameter_mm: size.diameterMm ?? null,
      height_mm: size.heightMm ?? null,
      weight_g: size.weightG ?? null,
    })),
  });

  if (error) {
    throw new Error(`saveProduct failed: ${error.message}`);
  }
  return data;
}
