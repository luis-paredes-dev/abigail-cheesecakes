import { revalidatePath } from "next/cache";

/**
 * Call after any admin change that customers can see (products, prices,
 * delivery zones, shop settings). Clears every cached page so the change
 * shows on the live site straight away instead of within 5 minutes.
 * The site is small, so refreshing everything is simpler and safer than
 * tracking which pages each change affects.
 */
export function refreshStorefront() {
  revalidatePath("/", "layout");
}
