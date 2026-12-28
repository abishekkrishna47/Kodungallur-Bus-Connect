import { notFound } from "next/navigation";

/** Unknown addresses are sent here by next.config.ts, then to the translated "not found" screen. */
export default function MissingPage() {
  notFound();
}
