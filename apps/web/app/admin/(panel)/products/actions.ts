"use server";

import { deleteProduct, reorderProducts, setProductActive } from "@abigail/database";
import { recordIdSchema, reorderSchema } from "@abigail/validation";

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
