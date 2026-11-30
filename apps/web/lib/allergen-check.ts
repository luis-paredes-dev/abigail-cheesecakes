import type { Allergen } from "@abigail/database";
import type { ALLERGEN_VALUES } from "@abigail/validation";

/**
 * Compile-time check: the allergen list in @abigail/validation must match the
 * database enum. If a migration ever changes the enum, `pnpm typecheck` fails here.
 */
type ValidationAllergen = (typeof ALLERGEN_VALUES)[number];
type Same<A, B> = [A] extends [B] ? ([B] extends [A] ? true : false) : false;
export const allergenListsMatch: Same<Allergen, ValidationAllergen> = true;
