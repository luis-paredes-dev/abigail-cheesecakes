import fs from "node:fs";
import path from "node:path";

import Image from "next/image";
import { CakeSlice } from "lucide-react";

import { productImageUrl } from "@/lib/product-images";

/**
 * Which photo a product shows, in order:
 * 1. The photo uploaded in the admin panel (Supabase Storage, products.image_path).
 * 2. A local preview photo in apps/web/public/images/products named after the slug
 *    (new-york-classic.jpg, ...). That folder is git-ignored, so these only exist on
 *    a developer's computer, never on the live site.
 * 3. A "Photo coming soon" placeholder.
 *
 * Server-only: reads the file system, so only use it in Server Components.
 */
const IMAGE_DIR = path.join(process.cwd(), "public", "images", "products");
const EXTENSIONS = ["webp", "avif", "jpg", "jpeg", "png"];

function findLocalImage(slug: string): string | null {
  for (const extension of EXTENSIONS) {
    const fileName = `${slug}.${extension}`;
    if (fs.existsSync(path.join(IMAGE_DIR, fileName))) {
      return `/images/products/${fileName}`;
    }
  }
  return null;
}

type Props = {
  slug: string;
  /** The uploaded photo's file name in Storage, if any. */
  imagePath: string | null;
  name: string;
  /** Tells the browser how wide the image is shown, so it downloads the right size. */
  sizes: string;
  className?: string;
  /** Load straight away instead of lazily. Use for the main image at the top of a page. */
  eager?: boolean;
};

export function ProductImage({
  slug,
  imagePath,
  name,
  sizes,
  className = "",
  eager = false,
}: Props) {
  const src = imagePath ? productImageUrl(imagePath) : findLocalImage(slug);

  return (
    <div className={`relative aspect-square w-full overflow-hidden bg-secondary ${className}`}>
      {src ? (
        <Image
          src={src}
          alt={`${name} cheesecake`}
          fill
          sizes={sizes}
          loading={eager ? "eager" : "lazy"}
          fetchPriority={eager ? "high" : "auto"}
          className="object-cover"
        />
      ) : (
        <div className="flex h-full flex-col items-center justify-center gap-2 text-secondary-foreground">
          <CakeSlice aria-hidden="true" className="size-10" strokeWidth={1.5} />
          <p className="text-sm">Photo coming soon</p>
        </div>
      )}
    </div>
  );
}
