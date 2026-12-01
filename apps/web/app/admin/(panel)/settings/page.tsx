import type { Metadata } from "next";

import { getSettingsForAdmin } from "@abigail/database";

import { SettingsEditor } from "@/components/admin/settings-editor/settings-editor";
import { requireAdmin } from "@/lib/supabase/require-admin";

export const metadata: Metadata = {
  title: "Settings",
};

export default async function AdminSettingsPage() {
  const { supabase } = await requireAdmin();
  const data = await getSettingsForAdmin(supabase);
  return <SettingsEditor initial={data} />;
}
