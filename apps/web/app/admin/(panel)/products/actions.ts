"use server";

import {
  deleteProduct,
  findFreeSlug,
  getProductForEdit,
  reorderProducts,
  saveProduct,
  setProductActive,
  type ProductForEdit,
} from "@abigail/database";
import { slugify } from "@abigail/shared";
import {
  productSchema,
  recordIdSchema,
  reorderSchema,
  type ProductInput,
} from "@abigail/validation";

import { actionError, actionOk, type ActionResult } from "@/lib/action-result";
import { refreshStorefront } from "@/lib/refresh-storefront";
import { requireAdmin } from "@/lib/supabase/require-admin";

// Arguments come from the browser, so they're validated even though only our own UI calls these.
const INVALID = "Something went wrong. Please reload the page and try again.";
const SAVE_FAILED = "Please try again. If it keeps happening, reload the page.";

export async function setProductActiveAction(id: string, isActive: boolean): Promise<ActionResult> {
  const { supabase } = await requireAdmin();
  const parsedId = recordIdSchema.safeParse(id);
  if (!parsedId.success || typeof isActive !== "boolean") {
    return actionError(INVALID);
  }

  try {
    await setProductActive(supabase, parsedId.data, isActive);
  } catch (error) {
    console.error(error);
    return actionError(SAVE_FAILED);
  }

  refreshStorefront();
  return actionOk;
}

export async function reorderProductsAction(orderedIds: string[]): Promise<ActionResult> {
  const { supabase } = await requireAdmin();
  const parsed = reorderSchema.safeParse(orderedIds);
  if (!parsed.success) {
    return actionError(INVALID);
  }

  try {
    await reorderProducts(supabase, parsed.data);
  } catch (error) {
    console.error(error);
    return actionError(SAVE_FAILED);
  }

  refreshStorefront();
  return actionOk;
}

export async function deleteProductAction(id: string): Promise<ActionResult> {
  const { supabase } = await requireAdmin();
  const parsedId = recordIdSchema.safeParse(id);
  if (!parsedId.success) {
    return actionError(INVALID);
  }

  let imagePath: string | null;
  try {
    ({ imagePath } = await deleteProduct(supabase, parsedId.data));
  } catch (error) {
    console.error(error);
    return actionError("The cheesecake couldn't be deleted. Please try again.");
  }

  // The product is already gone; a leftover photo file is harmless, so only log it.
  if (imagePath) {
    const { error } = await supabase.storage.from("product-images").remove([imagePath]);
    if (error) {
      console.error(`deleteProductAction: couldn't remove photo ${imagePath}: ${error.message}`);
    }
  }

  refreshStorefront();
  return actionOk;
}

export type SaveProductResult =
  | { ok: true; product: ProductForEdit }
  | {
      ok: false;
      message: string;
      /** Keyed by field path, e.g. "name" or "sizes.0.pricePence". */
      fieldErrors: Record<string, string>;
    };

/**
 * Creates or updates a cheesecake and all its sizes in one transaction.
 * Returns the saved product (with ids for any new sizes) so the editor can reset itself.
 */
export async function saveProductAction(input: ProductInput): Promise<SaveProductResult> {
  const { supabase } = await requireAdmin();

  const parsed = productSchema.safeParse(input);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const key = issue.path.join(".");
      fieldErrors[key] ??= issue.message;
    }
    return { ok: false, message: "Please check the highlighted fields.", fieldErrors };
  }
  const data = parsed.data;

  let saved: ProductForEdit | null;
  let previousImagePath: string | null = null;
  try {
    let slug: string | undefined;
    if (data.id) {
      const existing = await getProductForEdit(supabase, data.id);
      if (!existing) {
        return {
          ok: false,
          message: "This cheesecake no longer exists. It may have been deleted.",
          fieldErrors: {},
        };
      }
      previousImagePath = existing.image_path;
    } else {
      slug = await findFreeSlug(supabase, slugify(data.name));
    }

    const id = await saveProduct(supabase, { ...data, slug });
    saved = await getProductForEdit(supabase, id);
  } catch (error) {
    console.error(error);
    return { ok: false, message: SAVE_FAILED, fieldErrors: {} };
  }

  if (!saved) {
    return { ok: false, message: SAVE_FAILED, fieldErrors: {} };
  }

  // The photo was replaced or removed: delete the old file. Only logged on failure,
  // because the product itself is already saved correctly.
  if (previousImagePath && previousImagePath !== data.imagePath) {
    const { error } = await supabase.storage.from("product-images").remove([previousImagePath]);
    if (error) {
      console.error(
        `saveProductAction: couldn't remove old photo ${previousImagePath}: ${error.message}`,
      );
    }
  }

  refreshStorefront();
  return { ok: true, product: saved };
}
