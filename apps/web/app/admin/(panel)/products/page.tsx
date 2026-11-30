import { Plus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { getAllProducts } from "@abigail/database";

import { ProductList } from "@/components/admin/product-list";
import { buttonVariants } from "@/components/ui/button";
import { requireAdmin } from "@/lib/supabase/require-admin";

export const metadata: Metadata = {
  title: "Products",
};

export default async function AdminProductsPage() {
  const { supabase } = await requireAdmin();
  const products = await getAllProducts(supabase);

  return (
    <>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold">Products</h1>
          <p className="mt-1 max-w-prose text-sm text-muted-foreground">
            Tap a cheesecake to edit it. Drag the handle to change the order on the site, and switch
            one off to hide it without deleting it.
          </p>
        </div>
        <Link
          href="/admin/products/new"
          className={buttonVariants({ size: "lg", className: "h-11 px-4" })}
        >
          <Plus aria-hidden="true" />
          Add cheesecake
        </Link>
      </div>
      <div className="mt-6">
        <ProductList products={products} />
      </div>
    </>
  );
}
