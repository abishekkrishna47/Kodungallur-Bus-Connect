import { notFound } from "next/navigation";
import { getDictionary } from "./index";
import { isLocale } from "./config";

/** Reads the language of a page and its text in one step. */
export async function readLocale(params: Promise<{ locale: string }>) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  return { locale, t: getDictionary(locale) };
}
