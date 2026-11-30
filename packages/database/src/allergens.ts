import { Constants, type Database } from "./types.generated";

export type Allergen = Database["public"]["Enums"]["allergen"];

/** The 14 allergens UK law requires to be declared, in the database's order. */
export const ALLERGENS: readonly Allergen[] = Constants.public.Enums.allergen;

/**
 * Display names, based on the Food Standards Agency's list.
 * Keyed by the database enum: if an allergen is ever added in a migration
 * without a label here, TypeScript reports an error.
 */
export const ALLERGEN_LABELS: Record<Allergen, string> = {
  celery: "Celery",
  cereals_containing_gluten: "Cereals containing gluten",
  crustaceans: "Crustaceans",
  eggs: "Eggs",
  fish: "Fish",
  lupin: "Lupin",
  milk: "Milk",
  molluscs: "Molluscs",
  mustard: "Mustard",
  peanuts: "Peanuts",
  sesame: "Sesame",
  soybeans: "Soya",
  sulphites: "Sulphur dioxide and sulphites",
  tree_nuts: "Tree nuts",
};
