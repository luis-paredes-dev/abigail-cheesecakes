import type { DatabaseClient } from "../client";

/**
 * Admin-only settings queries: the shop details and every delivery area
 * (including switched-off ones), with how many orders used each area.
 */
export async function getSettingsForAdmin(db: DatabaseClient) {
  const [settings, zones] = await Promise.all([
    db
      .from("shop_settings")
      .select(
        "whatsapp_number, instagram_handle, tiktok_handle, contact_email, pickup_discount_pence",
      )
      .eq("id", true)
      .single(),
    db
      .from("delivery_zones")
      .select("id, name, description, fee_pence, is_active")
      .order("sort_order")
      .order("name"),
  ]);

  if (settings.error) {
    throw new Error(`getSettingsForAdmin (settings) failed: ${settings.error.message}`);
  }
  if (zones.error) {
    throw new Error(`getSettingsForAdmin (zones) failed: ${zones.error.message}`);
  }

  // Areas used by past orders can't be deleted, only switched off.
  const zonesWithUse = await Promise.all(
    zones.data.map(async (zone) => {
      const { count, error } = await db
        .from("orders")
        .select("id", { count: "exact", head: true })
        .eq("delivery_zone_id", zone.id);
      if (error) {
        throw new Error(`getSettingsForAdmin (order count) failed: ${error.message}`);
      }
      return { ...zone, orderCount: count ?? 0 };
    }),
  );

  return { settings: settings.data, zones: zonesWithUse };
}

export type AdminSettings = Awaited<ReturnType<typeof getSettingsForAdmin>>;

export type SaveSettingsInput = {
  whatsappNumber: string;
  instagramHandle: string;
  tiktokHandle: string;
  contactEmail: string;
  pickupDiscountPence: number;
  zones: { id?: string; name: string; description: string; feePence: number; isActive: boolean }[];
};

/** Saves the shop details and all delivery areas in one transaction (admin_save_settings). */
export async function saveSettings(db: DatabaseClient, input: SaveSettingsInput) {
  const { error } = await db.rpc("admin_save_settings", {
    p_settings: {
      whatsapp_number: input.whatsappNumber,
      instagram_handle: input.instagramHandle,
      tiktok_handle: input.tiktokHandle,
      contact_email: input.contactEmail,
      pickup_discount_pence: input.pickupDiscountPence,
    },
    p_zones: input.zones.map((zone) => ({
      id: zone.id ?? null,
      name: zone.name,
      description: zone.description,
      fee_pence: zone.feePence,
      is_active: zone.isActive,
    })),
  });

  if (error) {
    throw new Error(`saveSettings failed: ${error.message}`);
  }
}
