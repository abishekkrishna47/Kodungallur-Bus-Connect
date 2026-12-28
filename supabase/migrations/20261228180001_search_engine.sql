-- Stage 4: a faster search, buses with an unknown time, and help when nothing is found.
--
-- These functions run with the owner's rights, because checking access row by row made them slow.
-- So each one must itself keep to published schedules and active places. The tests check this.

drop function if exists public.find_departures(text, text, date, boolean, integer);
drop function if exists app_private.runs_on(uuid, date);

create index service_days_schedule_idx on public.service_days (schedule_id);
create index route_stops_route_idx on public.route_stops (route_id, stop_sequence, stop_id);
create index schedules_live_route_idx on public.schedules (route_id) where is_published;

-- Stops that passengers may see, with their town.
create view app_private.active_route_stops as
select rs.id, rs.route_id, rs.stop_sequence, c.id as city_id, c.slug, b.name_en, b.name_ml
from public.route_stops rs
join public.bus_stops b on b.id = rs.stop_id and b.is_active
join public.cities c on c.id = b.city_id and c.is_active;

-- True or false when the running days are known. Null when they are not.
create function app_private.runs_on(p_schedule_id uuid, p_date date, p_is_holiday boolean) returns boolean
language sql stable as $$
  select case
    when bool_or(day_type = 'date' and service_date = p_date)
      then bool_or(runs) filter (where day_type = 'date' and service_date = p_date)
    when p_is_holiday and bool_or(day_type = 'holiday')
      then bool_or(runs) filter (where day_type = 'holiday')
    when bool_or(day_type = 'weekday')
      then coalesce(bool_or(runs) filter (where weekday = extract(isodow from p_date)), false)
  end
  from public.service_days where schedule_id = p_schedule_id
$$;

-- Which buses go from one town to another, in the right order, on the day the passenger boards.
-- A bus that set out the evening before is checked against the day it set out.
create function app_private.match_departures(
  p_from text, p_to text, p_date date, p_after time, p_limit integer
) returns table (schedule_id uuid, from_id uuid, to_id uuid, departure_time time, days_known boolean)
language sql stable security definer set search_path = '' as $$
  with towns as materialized (
    select b.id as stop_id, c.slug
    from public.bus_stops b join public.cities c on c.id = b.city_id and c.is_active
    where b.is_active and c.slug <> p_from and (p_to is null or c.slug = p_to)
  ), trips as materialized (
    -- With p_to: the first stop in that town. Without it: the last stop of the route.
    select distinct on (board.id) board.route_id, board.id as from_id, board.stop_sequence, a.id as to_id
    from public.cities c
    join public.bus_stops b on b.city_id = c.id and b.is_active
    join public.route_stops board on board.stop_id = b.id
    join public.route_stops a on a.route_id = board.route_id and a.stop_sequence > board.stop_sequence
    join towns on towns.stop_id = a.stop_id
    where c.slug = p_from and c.is_active
    order by board.id, case when p_to is null then -a.stop_sequence else a.stop_sequence end
  ), holidays as materialized (
    select holiday_date from public.public_holidays where holiday_date between p_date - 3 and p_date
  ), timed as (
    select distinct on (s.id) s.id, t.from_id, t.to_id, st.departure_time,
      p_date - st.departure_day_offset as service_date
    from trips t
    join public.routes r on r.id = t.route_id and r.is_active
    join public.schedules s on s.route_id = t.route_id and s.is_published and s.status <> 'discontinued'
    join public.operators o on o.id = s.operator_id and o.is_active
    join public.schedule_stop_times st on st.schedule_id = s.id and st.route_stop_id = t.from_id
      and st.departure_time is not null
    where (s.valid_from is null or s.valid_from <= p_date - st.departure_day_offset)
      and (s.valid_until is null or s.valid_until >= p_date - st.departure_day_offset)
    order by s.id, t.stop_sequence
  )
  select timed.id, timed.from_id, timed.to_id, timed.departure_time, day.runs is not null
  from timed
  cross join lateral (
    select app_private.runs_on(timed.id, timed.service_date,
      timed.service_date in (select holiday_date from holidays)) as runs offset 0
  ) day
  where (p_after is null or timed.departure_time >= p_after)
    and day.runs is distinct from false
  order by timed.departure_time, timed.id
  limit least(greatest(p_limit, 1), 500)
$$;

create type app_private.departure as (
  id uuid, from_slug text, to_slug text, via_slugs text[], departure_time time, arrival_time time,
  operator_name text, operator_type public.operator_type, category public.bus_category,
  air_conditioned boolean, status public.verification_status, last_verified_on date,
  source_name text, days_known boolean, duration_minutes integer, arrives_days_later integer,
  route_from_slug text, route_to_slug text, board_stop_en text, board_stop_ml text,
  alight_stop_en text, alight_stop_ml text, bus_number text, fare_rupees numeric,
  verification_method text
);

-- Everything the site shows about one bus between two of its stops.
create function app_private.describe_departure(
  p_schedule_id uuid, p_from_id uuid, p_to_id uuid, p_days_known boolean
) returns app_private.departure
language sql stable security definer set search_path = '' as $$
  select
    s.id, f.slug, t.slug,
    coalesce((select array_agg(v.slug order by v.first_sequence) from (
      select a.slug, min(a.stop_sequence) as first_sequence from app_private.active_route_stops a
      where a.route_id = s.route_id and a.stop_sequence > f.stop_sequence
        and a.stop_sequence < t.stop_sequence and a.slug not in (f.slug, t.slug)
      group by a.slug) v), '{}'),
    ft.departure_time, tt.arrival_time, o.name, o.operator_type, s.category, s.air_conditioned,
    s.status, s.last_verified_on,
    coalesce((select string_agg(distinct d.name, ', ') from public.schedule_sources ss
      join public.data_sources d on d.id = ss.data_source_id and d.is_active
      where ss.schedule_id = s.id), ''),
    p_days_known,
    case when tt.arrival_time is not null then
      ((tt.arrival_day_offset - ft.departure_day_offset) * 1440
        + extract(epoch from tt.arrival_time - ft.departure_time) / 60)::integer end,
    case when tt.arrival_time is not null then tt.arrival_day_offset - ft.departure_day_offset end,
    ends.first_slug, ends.last_slug, f.name_en, f.name_ml, t.name_en, t.name_ml,
    coalesce(b.registration_number, s.service_code, b.service_name),
    -- The stored fare covers the whole route, so it is left out for part of a route.
    case when f.stop_sequence = ends.first_sequence and t.stop_sequence = ends.last_sequence
      then s.fare_rupees end,
    s.verification_method
  from public.schedules s
  join public.operators o on o.id = s.operator_id
  join app_private.active_route_stops f on f.id = p_from_id
  join app_private.active_route_stops t on t.id = p_to_id
  join public.schedule_stop_times ft on ft.schedule_id = s.id and ft.route_stop_id = f.id
  left join public.schedule_stop_times tt on tt.schedule_id = s.id and tt.route_stop_id = t.id
  left join public.buses b on b.id = s.bus_id and b.is_active
  cross join lateral (
    select (array_agg(a.slug order by a.stop_sequence))[1] as first_slug,
      (array_agg(a.slug order by a.stop_sequence desc))[1] as last_slug,
      min(a.stop_sequence) as first_sequence, max(a.stop_sequence) as last_sequence
    from app_private.active_route_stops a where a.route_id = s.route_id
  ) ends
  where s.id = p_schedule_id and s.is_published
$$;

-- Departures from a town, optionally to another town the bus reaches later on its route.
create function public.find_departures(
  p_from text, p_date date, p_to text default null, p_after time default null, p_limit integer default 500
) returns setof app_private.departure
language sql stable security definer set search_path = '' as $$
  select d.* from app_private.match_departures(p_from, p_to, p_date, p_after, p_limit) m
  cross join lateral app_private.describe_departure(m.schedule_id, m.from_id, m.to_id, m.days_known) d
  order by d.departure_time, d.id
$$;

-- The latest verified schedules, shown from their first timed stop to the end of the route.
create function public.recently_verified(p_limit integer default 3) returns setof app_private.departure
language sql stable security definer set search_path = '' as $$
  with newest as (
    select s.id, s.route_id, s.last_verified_on, s.approved_at from public.schedules s
    join public.routes r on r.id = s.route_id and r.is_active
    join public.operators o on o.id = s.operator_id and o.is_active
    where s.is_published
      and s.status in ('operator_verified', 'physically_verified', 'independently_corroborated')
    order by s.last_verified_on desc, s.approved_at desc, s.id
    limit least(greatest(p_limit, 1), 50)
  )
  select d.* from newest n
  cross join lateral (
    select a.id, a.stop_sequence, a.slug from public.schedule_stop_times st
    join app_private.active_route_stops a on a.id = st.route_stop_id
    where st.schedule_id = n.id and st.departure_time is not null
    order by a.stop_sequence limit 1
  ) f
  cross join lateral (
    select a.id from app_private.active_route_stops a
    where a.route_id = n.route_id and a.stop_sequence > f.stop_sequence and a.slug <> f.slug
    order by a.stop_sequence desc limit 1
  ) t
  cross join lateral app_private.describe_departure(n.id, f.id, t.id,
    exists (select 1 from public.service_days sd where sd.schedule_id = n.id)) d
  order by n.last_verified_on desc, n.approved_at desc, n.id
$$;

-- Buses that make the journey but have no recorded time at the boarding town. The nearest known
-- time on the route is returned with its own town, and is never presented as the boarding time.
create function public.find_untimed_departures(p_from text, p_to text, p_date date)
returns table (
  id uuid, operator_name text, operator_type public.operator_type, category public.bus_category,
  status public.verification_status, source_name text, days_known boolean,
  route_from_slug text, route_to_slug text,
  known_slug text, known_time time, known_position text
)
language sql stable security definer set search_path = '' as $$
  with trips as materialized (
    select distinct on (board.route_id) board.route_id, board.stop_sequence as from_sequence, alight.stop_sequence as to_sequence
    from app_private.active_route_stops board
    join app_private.active_route_stops alight on alight.route_id = board.route_id
      and alight.stop_sequence > board.stop_sequence and alight.slug = p_to
    where board.slug = p_from and p_from <> p_to
    order by board.route_id, board.stop_sequence, alight.stop_sequence
  )
  select s.id, o.name, o.operator_type, s.category, s.status,
    coalesce((select string_agg(distinct d.name, ', ') from public.schedule_sources ss
      join public.data_sources d on d.id = ss.data_source_id and d.is_active
      where ss.schedule_id = s.id), ''),
    day.runs is not null,
    (select a.slug from app_private.active_route_stops a where a.route_id = s.route_id order by a.stop_sequence limit 1),
    (select a.slug from app_private.active_route_stops a where a.route_id = s.route_id order by a.stop_sequence desc limit 1),
    known.slug, known.clock,
    case when known.slug = p_from then 'here' when known.stop_sequence < t.from_sequence then 'before' else 'after' end
  from trips t
  join public.routes r on r.id = t.route_id and r.is_active
  join public.schedules s on s.route_id = t.route_id and s.is_published and s.status <> 'discontinued'
  join public.operators o on o.id = s.operator_id and o.is_active
  cross join lateral (
    select a.slug, a.stop_sequence, coalesce(st.departure_time, st.arrival_time) as clock,
      case when st.departure_time is not null then st.departure_day_offset else st.arrival_day_offset end as day_offset
    from public.schedule_stop_times st
    join app_private.active_route_stops a on a.id = st.route_stop_id
    where st.schedule_id = s.id
    order by a.stop_sequence > t.from_sequence, abs(a.stop_sequence - t.from_sequence) limit 1
  ) known
  cross join lateral (
    select p_date - known.day_offset as service_date,
      app_private.runs_on(s.id, p_date - known.day_offset, exists (
        select 1 from public.public_holidays h where h.holiday_date = p_date - known.day_offset)) as runs
  ) day
  where not exists (
      select 1 from public.schedule_stop_times st
      join app_private.active_route_stops a on a.id = st.route_stop_id
      where st.schedule_id = s.id and a.slug = p_from and st.departure_time is not null
        and a.stop_sequence < (select max(z.stop_sequence) from app_private.active_route_stops z
          where z.route_id = s.route_id and z.slug = p_to))
    and (s.valid_from is null or s.valid_from <= day.service_date)
    and (s.valid_until is null or s.valid_until >= day.service_date)
    and day.runs is distinct from false
  order by known.clock, s.id
  limit 50
$$;

-- The first of the next 14 days with a bus for this journey, or null.
create function public.next_date_with_bus(p_from text, p_to text, p_date date) returns date
language sql stable security definer set search_path = '' as $$
  select p_date + n from generate_series(1, 14) n
  where exists (select 1 from app_private.match_departures(p_from, p_to, p_date + n, null, 1))
  order by n limit 1
$$;

-- Nearby towns that do have a bus that day: instead of the destination ('to') or the start ('from').
-- Nearby means the same district, or within 25 km when both map locations are known.
create function public.nearby_towns_with_buses(p_from text, p_to text, p_date date)
returns table (side text, slug text, buses integer)
language sql stable security definer set search_path = '' as $$
  with near as materialized (
    select ends.side, c.slug, c.sort_order,
      -- least() skips nulls, so an unknown location has to be handled first.
      case when c.latitude is not null and e.latitude is not null then 6371 * 2 * asin(least(1, sqrt(
        sin(radians(c.latitude - e.latitude) / 2) ^ 2
        + cos(radians(e.latitude)) * cos(radians(c.latitude)) * sin(radians(c.longitude - e.longitude) / 2) ^ 2
      ))) end as km,
      c.district_en = e.district_en as same_district
    from (values ('to', p_to), ('from', p_from)) ends (side, slug)
    join public.cities e on e.slug = ends.slug and e.is_active
    join public.cities c on c.is_active and c.slug not in (p_from, p_to)
  ), candidates as materialized (
    select n.side, n.slug, n.sort_order, n.km from near n
    where n.km <= 25 or (n.km is null and n.same_district)
  ), counted as (
    select c.*, (select count(*) from app_private.match_departures(
      case when c.side = 'from' then c.slug else p_from end,
      case when c.side = 'from' then p_to else c.slug end, p_date, null, 100))::integer as buses
    from candidates c
  ), ranked as (
    select counted.*, row_number() over (partition by counted.side order by counted.km nulls last, counted.buses desc, counted.sort_order) as place
    from counted where counted.buses > 0
  )
  select ranked.side, ranked.slug, ranked.buses from ranked where ranked.place <= 4
  order by ranked.side desc, ranked.place
$$;

-- Only the public functions can be called. The helpers stay out of reach.
revoke all on app_private.active_route_stops from public, anon, authenticated;
revoke execute on function
  app_private.runs_on(uuid, date, boolean),
  app_private.match_departures(text, text, date, time, integer),
  app_private.describe_departure(uuid, uuid, uuid, boolean) from public, anon, authenticated;
revoke execute on function
  public.find_departures(text, date, text, time, integer), public.recently_verified(integer),
  public.find_untimed_departures(text, text, date), public.next_date_with_bus(text, text, date),
  public.nearby_towns_with_buses(text, text, date) from public;
grant execute on function
  public.find_departures(text, date, text, time, integer), public.recently_verified(integer),
  public.find_untimed_departures(text, text, date), public.next_date_with_bus(text, text, date),
  public.nearby_towns_with_buses(text, text, date) to anon, authenticated, service_role;
