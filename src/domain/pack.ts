import type { Departure } from "./types";

/**
 * A long list repeats the same sources, stops and operators hundreds of times. Packing sends each
 * different value once and then only its position, so busy routes stay light on slow phones.
 */
export function packDepartures(buses: Departure[]): string {
  const fields = Object.keys(buses[0] ?? {}) as (keyof Departure)[];
  const values: unknown[] = [];
  const positions = new Map<string, number>();
  const rows = buses.map((bus) =>
    fields.map((field) => {
      const key = JSON.stringify(bus[field]);
      const known = positions.get(key);
      if (known !== undefined) return known;
      positions.set(key, values.length);
      return values.push(bus[field]) - 1;
    }),
  );
  return JSON.stringify([fields, values, rows]);
}

export function unpackDepartures(packed: string): Departure[] {
  const [fields, values, rows] = JSON.parse(packed) as [string[], unknown[], number[][]];
  return rows.map(
    (row) =>
      Object.fromEntries(
        fields.map((field, i) => [field, values[row[i] ?? -1]]),
      ) as unknown as Departure,
  );
}
