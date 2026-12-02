// Supported languages. Bahasa Melayu is the default.
export const locales = ["ms", "en"] as const;
export type Locale = (typeof locales)[number];

export const defaultLocale: Locale = "ms";

// The chosen language is remembered in this cookie (no /en/ prefix in URLs).
export const LOCALE_COOKIE = "NEXT_LOCALE";

// All dates and times in the app use Malaysia time.
export const TIME_ZONE = "Asia/Kuala_Lumpur";

export function isLocale(value: unknown): value is Locale {
  return typeof value === "string" && (locales as readonly string[]).includes(value);
}
