"use server";

import { getSettingsForAdmin, saveSettings, type AdminSettings } from "@abigail/database";
import { settingsSchema, type SettingsInput } from "@abigail/validation";

import { refreshStorefront } from "@/lib/refresh-storefront";
import { requireAdmin } from "@/lib/supabase/require-admin";

export type SaveSettingsResult =
  | { ok: true; data: AdminSettings }
  | {
      ok: false;
      message: string;
      /** Keyed by field path, e.g. "whatsappNumber" or "zones.1.feePence". */
      fieldErrors: Record<string, string>;
    };

/** Saves the shop details and all delivery areas together, then reloads them. */
export async function saveSettingsAction(input: SettingsInput): Promise<SaveSettingsResult> {
  const { supabase } = await requireAdmin();

  const parsed = settingsSchema.safeParse(input);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      fieldErrors[issue.path.join(".")] ??= issue.message;
    }
    return { ok: false, message: "Please check the highlighted fields.", fieldErrors };
  }

  let data: AdminSettings;
  try {
    await saveSettings(supabase, parsed.data);
    data = await getSettingsForAdmin(supabase);
  } catch (error) {
    console.error(error);
    // The database refuses to delete an area that past orders used.
    const usedArea = error instanceof Error && error.message.includes("foreign key");
    return {
      ok: false,
      message: usedArea
        ? "A delivery area that past orders used can't be deleted. Switch it off instead."
        : "Please try again. If it keeps happening, reload the page.",
      fieldErrors: {},
    };
  }

  // Contact details, delivery fees and the pickup discount are on the public site.
  refreshStorefront();
  return { ok: true, data };
}
