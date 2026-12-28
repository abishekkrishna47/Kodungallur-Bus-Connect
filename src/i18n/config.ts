export const locales = ["en", "ml"] as const;
export type Locale = (typeof locales)[number];
export const defaultLocale: Locale = "en";

export function isLocale(value: string): value is Locale {
  return (locales as readonly string[]).includes(value);
}

/** Removes a language prefix: "/ml/find" and "/en/find" both become "/find". */
export function stripLocale(pathname: string): string {
  return pathname.replace(/^\/(en|ml)(?=\/|$)/, "") || "/";
}

/** English lives at the root ("/find") and Malayalam under "/ml" ("/ml/find"). */
export function localePath(locale: Locale, path: string): string {
  if (locale === defaultLocale) return path;
  return path === "/" ? `/${locale}` : `/${locale}${path}`;
}

/** Fills "{name}" slots in a translated sentence. */
export function fill(template: string, values: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (slot, key: string) => String(values[key] ?? slot));
}
