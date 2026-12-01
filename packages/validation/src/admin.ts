import { z } from "zod";

/** Arguments for small admin actions (toggle, reorder, delete). */
export const recordIdSchema = z.uuid();

/** A full list of ids in their new display order. */
export const reorderSchema = z.array(z.uuid()).min(1).max(500);

/**
 * Order statuses an admin can set.
 * ⚠️ Must match the database enum `public.order_status` (checked at compile time in the web app).
 */
export const ORDER_STATUS_VALUES = ["pending", "confirmed", "completed", "cancelled"] as const;
export const orderStatusSchema = z.enum(ORDER_STATUS_VALUES);
