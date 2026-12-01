import type { Allergen, OrderStatus } from "@abigail/database";
import type { ALLERGEN_VALUES, ORDER_STATUS_VALUES } from "@abigail/validation";

/**
 * Compile-time checks: the lists in @abigail/validation must match the database
 * enums. If a migration ever changes an enum, `pnpm typecheck` fails here.
 */
type Same<A, B> = [A] extends [B] ? ([B] extends [A] ? true : false) : false;

export const allergenListsMatch: Same<Allergen, (typeof ALLERGEN_VALUES)[number]> = true;
export const orderStatusListsMatch: Same<OrderStatus, (typeof ORDER_STATUS_VALUES)[number]> = true;
