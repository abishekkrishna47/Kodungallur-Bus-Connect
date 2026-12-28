# Database

## Set it up

1. Create a free account and a new project at https://supabase.com. Choose the region nearest Kerala, and keep the database password safe. The app does not need it.
2. Open the project's **SQL Editor** and start a new query.
3. Copy everything in `supabase/setup.sql`, paste it in and press **Run**. Run it once only. If any part fails, nothing is saved.
4. In the project's **API settings**, find the project URL and the **publishable** key (older projects call it **anon**).
5. Copy `.env.example` to `.env.local` and fill in:
   ```
   BUS_DATA_SOURCE=supabase
   SUPABASE_URL=your project URL
   SUPABASE_PUBLISHABLE_KEY=your publishable key
   ```
6. Restart the site. The Destinations page should list 21 towns, now read from your database.

Never put the **secret** or **service_role** key in this app or send it to anyone. It skips every security rule.

**Already set up your database?** Don't run `setup.sql` again. In the SQL Editor, run each file in `supabase/migrations` that is newer than your last setup, in order of file name:

| If you last set up in | Run |
|---|---|
| Stage 2 | `20261228170001_search_details.sql`, `20261228180001_search_engine.sql`, `20261228190001_route_pages.sql` |
| Stage 3 | `20261228180001_search_engine.sql`, `20261228190001_route_pages.sql` |
| Stage 4 | `20261228190001_route_pages.sql` |

New projects need only `setup.sql`.

## Make yourself the owner

1. In Supabase, open **Authentication** and add a user with your email address.
2. In the Authentication settings, turn off new sign-ups. Passengers never need an account.
3. In the SQL Editor, run this with your own email address and name:
   ```sql
   insert into public.admin_users (user_id, display_name, role)
   select id, 'Your name', 'owner' from auth.users where email = 'you@example.com';
   ```

The administrator screens arrive in Stage 9. Until then, use Supabase's Table Editor. It works as the database owner, so it skips the access rules. Publishing rules and history still apply.

## Tables

| Group | Tables |
|---|---|
| Places | `cities`, `bus_stops` |
| Services | `operators`, `buses`, `routes`, `route_stops`, `schedules`, `schedule_stop_times`*, `service_days`, `public_holidays`* |
| Evidence | `data_sources`, `source_snapshots`, `schedule_sources` |
| Trust and history | `verification_logs`, `schedule_changes` |
| People | `admin_users`, `passenger_reports`, `announcements` |

\* Added to the 16 in the brief:

- **`schedule_stop_times`** holds the time at each stop. A bus that only passes through Kodungallur, and any connection, needs this.
- **`public_holidays`** says which dates are holidays, so holiday timetables can apply.

```mermaid
erDiagram
  cities ||--o{ bus_stops : has
  bus_stops ||--o{ route_stops : "is used in"
  routes ||--o{ route_stops : "lists in order"
  routes ||--o{ schedules : "is run by"
  operators ||--o{ schedules : operates
  operators ||--o{ buses : owns
  buses |o--o{ schedules : "may run"
  schedules ||--o{ schedule_stop_times : "is timed at"
  route_stops ||--o{ schedule_stop_times : at
  schedules ||--o{ service_days : "runs on"
  schedules ||--o{ schedule_sources : "is backed by"
  data_sources ||--o{ schedule_sources : supports
  data_sources ||--o{ source_snapshots : "is kept as"
  schedules ||--o{ verification_logs : "is checked in"
```

## Rules the database enforces

- A schedule cannot be published without a source and a departure time.
- Only an owner or verifier can change a verification status, and only through `verify_schedule()`.
- "Independently corroborated" needs two different sources that an administrator marked as independent.
- If a verified timing, its running days, its stops or its operator changes, it goes back to Unverified.
- Every edit is kept in `schedule_changes`. Logs, history and evidence cannot be edited or deleted.
- Imports can only propose changes. An administrator decides.
- No running days recorded means "not confirmed". The site says so and never assumes daily.

## Who can do what

| | Public | Verifier | Editor | Owner |
|---|---|---|---|---|
| Read published schedules | Yes | Yes | Yes | Yes |
| Read drafts, logs and reports | No | Yes | Yes | Yes |
| Add and edit schedules | No | No | Yes | Yes |
| Mark as verified | No | Yes | No | Yes |
| Manage administrators | No | No | No | Yes |

An account that is not in `admin_users` can read nothing extra.

## Search functions

The site reads timings only through these functions. They skip the row-by-row access checks for speed, so each one filters to published schedules and active places itself. The tests check that.

| Function | Returns |
|---|---|
| `find_departures` | Buses from a town, or between two towns, in the right order on a date |
| `find_untimed_departures` | Buses on that journey with no recorded time at the boarding town |
| `next_date_with_bus` | The next of 14 days with a bus for that journey |
| `nearby_towns_with_buses` | Towns in the same district, or within 25 km when map locations exist |
| `list_routes`, `get_route` | The route list, and one route with its stops, trips and map positions |
| `recently_verified` | The newest verified schedules |

## Map positions

Town centres come from GeoNames (CC BY 4.0). North Paravur, Mala, Vellangallur, Ernakulam and Palakkad come from Wikipedia. `cities.location_source` records which. Check them on the map, and correct any in the `cities` table.

They mark the town, not a bus stand. To show a real stand or stop, fill in `latitude` and `longitude` in `bus_stops`.

The map background uses OpenStreetMap's free tile server. It is fine for a small site, must show its credit, and comes with no guarantee. If the site gets busy, change the address in `src/lib/map.ts` to a hosted tile provider.

## Changing the database later

Add a new file in `supabase/migrations`. Never edit one you have already run. `npm run db:bundle` rebuilds `setup.sql` for new projects.

## Backups

Check what your Supabase plan includes. Whatever the plan, export the data regularly once real timings are in.
