import { ALLERGENS, type Allergen, type ProductForEdit } from "@abigail/database";
import type { ProductInput } from "@abigail/validation";

/**
 * The editor's working copy of a product. Numbers are stored as numbers (pence,
 * millimetres, grams); each input keeps its own text while Abigail types.
 */
export type SizeDraft = {
  /** Stable key for React and drag-and-drop: the database id, or a temporary one. */
  key: string;
  /** Missing for a size added in this edit. */
  id?: string;
  label: string;
  pricePence: number | null;
  serves: number | null;
  diameterMm: number | null;
  heightMm: number | null;
  weightG: number | null;
};

export type ProductDraft = {
  id?: string;
  slug?: string;
  name: string;
  description: string;
  imagePath: string | null;
  isActive: boolean;
  /** Ticked "Contains none of the 14 allergens". */
  noAllergens: boolean;
  /** Always kept in the canonical order of ALLERGENS. */
  allergens: Allergen[];
  allergenNote: string;
  sizes: SizeDraft[];
};

/** 🔧 Most sizes a cheesecake can have (also enforced by the validation schema). */
export const MAX_SIZES = 12;

let nextTempKey = 0;

export function emptySize(): SizeDraft {
  nextTempKey += 1;
  return {
    key: `new-${nextTempKey}`,
    label: "",
    pricePence: null,
    serves: null,
    diameterMm: null,
    heightMm: null,
    weightG: null,
  };
}

/** Loads a saved product into the editor (or a blank one for "Add cheesecake"). */
export function toDraft(product: ProductForEdit | null): ProductDraft {
  if (!product) {
    return {
      name: "",
      description: "",
      imagePath: null,
      // New cheesecakes start hidden, so a half-finished one never appears on the site.
      isActive: false,
      noAllergens: false,
      allergens: [],
      allergenNote: "",
      sizes: [emptySize()],
    };
  }

  return {
    id: product.id,
    slug: product.slug,
    name: product.name,
    description: product.description ?? "",
    imagePath: product.image_path,
    isActive: product.is_active,
    noAllergens: product.allergens !== null && product.allergens.length === 0,
    allergens: ALLERGENS.filter((a) => product.allergens?.includes(a)),
    allergenNote: product.allergen_note ?? "",
    sizes: product.product_sizes.map((size) => ({
      key: size.id,
      id: size.id,
      label: size.label,
      pricePence: size.price_pence,
      serves: size.serves,
      diameterMm: size.diameter_mm,
      heightMm: size.height_mm,
      weightG: size.weight_g,
    })),
  };
}

/** A fingerprint of the saved values, used to detect unsaved changes. */
export function snapshot(draft: ProductDraft): string {
  // Temporary keys of new sizes aren't saved values, so they're left out.
  return JSON.stringify({
    ...draft,
    sizes: draft.sizes.map((size) => ({ ...size, key: undefined })),
  });
}

/**
 * Turns the draft into what the server action expects.
 * Errors that the shared Zod schema can't see (an empty price box) are returned separately.
 */
export function draftToInput(draft: ProductDraft): {
  input: ProductInput;
  errors: Record<string, string>;
} {
  const errors: Record<string, string> = {};

  const sizes = draft.sizes.map((size, index) => {
    if (size.pricePence === null) {
      errors[`sizes.${index}.pricePence`] = "Enter a price, e.g. 48 or 48.50";
    }
    return {
      id: size.id,
      label: size.label,
      pricePence: size.pricePence ?? 0,
      serves: size.serves ?? undefined,
      diameterMm: size.diameterMm ?? undefined,
      heightMm: size.heightMm ?? undefined,
      weightG: size.weightG ?? undefined,
    };
  });

  return {
    input: {
      id: draft.id,
      name: draft.name,
      description: draft.description,
      imagePath: draft.imagePath,
      isActive: draft.isActive,
      // null = not filled in yet; [] = Abigail confirmed none of the 14.
      allergens: draft.noAllergens ? [] : draft.allergens.length > 0 ? draft.allergens : null,
      allergenNote: draft.allergenNote,
      sizes,
    },
    errors,
  };
}

/**
 * Errors arrive keyed by position ("sizes.2.label"). Sizes can be dragged into a new
 * order, so they're re-keyed to each size's stable key ("size:new-3.label").
 */
export function keyErrorsBySize(
  errors: Record<string, string>,
  sizes: SizeDraft[],
): Record<string, string> {
  const keyed: Record<string, string> = {};
  for (const [path, message] of Object.entries(errors)) {
    const match = /^sizes\.(\d+)\.(.+)$/.exec(path);
    const size = match ? sizes[Number(match[1])] : undefined;
    keyed[match && size ? `size:${size.key}.${match[2]}` : path] = message;
  }
  return keyed;
}
