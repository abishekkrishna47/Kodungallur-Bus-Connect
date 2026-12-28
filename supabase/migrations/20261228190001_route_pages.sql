-- Stage 5: town locations, the route list and full route details.

alter table public.cities add column location_source text;
comment on column public.cities.location_source is 'Where the map position came from.';

-- For towns that were added before this update. Positions already entered are left alone.
update public.cities c set latitude = v.latitude, longitude = v.longitude, location_source = v.source
from (values
  ('kodungallur', 10.23263, 76.19513, 'GeoNames'),
  ('thrissur', 10.51667, 76.21667, 'GeoNames'),
  ('ernakulam', 9.98161, 76.29989, 'Wikipedia'),
  ('kochi', 9.93988, 76.26022, 'GeoNames'),
  ('aluva', 10.10764, 76.35158, 'GeoNames'),
  ('north-paravur', 10.15, 76.23, 'Wikipedia'),
  ('mala', 10.24018, 76.26119, 'Wikipedia'),
  ('irinjalakuda', 10.34238, 76.21124, 'GeoNames'),
  ('chalakudy', 10.30067, 76.33763, 'GeoNames'),
  ('guruvayur', 10.5943, 76.0411, 'GeoNames'),
  ('angamaly', 10.19055, 76.38789, 'GeoNames'),
  ('vellangallur', 10.3013, 76.216, 'Wikipedia'),
  ('palakkad', 10.775, 76.651, 'Wikipedia'),
  ('kozhikode', 11.24802, 75.7804, 'GeoNames'),
  ('kottayam', 9.58692, 76.52132, 'GeoNames'),
  ('alappuzha', 9.49004, 76.3264, 'GeoNames'),
  ('kollam', 8.88113, 76.58469, 'GeoNames'),
  ('thiruvananthapuram', 8.4855, 76.94924, 'GeoNames'),
  ('kannur', 11.86752, 75.35763, 'GeoNames'),
  ('kasaragod', 12.49838, 74.98959, 'GeoNames'),
  ('munnar', 10.08818, 77.06239, 'GeoNames')
) v (slug, latitude, longitude, source)
where c.slug = v.slug and c.latitude is null;

-- Every search result now names its route, so it can link to the route page.
alter type app_private.departure add attribute route_slug text;
-- Everything the site shows about one bus between two of its stops.
create or replace function app_private.describe_departure(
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
    s.verification_method, r.slug
  from public.schedules s
  join public.routes r on r.id = s.route_id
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

-- Routes with at least one published, running schedule.
create function public.list_routes()
returns table (slug text, stop_slugs text[], trips integer, operator_types text[])
language sql stable security definer set search_path = '' as $$
  with live as materialized (
    select s.route_id, count(*)::integer as trips, array_agg(distinct o.operator_type::text) as operator_types
    from public.schedules s
    join public.operators o on o.id = s.operator_id and o.is_active
    where s.is_published and s.status <> 'discontinued'
    group by s.route_id
  )
  select r.slug, towns.slugs, live.trips, live.operator_types
  from live
  join public.routes r on r.id = live.route_id and r.is_active
  cross join lateral (
    select array_agg(t.slug order by t.first_sequence) as slugs from (
      select a.slug, min(a.stop_sequence) as first_sequence
      from app_private.active_route_stops a where a.route_id = r.id group by a.slug
    ) t
  ) towns
  where cardinality(towns.slugs) > 1
  order by towns.slugs[1], towns.slugs[cardinality(towns.slugs)], r.slug
  limit 1000
$$;

-- One route with its stops in order and every published trip. Null when there is nothing to show.
create function public.get_route(p_slug text) returns jsonb
language sql stable security definer set search_path = '' as $$
  with route as (
    select r.id, r.slug, (
      select b.slug from public.routes b where b.id = r.return_route_id and b.is_active
        and exists (select 1 from public.schedules s join public.operators o on o.id = s.operator_id and o.is_active
          where s.route_id = b.id and s.is_published and s.status <> 'discontinued')) as return_slug
    from public.routes r where r.slug = p_slug and r.is_active
  ), stops as (
    select jsonb_agg(jsonb_build_object(
      'sequence', rs.stop_sequence, 'place', c.slug, 'name_en', b.name_en, 'name_ml', b.name_ml,
      'stop_type', b.stop_type,
      'latitude', coalesce(b.latitude, c.latitude), 'longitude', coalesce(b.longitude, c.longitude),
      -- False when only the town's position is known, not the stop's own.
      'is_exact', b.latitude is not null
    ) order by rs.stop_sequence) as list
    from route
    join public.route_stops rs on rs.route_id = route.id
    join public.bus_stops b on b.id = rs.stop_id and b.is_active
    join public.cities c on c.id = b.city_id and c.is_active
  ), trips as (
    select jsonb_agg(to_jsonb(t) - 'starts' order by t.starts, t.id) as list from (
      select s.id, o.name as operator_name, o.operator_type, s.category, s.air_conditioned, s.status,
        s.last_verified_on, coalesce(b.registration_number, s.service_code, b.service_name) as bus_number,
        coalesce((select string_agg(distinct d.name, ', ') from public.schedule_sources ss
          join public.data_sources d on d.id = ss.data_source_id and d.is_active
          where ss.schedule_id = s.id), '') as source_name,
        (select jsonb_build_object(
            'weekdays', coalesce(jsonb_agg(sd.weekday order by sd.weekday) filter (where sd.day_type = 'weekday' and sd.runs), '[]'),
            'holidays', bool_or(sd.runs) filter (where sd.day_type = 'holiday'),
            'has_exceptions', bool_or(sd.day_type = 'date'))
          from public.service_days sd where sd.schedule_id = s.id
          having bool_or(sd.day_type = 'weekday')) as days,
        times.list as times, times.starts
      from route
      join public.schedules s on s.route_id = route.id and s.is_published and s.status <> 'discontinued'
      join public.operators o on o.id = s.operator_id and o.is_active
      left join public.buses b on b.id = s.bus_id and b.is_active
      cross join lateral (
        select jsonb_agg(jsonb_build_object('sequence', a.stop_sequence,
            'arrival', st.arrival_time, 'departure', st.departure_time)) as list,
          min(st.departure_day_offset * interval '1 day' + coalesce(st.departure_time, st.arrival_time)::interval) as starts
        from public.schedule_stop_times st
        join app_private.active_route_stops a on a.id = st.route_stop_id
        where st.schedule_id = s.id
      ) times
      where times.list is not null
      order by times.starts, s.id
      limit 100
    ) t
  )
  select jsonb_build_object('slug', route.slug, 'return_slug', route.return_slug, 'stops', stops.list, 'trips', trips.list)
  from route, stops, trips
  where trips.list is not null and jsonb_array_length(stops.list) > 1
$$;

revoke execute on function public.list_routes(), public.get_route(text) from public;
grant execute on function public.list_routes(), public.get_route(text) to anon, authenticated, service_role;
