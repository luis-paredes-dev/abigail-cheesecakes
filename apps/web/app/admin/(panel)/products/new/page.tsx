import type { Metadata } from "next";

import { ProductEditor } from "@/components/admin/product-editor/product-editor";
import { requireAdmin } from "@/lib/supabase/require-admin";

export const metadata: Metadata = {
  title: "New cheesecake",
};

export default async function NewProductPage() {
  await requireAdmin();
  return <ProductEditor product={null} />;
}
