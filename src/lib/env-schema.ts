import { z } from "zod";

const blankAsMissing = (value: unknown) => (value === "" ? undefined : value);

/** Secret keys skip Row Level Security, so the public site refuses to start with one. */
export function isSecretKey(key: string): boolean {
  if (key.startsWith("sb_secret_")) return true;
  const payload = key.split(".")[1];
  if (!payload) return false;
  try {
    return JSON.parse(Buffer.from(payload, "base64url").toString("utf8")).role === "service_role";
  } catch {
    return false;
  }
}

/** Sample data shows only under `npm run dev` or on a Vercel preview, never on a live site. */
export function allowsSampleData(e: { NODE_ENV?: string; VERCEL_ENV?: string }): boolean {
  return e.NODE_ENV !== "production" || e.VERCEL_ENV === "preview";
}

export const envSchema = z
  .object({
    BUS_DATA_SOURCE: z.preprocess(
      blankAsMissing,
      z.enum(["none", "sample", "supabase"]).default("none"),
    ),
    SUPABASE_URL: z.preprocess(blankAsMissing, z.url().optional()),
    SUPABASE_PUBLISHABLE_KEY: z.preprocess(
      blankAsMissing,
      z
        .string()
        .refine((key) => !isSecretKey(key), "Use the publishable (anon) key, never the secret key.")
        .optional(),
    ),
    SITE_URL: z.preprocess(blankAsMissing, z.url().default("http://localhost:3000")),
    CONTACT_EMAIL: z.preprocess(blankAsMissing, z.email().optional()),
    NODE_ENV: z.string().optional(),
    VERCEL_ENV: z.preprocess(
      blankAsMissing,
      z.enum(["production", "preview", "development"]).optional(),
    ),
  })
  .refine(
    (e) => e.BUS_DATA_SOURCE !== "supabase" || (e.SUPABASE_URL && e.SUPABASE_PUBLISHABLE_KEY),
    "BUS_DATA_SOURCE=supabase needs SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY.",
  );
