import type { AdminSettings } from "@abigail/database";
import { toInternationalDigits } from "@abigail/shared";
import type { SettingsInput } from "@abigail/validation";

import { formatWhatsappNumber } from "@/lib/contact";

/** The settings page's working copy. Text boxes keep what Abigail types. */
export type ZoneDraft = {
  /** Stable key for React and drag-and-drop: the database id, or a temporary one. */
  key: string;
  id?: string;
  name: string;
  description: string;
  feePence: number | null;
  isActive: boolean;
  /** Past orders that used this area. Areas with orders can be switched off, not deleted. */
  orderCount: number;
};

export type SettingsDraft = {
  whatsappText: string;
  instagramHandle: string;
  tiktokHandle: string;
  contactEmail: string;
  pickupDiscountPence: number | null;
  zones: ZoneDraft[];
};

/** 🔧 Most delivery areas (also enforced by the validation schema). */
export const MAX_ZONES = 20;

let nextTempKey = 0;

export function emptyZone(): ZoneDraft {
  nextTempKey += 1;
  return {
    key: `new-${nextTempKey}`,
    name: "",
    description: "",
    feePence: null,
    isActive: true,
    orderCount: 0,
  };
}

export function toDraft({ settings, zones }: AdminSettings): SettingsDraft {
  return {
    whatsappText: settings.whatsapp_number ? formatWhatsappNumber(settings.whatsapp_number) : "",
    instagramHandle: settings.instagram_handle ?? "",
    tiktokHandle: settings.tiktok_handle ?? "",
    contactEmail: settings.contact_email ?? "",
    pickupDiscountPence: settings.pickup_discount_pence,
    zones: zones.map((zone) => ({
      key: zone.id,
      id: zone.id,
      name: zone.name,
      description: zone.description ?? "",
      feePence: zone.fee_pence,
      isActive: zone.is_active,
      orderCount: zone.orderCount,
    })),
  };
}

/** Fingerprint of the values, used to detect unsaved changes (temporary keys left out). */
export function snapshot(draft: SettingsDraft): string {
  return JSON.stringify({
    ...draft,
    zones: draft.zones.map((zone) => ({ ...zone, key: undefined })),
  });
}

/** "@abigails.cheesecakes", or a pasted profile link, → "abigails.cheesecakes". */
export function cleanHandle(text: string): string {
  return text
    .trim()
    .replace(/^https?:\/\/(www\.)?(instagram\.com|tiktok\.com)\/@?/i, "")
    .replace(/^@/, "")
    .replace(/\/$/, "");
}

/** Turns the draft into what the server action expects, plus errors the schema can't see. */
export function draftToInput(draft: SettingsDraft): {
  input: SettingsInput;
  errors: Record<string, string>;
} {
  const errors: Record<string, string> = {};

  const whatsappDigits = draft.whatsappText.trim() ? toInternationalDigits(draft.whatsappText) : "";
  if (whatsappDigits === null) {
    errors.whatsappNumber = "Enter a full mobile number, e.g. 07700 900123";
  }
  if (draft.pickupDiscountPence === null) {
    errors.pickupDiscountPence = "Enter an amount (0 for no discount)";
  }

  const zones = draft.zones.map((zone, index) => {
    if (zone.feePence === null) {
      errors[`zones.${index}.feePence`] = "Enter a fee (0 for free delivery)";
    }
    return {
      id: zone.id,
      name: zone.name,
      description: zone.description,
      feePence: zone.feePence ?? 0,
      isActive: zone.isActive,
    };
  });

  return {
    input: {
      whatsappNumber: whatsappDigits ?? "",
      instagramHandle: cleanHandle(draft.instagramHandle),
      tiktokHandle: cleanHandle(draft.tiktokHandle),
      contactEmail: draft.contactEmail.trim(),
      pickupDiscountPence: draft.pickupDiscountPence ?? 0,
      zones,
    },
    errors,
  };
}

/** Re-keys "zones.2.name" errors to each area's stable key, since areas can be reordered. */
export function keyErrorsByZone(
  errors: Record<string, string>,
  zones: ZoneDraft[],
): Record<string, string> {
  const keyed: Record<string, string> = {};
  for (const [path, message] of Object.entries(errors)) {
    const match = /^zones\.(\d+)\.(.+)$/.exec(path);
    const zone = match ? zones[Number(match[1])] : undefined;
    keyed[match && zone ? `zone:${zone.key}.${match[2]}` : path] = message;
  }
  return keyed;
}
