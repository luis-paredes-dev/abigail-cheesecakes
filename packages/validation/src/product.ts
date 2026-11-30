import { z } from "zod";

/** Same rule as the database check: lowercase words joined by hyphens. */
export const slugSchema = z
  .string()
  .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "Use lowercase letters, numbers and hyphens");

/**
 * The 14 allergens UK law requires to be declared.
 * ⚠️ Must match the database enum `public.allergen` (the web app checks this at compile time).
 */
export const ALLERGEN_VALUES = [
  "celery",
  "cereals_containing_gluten",
  "crustaceans",
  "eggs",
  "fish",
  "lupin",
  "milk",
  "molluscs",
  "mustard",
  "peanuts",
  "sesame",
  "soybeans",
  "sulphites",
  "tree_nuts",
] as const;

const optionalPositiveInt = (max: number, message: string) =>
  z.int(message).min(1, message).max(max, message).optional();

/** One size in the admin product editor. Measurements are millimetres and grams. */
export const productSizeSchema = z.object({
  /** Missing for a size added in this edit. */
  id: z.uuid().optional(),
  label: z.string().trim().min(1, "Give this size a name, e.g. 6-inch").max(50),
  pricePence: z.int().min(0, "Enter a price").max(100_000, "That price looks too high"),
  serves: optionalPositiveInt(200, "Enter a number of people between 1 and 200"),
  diameterMm: optionalPositiveInt(1000, "Enter a diameter up to 100 cm"),
  heightMm: optionalPositiveInt(500, "Enter a height up to 50 cm"),
  weightG: optionalPositiveInt(20_000, "Enter a weight up to 20,000 g"),
});

/** Everything the admin product editor saves in one go. */
export const productSchema = z
  .object({
    /** Missing when creating a new cheesecake. */
    id: z.uuid().optional(),
    name: z.string().trim().min(1, "Give the cheesecake a name").max(100),
    description: z.string().trim().max(1000, "Keep the description under 1,000 characters"),
    /** A file name in the product-images bucket, e.g. "3f2a…c9.webp". */
    imagePath: z
      .string()
      .regex(/^[a-z0-9-]+\.(webp|jpg)$/, "Please upload the photo again")
      .nullable(),
    isActive: z.boolean(),
    /** null = not filled in yet; [] = none of the 14. */
    allergens: z.array(z.enum(ALLERGEN_VALUES)).nullable(),
    allergenNote: z.string().trim().max(500, "Keep the note under 500 characters"),
    sizes: z.array(productSizeSchema).max(12, "That's a lot of sizes — 12 at most"),
  })
  .superRefine((product, ctx) => {
    const seen = new Set<string>();
    product.sizes.forEach((size, index) => {
      const key = size.label.toLowerCase();
      if (seen.has(key)) {
        ctx.addIssue({
          code: "custom",
          path: ["sizes", index, "label"],
          message: "Each size needs a different name",
        });
      }
      seen.add(key);
    });

    if (product.isActive && product.sizes.length === 0) {
      ctx.addIssue({
        code: "custom",
        path: ["isActive"],
        message: "Add at least one size before showing it on the site",
      });
    }
  });

export type ProductInput = z.input<typeof productSchema>;
export type ProductSizeInput = z.input<typeof productSizeSchema>;
