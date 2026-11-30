/**
 * Contact details now live in the shop_settings table (edited in the admin panel).
 * This file only keeps display helpers.
 */

/** "447498184294" → "+44 7498 184294". Other numbers are shown with a leading +. */
export function formatWhatsappNumber(number: string): string {
  if (number.startsWith("44") && number.length === 12) {
    return `+44 ${number.slice(2, 6)} ${number.slice(6)}`;
  }
  return `+${number}`;
}
