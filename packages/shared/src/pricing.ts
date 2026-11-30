/**
 * The pickup discount actually applied to an order: the shop's setting,
 * but never more than the subtotal (an order can't cost less than £0).
 *
 * ⚠️ Must match the rule in the place_order database function
 * (supabase/migrations/20261130154200_customer_phone_matching.sql),
 * which is what really sets the saved total. This copy only drives what
 * the customer sees at checkout and in the WhatsApp message.
 */
export function applyPickupDiscount(subtotalPence: number, discountSettingPence: number): number {
  return Math.max(0, Math.min(discountSettingPence, subtotalPence));
}
