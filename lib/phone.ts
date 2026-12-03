// Malaysian phone numbers.
//
// Members type numbers in many ways ("012-345 6789", "60123456789", "+6012…").
// We store one format, E.164 without spaces: "+60123456789". The database checks
// the same pattern (profiles.phone).

/** Returns "+60…" or null if the number isn't a valid Malaysian number. */
export function normalizeMyPhone(input: string): string | null {
  let digits = input.replace(/[\s\-().]/g, "");
  if (digits.startsWith("+")) digits = digits.slice(1);
  if (!/^\d+$/.test(digits)) return null;

  if (digits.startsWith("60")) digits = digits.slice(2);
  else if (digits.startsWith("0")) digits = digits.slice(1);
  else return null;

  // Mobile: 1x + 7 or 8 digits (e.g. 12 345 6789, 11 2345 6789).
  // Landline: area code 3–9 + 7 or 8 digits (e.g. 5 123 4567, 3 1234 5678).
  if (!/^(1\d{8,9}|[3-9]\d{7,8})$/.test(digits)) return null;

  return `+60${digits}`;
}

/** "+60123456789" → "012-345 6789" (how Malaysians usually write it). */
export function formatMyPhone(e164: string): string {
  const local = `0${e164.replace(/^\+60/, "")}`;
  if (local.startsWith("011")) return `${local.slice(0, 3)}-${local.slice(3, 7)} ${local.slice(7)}`;
  if (local.startsWith("01")) return `${local.slice(0, 3)}-${local.slice(3, 6)} ${local.slice(6)}`;
  return `${local.slice(0, 2)}-${local.slice(2, 6)} ${local.slice(6)}`;
}

/** WhatsApp chat link, e.g. https://wa.me/60123456789 */
export function whatsAppLink(e164: string): string {
  return `https://wa.me/${e164.replace(/^\+/, "")}`;
}

/** Phone call link, e.g. tel:+60123456789 */
export function telLink(e164: string): string {
  return `tel:${e164}`;
}
