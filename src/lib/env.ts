import "server-only";
import { envSchema } from "./env-schema";

/** Server environment, checked once at start-up. Wrong values stop the app with a clear message. */
export const env = envSchema.parse(process.env);
