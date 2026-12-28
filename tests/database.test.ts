import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { beforeAll, describe, expect, it } from "vitest";
import { places } from "@/data/places";
import {
  toAlternatives,
  toDeparture,
  toPlace,
  toRouteDetails,
  toRouteSummary,
  toUntimedDeparture,
} from "@/data/supabase-rows";
// @ts-expect-error plain JavaScript helper without types
import { buildSetupSql } from "../scripts/build-setup-sql.mjs";

/** Runs the real setup file in an in-memory PostgreSQL with stand-ins for Supabase's own parts. */
const SUPABASE_STAND_INS = `
  create role anon; create role authenticated; create role service_role bypassrls;
  create schema auth;
  create table auth.users (id uuid primary key);
  create function auth.uid() returns uuid language sql stable
    as $$ select nullif(current_setting('test.uid', true), '')::uuid $$;
  grant usage on schema auth, public to anon, authenticated, service_role;
  grant execute on function auth.uid to anon, authenticated, service_role;
  alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
  alter default privileges in schema public grant execute on functions to anon, authenticated, service_role;
`;
const OWNER = "00000000-0000-0000-0000-00000000000a";
const EDITOR = "00000000-0000-0000-0000-00000000000b";
const VERIFIER = "00000000-0000-0000-0000-00000000000c";
const STRANGER = "00000000-0000-0000-0000-00000000000d";

let db: PGlite;
type Row = Record<string, unknown>;

async function as(role: "anon" | string, sql: string, params: unknown[] = []): Promise<Row[]> {
  return db.transaction(async (tx) => {
    await tx.query("select set_config('test.uid', $1, true)", [role === "anon" ? "" : role]);
    await tx.exec(`set local role ${role === "anon" ? "anon" : "authenticated"}`);
    return (await tx.query<Row>(sql, params)).rows;
  });
}
const one = async (sql: string, params: unknown[] = []) =>
  (await db.query<Row>(sql, params)).rows[0];

const id = (n: number) => `10000000-0000-0000-0000-${String(n).padStart(12, "0")}`;
const setStatus = (
  user: string,
  schedule: string,
  status: string,
  method: string,
  on: string | null = null,
) => as(user, "select verify_schedule($1, $2, $3, $4)", [schedule, status, method, on]);
const find = (from: string, to: string | null, date: string) =>
  as("anon", "select * from find_departures($1, $2, $3)", [from, date, to]);
const untimed = (from: string, to: string, date: string) =>
  as("anon", "select * from find_untimed_departures($1, $2, $3)", [from, to, date]);
const nearby = (from: string, to: string, date: string) =>
  as("anon", "select * from nearby_towns_with_buses($1, $2, $3)", [from, to, date]);

/** Invented test buses. T1 runs on weekdays, T2 overnight on Fridays, T3 is not published. */
async function addTestBuses() {
  await db.exec(`
    insert into bus_stops (slug, city_id, name_en) select slug || '-stop', id, name_en from cities;
    insert into operators (id, name, operator_type) values ('${id(1)}', 'Test operator', 'private');
    insert into data_sources (id, name, source_type) values
      ('${id(2)}', 'Test source A', 'operator'), ('${id(3)}', 'Test source B', 'timetable_board');
    insert into routes (id, slug, name_en) values ('${id(10)}', 'r1', 'R1'), ('${id(20)}', 'r2', 'R2');
    insert into route_stops (route_id, stop_id, stop_sequence)
      select r, (select id from bus_stops where slug = s || '-stop'), n from (values
        ('${id(10)}'::uuid, 'north-paravur', 1), ('${id(10)}', 'kodungallur', 2),
        ('${id(10)}', 'vellangallur', 3), ('${id(10)}', 'irinjalakuda', 4), ('${id(10)}', 'thrissur', 5),
        ('${id(20)}', 'thiruvananthapuram', 1), ('${id(20)}', 'kodungallur', 2), ('${id(20)}', 'kozhikode', 3)
      ) v (r, s, n);
    insert into schedules (id, route_id, operator_id, category) values
      ('${id(100)}', '${id(10)}', '${id(1)}', 'ordinary'),
      ('${id(200)}', '${id(20)}', '${id(1)}', null),
      ('${id(300)}', '${id(10)}', '${id(1)}', 'ordinary');
    insert into schedule_stop_times (schedule_id, route_id, route_stop_id, arrival_time, arrival_day_offset, departure_time, departure_day_offset)
      select sch, rs.route_id, rs.id, a::time, ao, d::time, dep from (values
        ('${id(100)}'::uuid, 2, null, 0, '08:00', 0), ('${id(100)}', 5, '09:30', 0, null, 0),
        ('${id(200)}', 1, null, 0, '20:00', 0), ('${id(200)}', 2, '02:15', 1, '02:20', 1),
        ('${id(300)}', 2, null, 0, '10:00', 0)
      ) v (sch, seq, a, ao, d, dep)
      join schedules s on s.id = sch join route_stops rs on rs.route_id = s.route_id and rs.stop_sequence = seq;
    insert into service_days (schedule_id, day_type, weekday)
      select '${id(100)}'::uuid, 'weekday', generate_series(1, 5) union all select '${id(200)}'::uuid, 'weekday', 5;
    insert into schedule_sources (schedule_id, data_source_id, collected_on) values
      ('${id(100)}', '${id(2)}', '2026-12-01'), ('${id(200)}', '${id(2)}', '2026-12-01');
    update schedules set is_published = true where id in ('${id(100)}', '${id(200)}');
  `);
}

beforeAll(async () => {
  db = new PGlite();
  await db.exec(SUPABASE_STAND_INS);
  await db.exec(readFileSync("supabase/setup.sql", "utf8"));
  await db.exec(readFileSync("supabase/seed.sql", "utf8")); // Running it twice must be safe.
  for (const [user, role] of [
    [OWNER, "owner"],
    [EDITOR, "editor"],
    [VERIFIER, "verifier"],
  ]) {
    await db.query("insert into auth.users values ($1)", [user]);
    await db.query(
      "insert into admin_users (user_id, display_name, role) values ($1, 'Test', $2)",
      [user, role],
    );
  }
  await db.query("insert into auth.users values ($1)", [STRANGER]);
  await addTestBuses();
}, 60_000);

describe("setup file", () => {
  it("matches the migrations", () => {
    expect(readFileSync("supabase/setup.sql", "utf8")).toBe(buildSetupSql());
  });
  it("creates every table with Row Level Security on", async () => {
    const { rows } = await db.query<{ relname: string; relrowsecurity: boolean }>(
      "select relname, relrowsecurity from pg_class where relnamespace = 'public'::regnamespace and relkind = 'r'",
    );
    expect(rows).toHaveLength(18);
    expect(rows.filter((r) => !r.relrowsecurity)).toEqual([]);
  });
  it("starts with the same towns as the app and no bus timings", async () => {
    const rows = await as(
      "anon",
      "select slug, name_en, name_ml, district_en, district_ml, aliases, featured, latitude, longitude from cities order by sort_order",
    );
    expect(rows.map(toPlace)).toEqual(places.map((p) => ({ ...p, featured: p.featured })));
    expect(readFileSync("supabase/seed.sql", "utf8")).not.toMatch(
      /into public\.(schedules|schedule_stop_times)/,
    );
  });
});

describe("search", () => {
  it("finds a bus that passes through, with the stops between", async () => {
    const [bus, ...rest] = await find("kodungallur", "thrissur", "2026-12-28"); // Monday
    expect(rest).toEqual([]);
    expect(toDeparture(bus)).toMatchObject({
      fromSlug: "kodungallur",
      toSlug: "thrissur",
      viaSlugs: ["vellangallur", "irinjalakuda"],
      departureTime: "08:00",
      arrivalTime: "09:30",
      sourceName: "Test source A",
      daysKnown: true,
      isSample: false,
    });
  });
  it("gives the journey time, boarding stop and the bus's full route", async () => {
    const [bus] = await find("kodungallur", "thrissur", "2026-12-28");
    expect(toDeparture(bus)).toMatchObject({
      durationMinutes: 90,
      arrivesDaysLater: 0,
      routeFromSlug: "north-paravur",
      routeToSlug: "thrissur",
      boardAt: { en: "Kodungallur" },
      alightAt: { en: "Thrissur" },
      busNumber: null,
      verificationMethod: null,
    });
    const [overnight] = await find("thiruvananthapuram", "kodungallur", "2027-01-01");
    expect(toDeparture(overnight)).toMatchObject({
      durationMinutes: 375,
      arrivesDaysLater: 1,
      category: null,
    });
  });
  it("shows the whole-route fare only for the whole route", async () => {
    await db.exec(
      `update schedules set fare_rupees = 42.50, service_code = 'T-1' where id = '${id(200)}'`,
    );
    const [whole] = await find("thiruvananthapuram", "kozhikode", "2027-01-01");
    const [part] = await find("kodungallur", "kozhikode", "2027-01-02");
    expect(toDeparture(whole)).toMatchObject({ fareRupees: 42.5, busNumber: "T-1" });
    expect(toDeparture(part).fareRupees).toBeNull();
  });
  it("finds an intermediate stop and leaves its unknown arrival empty", async () => {
    const [bus] = await find("kodungallur", "irinjalakuda", "2026-12-28");
    expect(toDeparture(bus).arrivalTime).toBeNull();
  });
  it("never matches stops in the wrong order", async () => {
    expect(await find("thrissur", "kodungallur", "2026-12-28")).toEqual([]);
    expect(await find("irinjalakuda", "kodungallur", "2026-12-28")).toEqual([]);
  });
  it("does not guess a time at a stop that has none", async () => {
    expect(await find("vellangallur", "thrissur", "2026-12-28")).toEqual([]);
  });
  it("respects running days", async () => {
    expect(await find("kodungallur", "thrissur", "2026-12-27")).toEqual([]); // Sunday
  });
  it("matches an overnight bus on the morning after it set out", async () => {
    expect(await find("kodungallur", "kozhikode", "2027-01-02")).toHaveLength(1); // Saturday
    expect(await find("kodungallur", "kozhikode", "2027-01-01")).toEqual([]); // Friday
    expect(await find("thiruvananthapuram", "kozhikode", "2027-01-01")).toHaveLength(1);
  });
  it("lets a holiday rule, then a single date, override the weekday", async () => {
    await db.exec(`insert into public_holidays values ('2027-01-26', 'Test holiday');
      insert into service_days (schedule_id, day_type, runs) values ('${id(100)}', 'holiday', false)`);
    expect(await find("kodungallur", "thrissur", "2027-01-26")).toEqual([]);
    await db.exec(
      `insert into service_days (schedule_id, day_type, service_date) values ('${id(100)}', 'date', '2027-01-26')`,
    );
    expect(await find("kodungallur", "thrissur", "2027-01-26")).toHaveLength(1);
  });
  it("lists buses from a town to the end of their route", async () => {
    const rows = await find("kodungallur", null, "2027-01-02");
    expect(rows.map((r) => r.to_slug)).toEqual(["kozhikode"]);
  });
});

/** Invented buses for the journeys named in the brief. Stops are "town time" or just "town". */
describe("journeys between any two stops", () => {
  const DAY = "2027-02-01"; // Monday
  let n = 0;
  async function addBus(stops: string, { days = "1,2,3,4,5,6,7", publish = true } = {}) {
    n += 1;
    const [route, schedule] = [id(5000 + n), id(6000 + n)];
    await db.exec(`insert into routes (id, slug, name_en) values ('${route}', 'brief-${n}', 'Brief ${n}');
      insert into schedules (id, route_id, operator_id) values ('${schedule}', '${route}', '${id(1)}');
      insert into schedule_sources (schedule_id, data_source_id, collected_on) values ('${schedule}', '${id(2)}', '2027-01-01')`);
    for (const [i, stop] of stops.split(", ").entries()) {
      const [town, time] = stop.split(" ");
      await db.query(
        `with rs as (insert into route_stops (route_id, stop_id, stop_sequence)
           select $1, id, $2 from bus_stops where slug = $3 returning id)
         insert into schedule_stop_times (schedule_id, route_id, route_stop_id, arrival_time, departure_time)
           select $4::uuid, $1, id, $5::time, $5::time from rs where $5::time is not null`,
        [route, i + 1, `${town}-stop`, schedule, time ?? null],
      );
    }
    if (days)
      await db.exec(
        `insert into service_days (schedule_id, day_type, weekday) select '${schedule}', 'weekday', unnest(array[${days}])`,
      );
    if (publish) await db.exec(`update schedules set is_published = true where id = '${schedule}'`);
    return schedule;
  }
  const times = async (from: string, to: string, date = DAY) =>
    (await find(from, to, date)).map((r) => toDeparture(r).departureTime);

  beforeAll(async () => {
    await addBus("mala 08:00, irinjalakuda 08:30, thrissur 09:20");
    await addBus(
      "thrissur 06:00, irinjalakuda 06:50, vellangallur 07:05, kodungallur 07:20, north-paravur 07:50, ernakulam 08:40",
    );
    await addBus("ernakulam 10:00, north-paravur 10:45, kodungallur 11:15, guruvayur 13:00");
    await addBus("chalakudy 12:00, angamaly 12:30, aluva 12:55, kochi 13:50", { days: "7" });
  });

  it.each([
    ["mala", "thrissur", DAY, "08:00"],
    ["irinjalakuda", "ernakulam", DAY, "06:50"],
    ["vellangallur", "kodungallur", DAY, "07:05"],
    ["north-paravur", "guruvayur", DAY, "10:45"],
    ["chalakudy", "kochi", "2027-02-07", "12:00"],
  ])("finds %s to %s and nothing the other way", async (from, to, date, time) => {
    expect(await times(from, to, date)).toEqual([time]);
    expect(await times(to, from, date)).not.toContain(time);
  });

  it("keeps later buses on a busy day", async () => {
    const after = await as(
      "anon",
      "select departure_time from find_departures('kodungallur', $1, null, '10:00', 1)",
      [DAY],
    );
    expect(after.map((r) => r.departure_time)).toEqual(["11:15:00"]);
  });
  it("offers the next date when the bus does not run that day", async () => {
    const next = async (from: string, to: string) =>
      toAlternatives(
        (await as("anon", "select next_date_with_bus($1, $2, $3) as d", [from, to, DAY]))[0]?.d,
        [],
      ).nextDate;
    expect(await next("chalakudy", "kochi")).toBe("2027-02-07");
    expect(await next("kochi", "chalakudy")).toBeNull();
  });
  it("offers nearby towns that do have a bus, on both sides", async () => {
    // Nothing goes from Mala to Guruvayur. Mala reaches other Thrissur towns; Kodungallur reaches Guruvayur.
    const { towns } = toAlternatives(null, await nearby("mala", "guruvayur", DAY));
    expect(towns).toContainEqual({ side: "to", slug: "thrissur", buses: 1 });
    expect(towns).toContainEqual({ side: "from", slug: "kodungallur", buses: 1 });
    expect(towns.some((x) => x.slug === "palakkad")).toBe(false);
  });
  it("uses distance instead of district when map locations are known", async () => {
    await db.exec("create temp table saved as select id, latitude, longitude from cities");
    // Test positions only. Aluva is placed close to Guruvayur, Kodungallur far from Mala.
    await db.exec(`update cities set latitude = 10, longitude = 76 where slug in ('guruvayur', 'mala');
      update cities set latitude = 10.1, longitude = 76 where slug = 'irinjalakuda';
      update cities set latitude = 12, longitude = 76 where slug = 'kodungallur'`);
    const slugs = (await nearby("mala", "guruvayur", DAY)).map((r) => r.slug);
    expect(slugs).toContain("irinjalakuda");
    expect(slugs).not.toContain("kodungallur");
    await db.exec(
      "update cities c set latitude = s.latitude, longitude = s.longitude from saved s where s.id = c.id",
    );
  });
  it("lists a bus with no time at the stop separately, with its nearest known time", async () => {
    await addBus("thrissur 15:00, irinjalakuda, kodungallur 16:20");
    expect(await times("irinjalakuda", "kodungallur")).toEqual(["06:50"]);
    const [bus, ...rest] = (await untimed("irinjalakuda", "kodungallur", DAY)).map(
      toUntimedDeparture,
    );
    expect(rest).toEqual([]);
    expect(bus).toMatchObject({
      knownSlug: "thrissur",
      knownTime: "15:00",
      knownPosition: "before",
      daysKnown: true,
    });
    expect(await untimed("kodungallur", "irinjalakuda", DAY)).toEqual([]);
  });
  it("uses a later stop when nothing earlier is known", async () => {
    await addBus("palakkad, chalakudy, angamaly 18:00, aluva 18:30");
    expect(
      (await untimed("chalakudy", "aluva", DAY)).map((r) => [r.known_slug, r.known_position]),
    ).toEqual([["angamaly", "after"]]);
  });
  it("never reveals an unpublished bus, or one at a closed stop or operator", async () => {
    await addBus("munnar 05:00, kottayam 09:00", { publish: false });
    await addBus("munnar, kottayam 10:00", { publish: false });
    expect(await find("munnar", "kottayam", DAY)).toEqual([]);
    expect(await untimed("munnar", "kottayam", DAY)).toEqual([]);
    expect(
      await as("anon", "select next_date_with_bus('munnar', 'kottayam', $1) as d", [DAY]),
    ).toEqual([{ d: null }]);
    expect(await nearby("munnar", "kollam", DAY)).toEqual([]);

    await db.exec("update bus_stops set is_active = false where slug = 'mala-stop'");
    expect(await times("mala", "thrissur")).toEqual([]);
    await db.exec(
      "update bus_stops set is_active = true where slug = 'mala-stop'; update operators set is_active = false",
    );
    expect(await times("mala", "thrissur")).toEqual([]);
    await db.exec("update operators set is_active = true");
    expect(await times("mala", "thrissur")).toEqual(["08:00"]);
  });
  const getRoute = async (slug: string) =>
    toRouteDetails((await as("anon", "select get_route($1) as r", [slug]))[0]?.r ?? null);

  it("gives a route page its stops in order, times, days and map positions", async () => {
    const route = await getRoute("brief-2");
    expect(route?.stops.map((s) => s.placeSlug)).toEqual([
      "thrissur",
      "irinjalakuda",
      "vellangallur",
      "kodungallur",
      "north-paravur",
      "ernakulam",
    ]);
    expect(route?.stops[3]).toMatchObject({
      isExact: false,
      location: { latitude: 10.23263, longitude: 76.19513 },
    });
    expect(route?.trips).toHaveLength(1);
    expect(route?.trips[0]).toMatchObject({
      sourceName: "Test source A",
      days: { weekdays: [1, 2, 3, 4, 5, 6, 7], holidays: null, hasExceptions: false },
    });
    expect(route?.trips[0]?.times).toHaveLength(6);
    expect(route?.trips[0]?.times[0]).toEqual({
      sequence: 1,
      arrival: "06:00",
      departure: "06:00",
    });
    const [bus] = await find("vellangallur", "kodungallur", DAY);
    expect(toDeparture(bus).routeSlug).toBe("brief-2");
  });
  it("uses a stop's own position when it has one, and links the return route", async () => {
    await db.exec(`update bus_stops set latitude = 10.5, longitude = 76.2, stop_type = 'private_stand' where slug = 'thrissur-stop';
      update routes set return_route_id = '${id(5001)}' where slug = 'brief-2'`);
    const route = await getRoute("brief-2");
    expect(route?.stops[0]).toMatchObject({
      isExact: true,
      isBusStand: true,
      location: { latitude: 10.5 },
    });
    expect(route?.returnSlug).toBe("brief-1");
  });
  it("says when running days are not known", async () => {
    await addBus("munnar 07:00, angamaly 11:00", { days: "" });
    expect((await getRoute(`brief-${n}`))?.trips[0]?.days).toBeNull();
  });
  it("lists only routes with a published bus, and hides the rest completely", async () => {
    await addBus("kasaragod 05:00, kannur 07:00", { publish: false });
    expect(await getRoute(`brief-${n}`)).toBeNull();
    expect(await getRoute("no-such-route")).toBeNull();
    const routes = (await as("anon", "select * from list_routes()")).map(toRouteSummary);
    expect(routes.some((r) => r.slug === `brief-${n}`)).toBe(false);
    expect(routes.find((r) => r.slug === "brief-1")).toEqual({
      slug: "brief-1",
      stopSlugs: ["mala", "irinjalakuda", "thrissur"],
      trips: 1,
      operatorTypes: ["private"],
      isSample: false,
    });
  });
  it("keeps the internal helpers out of reach", async () => {
    await expect(
      as("anon", "select * from app_private.match_departures('mala', null, $1, null, 5)", [DAY]),
    ).rejects.toThrow(/permission denied/);
    await expect(as("anon", "select * from app_private.active_route_stops")).rejects.toThrow(
      /permission denied/,
    );
  });
});

describe("public access", () => {
  it("hides unpublished schedules and everything attached to them", async () => {
    expect(await as("anon", "select id from schedules where id = $1", [id(300)])).toEqual([]);
    expect(
      await as("anon", "select id from schedule_stop_times where schedule_id = $1", [id(300)]),
    ).toEqual([]);
  });
  it.each([
    "admin_users",
    "passenger_reports",
    "verification_logs",
    "schedule_changes",
    "source_snapshots",
    "schedules_due_for_review",
  ])("cannot read %s", async (table) => {
    await expect(as("anon", `select * from ${table}`)).rejects.toThrow(/permission denied/);
  });
  it("cannot read who approved a schedule or private source notes", async () => {
    await expect(as("anon", "select approved_by from schedules")).rejects.toThrow(
      /permission denied/,
    );
    await expect(as("anon", "select notes from data_sources")).rejects.toThrow(/permission denied/);
  });
  it.each([
    "insert into cities (slug, name_en, name_ml, district_en, district_ml) values ('x','x','x','x','x')",
    "update schedules set is_published = false",
    "delete from schedule_stop_times",
    "insert into passenger_reports (report_type, details) values ('wrong_timing', 'hello there')",
    `select verify_schedule('${id(100)}', 'operator_verified', 'operator_confirmation')`,
  ])("cannot run: %s", async (sql) => {
    await expect(as("anon", sql)).rejects.toThrow(/permission denied/);
  });
  it("gives a signed-in person who is not an administrator nothing", async () => {
    expect(await as(STRANGER, "select * from schedules")).toEqual([]);
    expect(await as(STRANGER, "select * from admin_users")).toEqual([]);
    expect(await as(STRANGER, "update schedules set is_published = false returning id")).toEqual(
      [],
    );
    await expect(
      as(STRANGER, `insert into admin_users values ('${STRANGER}', 'Me', 'owner')`),
    ).rejects.toThrow(/row-level security/);
    await expect(
      setStatus(STRANGER, id(100), "operator_verified", "operator_confirmation"),
    ).rejects.toThrow(/Only an owner or verifier/);
  });
});

describe("administrators", () => {
  it("lets an editor add a town but not mark a timing as verified", async () => {
    await as(
      EDITOR,
      "insert into cities (slug, name_en, name_ml, district_en, district_ml) values ('test-town','T','T','T','T')",
    );
    await expect(as(EDITOR, "update schedules set status = 'operator_verified'")).rejects.toThrow(
      /permission denied/,
    );
    await expect(
      setStatus(EDITOR, id(100), "operator_verified", "operator_confirmation"),
    ).rejects.toThrow(/Only an owner or verifier/);
  });
  it("stops an editor from promoting themselves", async () => {
    expect(await as(EDITOR, "update admin_users set role = 'owner' returning user_id")).toEqual([]);
  });
  it("keeps at least one owner", async () => {
    await expect(
      as(OWNER, "update admin_users set is_active = false where user_id = $1", [OWNER]),
    ).rejects.toThrow(/active owner/);
  });
  it("does not let anyone delete a schedule or forge history", async () => {
    await expect(as(OWNER, "delete from schedules")).rejects.toThrow(/permission denied/);
    await expect(as(OWNER, "delete from verification_logs")).rejects.toThrow(/permission denied/);
    await expect(as(OWNER, "update schedule_changes set new_record = '{}'")).rejects.toThrow(
      /permission denied/,
    );
    await expect(db.exec("delete from schedule_changes")).rejects.toThrow(
      /cannot be changed or deleted/,
    );
  });
});

describe("publishing and verification", () => {
  it("refuses to publish without a source", async () => {
    await expect(
      as(EDITOR, "update schedules set is_published = true where id = $1", [id(300)]),
    ).rejects.toThrow(/at least one source/);
  });
  it("refuses to leave a published schedule without a departure time", async () => {
    await expect(
      as(EDITOR, "delete from schedule_stop_times where schedule_id = $1", [id(100)]),
    ).rejects.toThrow(/departure time/);
  });
  it("requires a method that fits the status, and a date that is not in the future", async () => {
    await expect(setStatus(VERIFIER, id(100), "operator_verified", "site_visit")).rejects.toThrow(
      /does not support/,
    );
    await expect(
      setStatus(VERIFIER, id(100), "operator_verified", "operator_confirmation", "2999-01-01"),
    ).rejects.toThrow(/future/);
    await expect(
      as(VERIFIER, "select verify_schedule($1, 'operator_verified', null)", [id(100)]),
    ).rejects.toThrow(/does not support/);
  });
  it("needs two independent sources before calling a timing corroborated", async () => {
    const corroborate = () =>
      setStatus(VERIFIER, id(100), "independently_corroborated", "independent_sources");
    await db.exec(
      `insert into schedule_sources (schedule_id, data_source_id, collected_on) values ('${id(100)}', '${id(3)}', '2026-12-02')`,
    );
    await expect(corroborate()).rejects.toThrow(/two sources marked as independent/);
    await db.exec(
      `update schedule_sources set is_independent = true where schedule_id = '${id(100)}'`,
    );
    await corroborate();
    expect((await one("select status from schedules where id = $1", [id(100)]))?.status).toBe(
      "independently_corroborated",
    );
  });
  it("records a verification, then withdraws it when the timing changes", async () => {
    await setStatus(VERIFIER, id(100), "operator_verified", "operator_confirmation", "2026-12-20");
    expect(
      await one("select status, operator_confirmed, approved_by from schedules where id = $1", [
        id(100),
      ]),
    ).toEqual({ status: "operator_verified", operator_confirmed: true, approved_by: VERIFIER });
    expect((await as("anon", "select id from recently_verified(5)")).map((r) => r.id)).toEqual([
      id(100),
    ]);

    await as(
      EDITOR,
      "update schedule_stop_times set departure_time = '08:05' where schedule_id = $1 and departure_time is not null",
      [id(100)],
    );
    expect(
      await one("select status, last_verified_on from schedules where id = $1", [id(100)]),
    ).toEqual({ status: "unverified", last_verified_on: null });
    const change = await one(
      "select old_record ->> 'departure_time' as was, new_record ->> 'departure_time' as now, changed_by from schedule_changes where entity = 'schedule_stop_times' and change_type = 'update'",
    );
    expect(change).toEqual({ was: "08:00:00", now: "08:05:00", changed_by: EDITOR });
    const log = await one(
      "select previous_status, new_status, method from verification_logs where method = 'timing_changed'",
    );
    expect(log).toEqual({
      previous_status: "operator_verified",
      new_status: "unverified",
      method: "timing_changed",
    });
  });
  it("withdraws verification when the order of stops changes", async () => {
    await setStatus(OWNER, id(100), "physically_verified", "timetable_board");
    await as(
      EDITOR,
      "update route_stops set stop_sequence = 6 where route_id = $1 and stop_sequence = 5",
      [id(10)],
    );
    expect((await one("select status from schedules where id = $1", [id(100)]))?.status).toBe(
      "unverified",
    );
  });
  it("hides a discontinued bus from search but keeps its record", async () => {
    await setStatus(OWNER, id(200), "discontinued", "administrator_review");
    expect(await find("kodungallur", "kozhikode", "2027-01-02")).toEqual([]);
    expect(await as("anon", "select id from schedules where id = $1", [id(200)])).toHaveLength(1);
  });
  it("cannot attach a time to a stop on another route", async () => {
    await expect(
      db.exec(`insert into schedule_stop_times (schedule_id, route_id, route_stop_id, departure_time)
      select '${id(100)}', '${id(10)}', id, '09:00' from route_stops where route_id = '${id(20)}' limit 1`),
    ).rejects.toThrow(/foreign key/);
  });
  it("lets an import propose a change that waits for a decision", async () => {
    await as(
      EDITOR,
      "insert into schedule_changes (schedule_id, entity, change_type, new_record) values ($1, 'schedules', 'update', '{}')",
      [id(100)],
    );
    expect(
      await as(
        EDITOR,
        "update schedule_changes set state = 'rejected' where state = 'proposed' returning state",
      ),
    ).toEqual([{ state: "rejected" }]);
    expect(await as(EDITOR, "update schedule_changes set state = 'applied' returning id")).toEqual(
      [],
    );
  });
});
