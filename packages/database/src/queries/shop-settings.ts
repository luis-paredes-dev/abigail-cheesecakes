import type { DatabaseClient } from "../client";

/**
 * The shop's single settings row: contact details and the pickup discount.
 * Readable by anyone; only admins can change it.
 */
export async function getShopSettings(db: DatabaseClient) {
  const { data, error } = await db
    .from("shop_settings")
    .select(
      "whatsapp_number, instagram_handle, tiktok_handle, contact_email, pickup_discount_pence",
    )
    .eq("id", true)
    .single();

  if (error) {
    throw new Error(`getShopSettings failed: ${error.message}`);
  }
  return data;
}

export type ShopSettings = Awaited<ReturnType<typeof getShopSettings>>;
