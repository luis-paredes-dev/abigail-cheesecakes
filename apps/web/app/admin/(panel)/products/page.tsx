import type { Metadata } from "next";

import { getAllProducts } from "@abigail/database";

import { ProductList } from "@/components/admin/product-list";
import { requireAdmin } from "@/lib/supabase/require-admin";

export const metadata: Metadata = {
  title: "Products",
};

export default async function AdminProductsPage() {
  const { supabase } = await requireAdmin();
  const products = await getAllProducts(supabase);

  return (
    <>
      <h1 className="text-2xl font-semibold">Products</h1>
      <p className="mt-1 max-w-prose text-sm text-muted-foreground">
        Drag the handle to change the order on the site. Switch a cheesecake off to hide it without
        deleting it.
      </p>
      <div className="mt-6">
        <ProductList products={products} />
      </div>
    </>
  );
}
