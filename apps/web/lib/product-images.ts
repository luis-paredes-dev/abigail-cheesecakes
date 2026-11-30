/** Supabase Storage bucket for product photos (created in Block 1, admin-only uploads). */
export const PRODUCT_IMAGES_BUCKET = "product-images";

/** Public URL of a product photo. Works on the server and in the browser. */
export function productImageUrl(path: string): string {
  return `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/${PRODUCT_IMAGES_BUCKET}/${path}`;
}
