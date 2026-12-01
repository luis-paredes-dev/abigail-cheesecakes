"use server";

import { revalidatePath } from "next/cache";

import { setOrderStatus, type OrderStatus } from "@abigail/database";
import { orderStatusSchema, recordIdSchema } from "@abigail/validation";

import { actionError, actionOk, type ActionResult } from "@/lib/action-result";
import { requireAdmin } from "@/lib/supabase/require-admin";

export async function setOrderStatusAction(id: string, status: OrderStatus): Promise<ActionResult> {
  const { supabase } = await requireAdmin();
  const parsedId = recordIdSchema.safeParse(id);
  const parsedStatus = orderStatusSchema.safeParse(status);
  if (!parsedId.success || !parsedStatus.success) {
    return actionError("Something went wrong. Please reload the page and try again.");
  }

  try {
    await setOrderStatus(supabase, parsedId.data, parsedStatus.data);
  } catch (error) {
    console.error(error);
    return actionError("Please try again. If it keeps happening, reload the page.");
  }

  // Orders aren't shown on the public site, so only the admin pages need refreshing.
  revalidatePath("/admin", "layout");
  return actionOk;
}
