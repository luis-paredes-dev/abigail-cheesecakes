import { z } from "zod";

/** One delivery area on the admin settings page. */
export const deliveryZoneSchema = z.object({
  /** Missing for an area added in this edit. */
  id: z.uuid().optional(),
  name: z.string().trim().min(1, "Give this area a name, e.g. Local (up to 2 miles)").max(60),
  description: z.string().trim().max(200, "Keep the description under 200 characters"),
  feePence: z.int().min(0, "Enter a fee").max(10_000, "That fee looks too high"),
  isActive: z.boolean(),
});

const optional = <T extends z.ZodType>(schema: T) => schema.or(z.literal(""));

/**
 * Everything the admin settings page saves in one go.
 * Same formats as the shop_settings database checks; "" means "not set".
 */
export const settingsSchema = z
  .object({
    /** International format, digits only, e.g. 447700900123. Empty pauses online ordering. */
    whatsappNumber: optional(
      z.string().regex(/^[1-9][0-9]{7,14}$/, "Enter a full mobile number, e.g. 07700 900123"),
    ),
    instagramHandle: optional(
      z.string().regex(/^[A-Za-z0-9._]{1,30}$/, "Letters, numbers, dots and underscores only"),
    ),
    tiktokHandle: optional(
      z.string().regex(/^[A-Za-z0-9._]{2,24}$/, "Letters, numbers, dots and underscores only"),
    ),
    contactEmail: optional(z.email("Enter a valid email address")),
    pickupDiscountPence: z.int().min(0).max(10_000, "That discount looks too high"),
    zones: z.array(deliveryZoneSchema).max(20),
  })
  .superRefine((settings, ctx) => {
    const seen = new Set<string>();
    settings.zones.forEach((zone, index) => {
      const key = zone.name.toLowerCase();
      if (seen.has(key)) {
        ctx.addIssue({
          code: "custom",
          path: ["zones", index, "name"],
          message: "Each area needs a different name",
        });
      }
      seen.add(key);
    });
  });

export type SettingsInput = z.input<typeof settingsSchema>;
export type DeliveryZoneInput = z.input<typeof deliveryZoneSchema>;
