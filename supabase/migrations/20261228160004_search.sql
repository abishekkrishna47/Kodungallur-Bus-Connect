-- Reading published departures. These run with the caller's own rights, so Row Level Security applies.

-- True or false when known. Null when the running days are not known.
create function app_private.runs_on(p_schedule_id uuid, p_date date) returns boolean
language sql stable set search_path = '' as $$
  select coalesce(
    (select runs from public.service_days
      where schedule_id = p_schedule_id and day_type = 'date' and service_date = p_date),
    (select d.runs from public.service_days d
      join public.public_holidays h on h.holiday_date = p_date
      where d.schedule_id = p_schedule_id and d.day_type = 'holiday'),
    (select coalesce(bool_or(runs) filter (where weekday = extract(isodow from p_date)), false)
      from public.service_days
      where schedule_id = p_schedule_id and day_type = 'weekday' having count(*) > 0)
  )
$$;
revoke execute on function app_private.runs_on from public;
grant execute on function app_private.runs_on to anon, authenticated, service_role;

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
  days_known boolean
)
language sql stable set search_path = '' as $$
  with matches as (
    select distinct on (s.id)
      s.id, s.route_id, s.operator_id, s.category, s.air_conditioned, s.status, s.last_verified_on,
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
      select c.slug, rs.stop_sequence, t.arrival_time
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
    m.days_known
  from matches m
  join public.operators o on o.id = m.operator_id
  order by case when p_verified_only then m.last_verified_on end desc nulls last, m.departure_time, m.id
  limit least(greatest(p_limit, 1), 500)
$$;
revoke execute on function public.find_departures from public;
grant execute on function public.find_departures to anon, authenticated, service_role;

-- Schedules past their review interval, for the administrator dashboard in Stage 9.
create view public.schedules_due_for_review with (security_invoker = true) as
select s.id as schedule_id, s.status, s.last_verified_on,
  coalesce(s.last_verified_on, (s.created_at at time zone 'Asia/Kolkata')::date) + r.days as due_on
from public.schedules s
join (values
  ('operator_verified'::public.verification_status, 30),
  ('physically_verified', 30),
  ('independently_corroborated', 14),
  ('unverified', 7)
) as r (status, days) on r.status = s.status
where coalesce(s.last_verified_on, (s.created_at at time zone 'Asia/Kolkata')::date) + r.days
  <= (now() at time zone 'Asia/Kolkata')::date;
revoke all on public.schedules_due_for_review from public, anon, authenticated;
grant select on public.schedules_due_for_review to authenticated, service_role;
