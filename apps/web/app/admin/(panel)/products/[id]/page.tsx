import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { getProductForEdit } from "@abigail/database";
import { recordIdSchema } from "@abigail/validation";

import { ProductEditor } from "@/components/admin/product-editor/product-editor";
import { requireAdmin } from "@/lib/supabase/require-admin";

export const metadata: Metadata = {
  title: "Edit cheesecake",
};

type Props = {
  params: Promise<{ id: string }>;
};

export default async function EditProductPage({ params }: Props) {
  const { supabase } = await requireAdmin();
  const { id } = await params;

  // Not a valid id at all (e.g. a typo in the address): show "not found" instead of a database error.
  if (!recordIdSchema.safeParse(id).success) {
    notFound();
  }
  const product = await getProductForEdit(supabase, id);
  if (!product) {
    notFound();
  }

  return <ProductEditor product={product} />;
}
