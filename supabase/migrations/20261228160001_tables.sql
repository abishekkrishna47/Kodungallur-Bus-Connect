-- Kodungallur Bus Connect: tables.
-- A route is a list of stops in one direction. A schedule is one bus trip along a route.
-- Clock times are Kerala local times. A day offset marks stops reached after midnight.
-- Event timestamps are timestamptz. Live or GPS-estimated times must never be stored here.

create type public.verification_status as enum (
  'operator_verified', 'physically_verified', 'independently_corroborated',
  'unverified', 'conflicting', 'discontinued'
);
create type public.bus_category as enum (
  'ordinary', 'limited_stop', 'fast_passenger', 'super_fast', 'express'
);
create type public.operator_type as enum ('ksrtc', 'private');
create type public.admin_role as enum ('owner', 'editor', 'verifier');

create table public.admin_users (
  user_id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null check (length(display_name) between 1 and 100),
  role public.admin_role not null default 'editor',
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.cities (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name_en text not null,
  name_ml text not null,
  district_en text not null,
  district_ml text not null,
  aliases text[] not null default '{}',
  latitude double precision check (latitude between -90 and 90),
  longitude double precision check (longitude between -180 and 180),
  featured text check (featured in ('nearby', 'further')),
  sort_order integer not null default 1000,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check ((latitude is null) = (longitude is null))
);

create table public.bus_stops (
  id uuid primary key default gen_random_uuid(),
  city_id uuid not null references public.cities (id),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name_en text not null,
  name_ml text,
  stop_type text not null default 'roadside'
    check (stop_type in ('ksrtc_stand', 'private_stand', 'shared_stand', 'roadside')),
  latitude double precision check (latitude between -90 and 90),
  longitude double precision check (longitude between -180 and 180),
  is_interchange boolean not null default false,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check ((latitude is null) = (longitude is null))
);
create index bus_stops_city_idx on public.bus_stops (city_id);

create table public.operators (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  operator_type public.operator_type not null,
  website text check (website ~ '^https?://'),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.buses (
  id uuid primary key default gen_random_uuid(),
  operator_id uuid not null references public.operators (id),
  registration_number text unique,
  service_name text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (registration_number is not null or service_name is not null)
);
create index buses_operator_idx on public.buses (operator_id);

create table public.routes (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name_en text not null,
  name_ml text,
  return_route_id uuid references public.routes (id) on delete set null,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (return_route_id <> id)
);
create index routes_return_idx on public.routes (return_route_id);

create table public.route_stops (
  id uuid primary key default gen_random_uuid(),
  route_id uuid not null references public.routes (id) on delete cascade,
  stop_id uuid not null references public.bus_stops (id),
  stop_sequence integer not null check (stop_sequence > 0),
  distance_km numeric(6, 1) check (distance_km >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (route_id, stop_sequence) deferrable initially immediate,
  unique (id, route_id)
);
create index route_stops_stop_idx on public.route_stops (stop_id);

create table public.schedules (
  id uuid primary key default gen_random_uuid(),
  route_id uuid not null references public.routes (id),
  operator_id uuid not null references public.operators (id),
  bus_id uuid references public.buses (id),
  service_code text,
  category public.bus_category,          -- null: not known
  air_conditioned boolean,               -- null: not known
  fare_rupees numeric(8, 2) check (fare_rupees >= 0),
  valid_from date,
  valid_until date,
  is_published boolean not null default false,
  -- The columns below change only through verify_schedule().
  status public.verification_status not null default 'unverified',
  verification_method text,
  last_verified_on date,
  operator_confirmed boolean not null default false,
  approved_by uuid references public.admin_users (user_id) on delete set null,
  approved_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, route_id),
  check (valid_until >= valid_from),
  check (
    status not in ('operator_verified', 'physically_verified', 'independently_corroborated')
    or (last_verified_on is not null and verification_method is not null and approved_at is not null)
  )
);
create index schedules_route_idx on public.schedules (route_id);
create index schedules_operator_idx on public.schedules (operator_id);
create index schedules_bus_idx on public.schedules (bus_id);
create index schedules_approved_by_idx on public.schedules (approved_by);
create index schedules_published_idx on public.schedules (status, last_verified_on) where is_published;

-- Addition to the 16 tables in the brief: the time at each stop. Without it, a bus that only
-- passes through Kodungallur, or a connection, could not be timed.
create table public.schedule_stop_times (
  id uuid primary key default gen_random_uuid(),
  schedule_id uuid not null,
  route_id uuid not null,
  route_stop_id uuid not null,
  arrival_time time,
  arrival_day_offset smallint not null default 0 check (arrival_day_offset between 0 and 3),
  departure_time time,
  departure_day_offset smallint not null default 0 check (departure_day_offset between 0 and 3),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (schedule_id, route_stop_id),
  check (arrival_time is not null or departure_time is not null),
  check (departure_day_offset * interval '1 day' + departure_time::interval
      >= arrival_day_offset * interval '1 day' + arrival_time::interval),
  -- Both keys carry route_id, so a time can only sit on a stop of that schedule's own route.
  foreign key (schedule_id, route_id) references public.schedules (id, route_id) on delete cascade,
  foreign key (route_stop_id, route_id) references public.route_stops (id, route_id)
);
create index schedule_stop_times_stop_idx on public.schedule_stop_times (route_stop_id, departure_time);

-- No rows for a schedule means its running days are not known. It does not mean "daily".
create table public.service_days (
  id uuid primary key default gen_random_uuid(),
  schedule_id uuid not null references public.schedules (id) on delete cascade,
  day_type text not null check (day_type in ('weekday', 'holiday', 'date')),
  weekday smallint check (weekday between 1 and 7),  -- 1 Monday to 7 Sunday
  service_date date,
  runs boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check ((day_type = 'weekday') = (weekday is not null)),
  check ((day_type = 'date') = (service_date is not null))
);
create unique index service_days_weekday_key on public.service_days (schedule_id, weekday) where day_type = 'weekday';
create unique index service_days_holiday_key on public.service_days (schedule_id) where day_type = 'holiday';
create unique index service_days_date_key on public.service_days (schedule_id, service_date) where day_type = 'date';

-- Addition to the brief: which dates count as holidays.
create table public.public_holidays (
  holiday_date date primary key,
  name_en text not null,
  name_ml text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.data_sources (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  source_type text not null check (source_type in
    ('official', 'gtfs', 'website', 'operator', 'timetable_board', 'passenger', 'open_data')),
  url text check (url ~ '^https?://'),
  licence text,
  attribution text,
  permission text not null default 'unknown'
    check (permission in ('allowed', 'reference_only', 'ask_first', 'unknown')),
  coverage text,
  notes text,
  last_checked_on date,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.source_snapshots (
  id uuid primary key default gen_random_uuid(),
  data_source_id uuid not null references public.data_sources (id),
  captured_at timestamptz not null default now(),
  captured_by uuid references public.admin_users (user_id) on delete set null default auth.uid(),
  content_hash text not null,
  payload jsonb,
  file_path text,
  created_at timestamptz not null default now(),
  unique (data_source_id, content_hash),
  check (payload is not null or file_path is not null)
);
create index source_snapshots_captured_by_idx on public.source_snapshots (captured_by);

create table public.schedule_sources (
  id uuid primary key default gen_random_uuid(),
  schedule_id uuid not null references public.schedules (id) on delete cascade,
  data_source_id uuid not null references public.data_sources (id),
  source_url text check (source_url ~ '^https?://'),
  source_record_id text,
  snapshot_id uuid references public.source_snapshots (id),
  collected_on date not null,
  -- True only when an administrator judged that this source did not copy another one.
  is_independent boolean not null default false,
  claimed_times jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique nulls not distinct (schedule_id, data_source_id, source_record_id)
);
create index schedule_sources_source_idx on public.schedule_sources (data_source_id);
create index schedule_sources_snapshot_idx on public.schedule_sources (snapshot_id);

create table public.verification_logs (
  id uuid primary key default gen_random_uuid(),
  schedule_id uuid not null references public.schedules (id),
  previous_status public.verification_status not null,
  new_status public.verification_status not null,
  method text not null,
  verified_on date,
  notes text,
  snapshot_id uuid references public.source_snapshots (id),
  admin_id uuid references public.admin_users (user_id) on delete set null,
  created_at timestamptz not null default now()
);
create index verification_logs_schedule_idx on public.verification_logs (schedule_id, created_at desc);
create index verification_logs_admin_idx on public.verification_logs (admin_id);
create index verification_logs_snapshot_idx on public.verification_logs (snapshot_id);

-- History of every edit, plus changes that an import proposes and nobody has approved yet.
create table public.schedule_changes (
  id uuid primary key default gen_random_uuid(),
  schedule_id uuid,                       -- no foreign key, so history outlives the record
  entity text not null check (entity in ('schedules', 'schedule_stop_times', 'service_days', 'schedule_sources')),
  change_type text not null check (change_type in ('insert', 'update', 'delete')),
  state text not null default 'proposed' check (state in ('recorded', 'proposed', 'applied', 'rejected')),
  old_record jsonb,
  new_record jsonb,
  snapshot_id uuid references public.source_snapshots (id),
  changed_by uuid references public.admin_users (user_id) on delete set null default auth.uid(),
  review_notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index schedule_changes_schedule_idx on public.schedule_changes (schedule_id, created_at desc);
create index schedule_changes_proposed_idx on public.schedule_changes (created_at) where state = 'proposed';
create index schedule_changes_changed_by_idx on public.schedule_changes (changed_by);
create index schedule_changes_snapshot_idx on public.schedule_changes (snapshot_id);

create table public.passenger_reports (
  id uuid primary key default gen_random_uuid(),
  report_type text not null check (report_type in
    ('missing_service', 'wrong_timing', 'discontinued_bus', 'new_route', 'missing_stop', 'timetable_photo')),
  schedule_id uuid references public.schedules (id) on delete set null,
  from_text text check (length(from_text) <= 100),
  to_text text check (length(to_text) <= 100),
  details text not null check (length(details) between 5 and 2000),
  photo_path text,
  contact text check (length(contact) <= 200),
  status text not null default 'pending' check (status in ('pending', 'accepted', 'rejected')),
  reviewed_by uuid references public.admin_users (user_id) on delete set null,
  reviewed_at timestamptz,
  review_notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index passenger_reports_status_idx on public.passenger_reports (status, created_at);
create index passenger_reports_schedule_idx on public.passenger_reports (schedule_id);
create index passenger_reports_reviewed_by_idx on public.passenger_reports (reviewed_by);

create table public.announcements (
  id uuid primary key default gen_random_uuid(),
  title_en text not null,
  title_ml text,
  body_en text not null,
  body_ml text,
  starts_at timestamptz not null default now(),
  ends_at timestamptz,
  is_published boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (ends_at > starts_at)
);
create index announcements_live_idx on public.announcements (starts_at desc) where is_published;
