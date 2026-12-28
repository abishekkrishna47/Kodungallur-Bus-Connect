import "server-only";
import { allowsSampleData } from "@/lib/env-schema";
import { env } from "@/lib/env";
import { emptyRepository, type BusRepository } from "./repository";
import { sampleRepository } from "./sample-repository";
import { createSupabaseRepository } from "./supabase-repository";

function choose(): BusRepository {
  if (env.BUS_DATA_SOURCE === "supabase" && env.SUPABASE_URL && env.SUPABASE_PUBLISHABLE_KEY) {
    return createSupabaseRepository(env.SUPABASE_URL, env.SUPABASE_PUBLISHABLE_KEY);
  }
  if (env.BUS_DATA_SOURCE === "sample" && allowsSampleData(env)) return sampleRepository;
  return emptyRepository;
}

const repository = choose();

/** The data source chosen in the environment settings. */
export function getRepository(): BusRepository {
  return repository;
}
