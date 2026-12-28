-- Stage 3: the search also returns duration, boarding stop, bus number, fare and how it was verified.

drop function if exists public.find_departures(text, text, date, boolean, integer);

comment on column public.schedules.fare_rupees is 'Fare for the whole route, from its first stop to its last.';

-- Departures from a town, optionally to another town that the bus reaches later on its route.
-- p_date is the date the passenger boards. A bus that started the evening before is matched on
-- the day it set out.
create function public.find_departures(
  p_from text default null,
  p_to text default null,
  p_date date default null,
  p_verified_only boolean default false,
  p_limit integer default 200
) returns table (
  id uuid,
  from_slug text,
  to_slug text,
  via_slugs text[],
  departure_time time,
  arrival_time time,
  operator_name text,
  operator_type public.operator_type,
  category public.bus_category,
  air_conditioned boolean,
  status public.verification_status,
  last_verified_on date,
  source_name text,
  days_known boolean,
  duration_minutes integer,
  arrives_days_later integer,
  route_from_slug text,
  route_to_slug text,
  board_stop_en text,
  board_stop_ml text,
  alight_stop_en text,
  alight_stop_ml text,
  bus_number text,
  fare_rupees numeric,
  verification_method text
)
language sql stable set search_path = '' as $$
  with matches as (
    select distinct on (s.id)
      s.id, s.route_id, s.operator_id, s.category, s.air_conditioned, s.status, s.last_verified_on,
      s.bus_id, s.service_code, s.fare_rupees, s.verification_method,
      board_stop.name_en as board_stop_en, board_stop.name_ml as board_stop_ml,
      alight.name_en as alight_stop_en, alight.name_ml as alight_stop_ml,
      times.departure_day_offset, alight.arrival_day_offset,
      board_city.slug as from_slug, board.stop_sequence as from_sequence, times.departure_time,
      alight.slug as to_slug, alight.stop_sequence as to_sequence, alight.arrival_time,
      day.runs is not null as days_known
    from public.schedules s
    join public.schedule_stop_times times on times.schedule_id = s.id and times.departure_time is not null
    join public.route_stops board on board.id = times.route_stop_id
    join public.bus_stops board_stop on board_stop.id = board.stop_id
    join public.cities board_city on board_city.id = board_stop.city_id
    -- With p_to: the first later stop in that town. Without it: the last stop of the route.
    cross join lateral (
      select c.slug, rs.stop_sequence, t.arrival_time, t.arrival_day_offset, b.name_en, b.name_ml
      from public.route_stops rs
      join public.bus_stops b on b.id = rs.stop_id
      join public.cities c on c.id = b.city_id
      left join public.schedule_stop_times t on t.route_stop_id = rs.id and t.schedule_id = s.id
      where rs.route_id = s.route_id
        and rs.stop_sequence > board.stop_sequence
        and (p_to is null or c.slug = p_to)
      order by case when p_to is null then -rs.stop_sequence else rs.stop_sequence end
      limit 1
    ) alight
    cross join lateral (
      select p_date - times.departure_day_offset as service_date,
        app_private.runs_on(s.id, coalesce(p_date, current_date) - times.departure_day_offset) as runs
    ) day
    where s.is_published
      and s.status <> 'discontinued'
      and (p_from is null or board_city.slug = p_from)
      and board_city.slug <> alight.slug
      and (not p_verified_only
        or s.status in ('operator_verified', 'physically_verified', 'independently_corroborated'))
      and (p_date is null or (
        (s.valid_from is null or s.valid_from <= day.service_date)
        and (s.valid_until is null or s.valid_until >= day.service_date)
        and day.runs is distinct from false))
    order by s.id, board.stop_sequence
  )
  select m.id, m.from_slug, m.to_slug,
    coalesce((
      select array_agg(v.slug order by v.first_sequence) from (
        select c.slug, min(rs.stop_sequence) as first_sequence
        from public.route_stops rs
        join public.bus_stops b on b.id = rs.stop_id
        join public.cities c on c.id = b.city_id
        where rs.route_id = m.route_id
          and rs.stop_sequence > m.from_sequence and rs.stop_sequence < m.to_sequence
          and c.slug not in (m.from_slug, m.to_slug)
        group by c.slug
      ) v), '{}'),
    m.departure_time, m.arrival_time, o.name, o.operator_type, m.category, m.air_conditioned,
    m.status, m.last_verified_on,
    coalesce((
      select string_agg(distinct d.name, ', ')
      from public.schedule_sources ss join public.data_sources d on d.id = ss.data_source_id
      where ss.schedule_id = m.id), ''),
    m.days_known,
    case when m.arrival_time is not null then
      ((m.arrival_day_offset - m.departure_day_offset) * 1440
        + extract(epoch from m.arrival_time - m.departure_time) / 60)::integer end,
    case when m.arrival_time is not null then m.arrival_day_offset - m.departure_day_offset end,
    (select c.slug from public.route_stops rs join public.bus_stops b on b.id = rs.stop_id
      join public.cities c on c.id = b.city_id
      where rs.route_id = m.route_id order by rs.stop_sequence limit 1),
    (select c.slug from public.route_stops rs join public.bus_stops b on b.id = rs.stop_id
      join public.cities c on c.id = b.city_id
      where rs.route_id = m.route_id order by rs.stop_sequence desc limit 1),
    m.board_stop_en, m.board_stop_ml, m.alight_stop_en, m.alight_stop_ml,
    coalesce(b.registration_number, m.service_code, b.service_name),
    -- The stored fare covers the whole route, so it is left out for part of a route.
    case when not exists (select 1 from public.route_stops rs where rs.route_id = m.route_id
      and (rs.stop_sequence < m.from_sequence or rs.stop_sequence > m.to_sequence)) then m.fare_rupees end,
    m.verification_method
  from matches m
  join public.operators o on o.id = m.operator_id
  left join public.buses b on b.id = m.bus_id
  order by case when p_verified_only then m.last_verified_on end desc nulls last, m.departure_time, m.id
  limit least(greatest(p_limit, 1), 500)
$$;
revoke execute on function public.find_departures from public;
grant execute on function public.find_departures to anon, authenticated, service_role;
