import { z } from "zod";

/** Arguments for small admin actions (toggle, reorder, delete). */
export const recordIdSchema = z.uuid();

/** A full list of ids in their new display order. */
export const reorderSchema = z.array(z.uuid()).min(1).max(500);
