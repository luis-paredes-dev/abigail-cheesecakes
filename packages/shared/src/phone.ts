/**
 * Turns a phone number as people type it into international digits for WhatsApp links:
 * "07700 900123", "+44 (0)7700 900123" and "0044 7700 900123" → "447700900123".
 * Returns null if it can't be a phone number.
 *
 * ⚠️ Same rules (UK default) as the database function public.normalise_phone,
 * which matches returning customers. Keep the two in step.
 */
export function toInternationalDigits(text: string): string | null {
  let value = text.replace(/[^0-9+]/g, "");

  if (value.startsWith("+")) {
    value = value.slice(1).replace(/\+/g, "");
  } else if (value.startsWith("00")) {
    value = value.slice(2);
  } else if (value.startsWith("0")) {
    value = `44${value.slice(1)}`;
  } else if (value.startsWith("7") && value.length === 10) {
    value = `44${value}`;
  }

  // "+44 (0)7700…" leaves a 0 after the country code.
  if (value.startsWith("440")) {
    value = `44${value.slice(3)}`;
  }

  return /^[1-9][0-9]{7,14}$/.test(value) ? value : null;
}
