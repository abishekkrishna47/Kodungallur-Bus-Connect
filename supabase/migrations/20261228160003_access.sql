-- Who can read and change what. Two locks: table grants, then Row Level Security.
-- Supabase gives new tables broad access by default, so everything is taken away first.

do $$
declare t text;
begin
  for t in select tablename from pg_catalog.pg_tables where schemaname = 'public'
    and tablename in ('admin_users','cities','bus_stops','operators','buses','routes','route_stops',
      'schedules','schedule_stop_times','service_days','public_holidays','data_sources','source_snapshots',
      'schedule_sources','verification_logs','schedule_changes','passenger_reports','announcements')
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from public, anon, authenticated', t);
    execute format('grant all on public.%I to service_role', t);
    -- Every signed-in administrator can read everything.
    execute format('grant select on public.%I to authenticated', t);
    execute format('create policy "admins read" on public.%I for select to authenticated
      using ((select app_private.is_admin()))', t);
  end loop;
end $$;

-- Public reading: active places and published schedules only.
grant select on public.cities, public.bus_stops, public.operators, public.buses, public.routes,
  public.route_stops, public.schedule_stop_times, public.service_days, public.public_holidays,
  public.announcements to anon;
-- approved_by, internal notes and evidence stay private.
grant select (id, route_id, operator_id, bus_id, service_code, category, air_conditioned, fare_rupees,
  valid_from, valid_until, is_published, status, verification_method, last_verified_on,
  operator_confirmed, created_at, updated_at) on public.schedules to anon;
grant select (id, name, source_type, url, licence, attribution, is_active) on public.data_sources to anon;
grant select (id, schedule_id, data_source_id, source_url, source_record_id, collected_on)
  on public.schedule_sources to anon;

create policy "public reads active" on public.cities for select to anon using (is_active);
create policy "public reads active" on public.bus_stops for select to anon using (is_active);
create policy "public reads active" on public.operators for select to anon using (is_active);
create policy "public reads active" on public.buses for select to anon using (is_active);
create policy "public reads active" on public.routes for select to anon using (is_active);
create policy "public reads active" on public.data_sources for select to anon using (is_active);
create policy "public reads holidays" on public.public_holidays for select to anon using (true);
create policy "public reads active routes" on public.route_stops for select to anon
  using (exists (select 1 from public.routes r where r.id = route_id));
create policy "public reads published" on public.schedules for select to anon using (is_published);
create policy "public reads published" on public.schedule_stop_times for select to anon
  using (exists (select 1 from public.schedules s where s.id = schedule_id));
create policy "public reads published" on public.service_days for select to anon
  using (exists (select 1 from public.schedules s where s.id = schedule_id));
create policy "public reads published" on public.schedule_sources for select to anon
  using (exists (select 1 from public.schedules s where s.id = schedule_id));
create policy "public reads current" on public.announcements for select to anon
  using (is_published and starts_at <= now() and (ends_at is null or ends_at > now()));

-- Owners and editors change the working data.
do $$
declare t text;
begin
  foreach t in array array['cities','bus_stops','operators','buses','routes','route_stops','schedules',
    'schedule_stop_times','service_days','public_holidays','data_sources','schedule_sources','announcements']
  loop
    execute format('create policy "editors insert" on public.%I for insert to authenticated
      with check ((select app_private.can_edit()))', t);
    execute format('create policy "editors update" on public.%I for update to authenticated
      using ((select app_private.can_edit())) with check ((select app_private.can_edit()))', t);
  end loop;
end $$;
grant insert, update on public.cities, public.bus_stops, public.operators, public.buses, public.routes,
  public.route_stops, public.schedule_stop_times, public.service_days, public.public_holidays,
  public.data_sources, public.schedule_sources, public.announcements to authenticated;
-- Verification columns are left out on purpose. Only verify_schedule() can write them.
grant insert (id, route_id, operator_id, bus_id, service_code, category, air_conditioned, fare_rupees,
    valid_from, valid_until, is_published),
  update (operator_id, bus_id, service_code, category, air_conditioned, fare_rupees,
    valid_from, valid_until, is_published)
  on public.schedules to authenticated;

-- Deleting is limited to details that history already keeps. Schedules are discontinued instead.
do $$
declare t text;
begin
  foreach t in array array['route_stops','schedule_stop_times','service_days','public_holidays','announcements']
  loop
    execute format('grant delete on public.%I to authenticated', t);
    execute format('create policy "editors delete" on public.%I for delete to authenticated
      using ((select app_private.can_edit()))', t);
  end loop;
end $$;

-- Evidence can be added, never changed.
grant insert (id, data_source_id, captured_at, content_hash, payload, file_path)
  on public.source_snapshots to authenticated;
create policy "editors add evidence" on public.source_snapshots for insert to authenticated
  with check ((select app_private.can_edit()));

-- Imports propose changes. Administrators then apply or reject them.
grant insert (id, schedule_id, entity, change_type, old_record, new_record, snapshot_id),
  update (state, review_notes) on public.schedule_changes to authenticated;
create policy "editors propose" on public.schedule_changes for insert to authenticated
  with check ((select app_private.can_edit()) and state = 'proposed');
create policy "editors decide" on public.schedule_changes for update to authenticated
  using ((select app_private.can_edit()) and state = 'proposed')
  with check ((select app_private.can_edit()) and state in ('applied', 'rejected'));

-- Passenger reports have no public insert yet. Stage 10 adds it with rate limits and file checks.
grant update (status, review_notes, reviewed_by, reviewed_at) on public.passenger_reports to authenticated;
create policy "editors review" on public.passenger_reports for update to authenticated
  using ((select app_private.can_edit()))
  with check ((select app_private.can_edit()) and (reviewed_by is null or reviewed_by = (select auth.uid())));

-- Only owners manage administrators.
grant insert, update, delete on public.admin_users to authenticated;
create policy "owners insert" on public.admin_users for insert to authenticated
  with check ((select app_private.is_owner()));
create policy "owners update" on public.admin_users for update to authenticated
  using ((select app_private.is_owner())) with check ((select app_private.is_owner()));
create policy "owners delete" on public.admin_users for delete to authenticated
  using ((select app_private.is_owner()));

-- Functions: nothing is callable unless listed here.
revoke all on schema app_private from public;
revoke execute on all functions in schema app_private from public, anon, authenticated;
grant usage on schema app_private to anon, authenticated, service_role;
grant execute on function app_private.admin_role(), app_private.is_admin(), app_private.can_edit(),
  app_private.is_owner() to authenticated;
revoke execute on function public.verify_schedule from public, anon;
grant execute on function public.verify_schedule to authenticated;
