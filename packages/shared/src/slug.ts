/**
 * "Crème Brûlée & Berries" → "creme-brulee-berries".
 * Produces the format the database requires for product slugs
 * (lowercase letters and numbers joined by single hyphens).
 */
export function slugify(text: string): string {
  const slug = text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "") // drop accents
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60)
    .replace(/-+$/, "");
  return slug || "cheesecake";
}
