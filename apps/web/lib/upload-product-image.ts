import { PRODUCT_IMAGES_BUCKET } from "@/lib/product-images";
import { createBrowserAuthClient } from "@/lib/supabase/client";

/** 🔧 Longest side of an uploaded photo, in pixels, and its compression quality. */
const MAX_SIDE_PX = 1600;
const QUALITY = 0.85;

/** Random file name. Works on plain http:// (phone testing on the home Wi-Fi), unlike crypto.randomUUID. */
function randomName(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

function canvasToBlob(canvas: HTMLCanvasElement, type: string): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob(resolve, type, QUALITY));
}

/**
 * Shrinks a photo in the browser so phone photos (often 5–10 MB) upload quickly
 * and fit the bucket's 5 MB limit. Saves WebP, or JPEG where the browser can't
 * write WebP (older Safari).
 */
async function shrinkPhoto(file: File): Promise<Blob> {
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw new Error("This photo format isn't supported. Please use a JPG, PNG or WebP photo.");
  }

  const scale = Math.min(1, MAX_SIDE_PX / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();

  const webp = await canvasToBlob(canvas, "image/webp");
  if (webp?.type === "image/webp") {
    return webp;
  }
  const jpeg = await canvasToBlob(canvas, "image/jpeg");
  if (!jpeg) {
    throw new Error("The photo couldn't be prepared. Please try another one.");
  }
  return jpeg;
}

/** Shrinks and uploads a photo. Returns its file name in the bucket. */
export async function uploadProductImage(file: File): Promise<string> {
  const blob = await shrinkPhoto(file);
  const path = `${randomName()}.${blob.type === "image/webp" ? "webp" : "jpg"}`;

  const { error } = await createBrowserAuthClient()
    .storage.from(PRODUCT_IMAGES_BUCKET)
    .upload(path, blob, { contentType: blob.type, cacheControl: "31536000", upsert: false });

  if (error) {
    throw new Error("The photo couldn't be uploaded. Please try again.");
  }
  return path;
}
