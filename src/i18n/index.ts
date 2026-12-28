import type { Locale } from "./config";
import { en, type Dictionary } from "./en";
import { ml } from "./ml";

export type { Dictionary };

export function getDictionary(locale: Locale): Dictionary {
  return locale === "ml" ? ml : en;
}
