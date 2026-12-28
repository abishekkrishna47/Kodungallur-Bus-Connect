-- Rules the database enforces itself, whatever app or script connects to it.

create schema if not exists app_private;

-- Who is asking? ----------------------------------------------------------------------------

create function app_private.admin_role() returns public.admin_role
language sql stable security definer set search_path = '' as $$
  select role from public.admin_users where user_id = auth.uid() and is_active
$$;
create function app_private.is_admin() returns boolean
language sql stable set search_path = '' as $$ select app_private.admin_role() is not null $$;
create function app_private.can_edit() returns boolean
language sql stable set search_path = '' as $$
  select coalesce(app_private.admin_role() in ('owner', 'editor'), false)
$$;
create function app_private.can_verify() returns boolean
language sql stable set search_path = '' as $$
  select coalesce(app_private.admin_role() in ('owner', 'verifier'), false)
$$;
create function app_private.is_owner() returns boolean
language sql stable set search_path = '' as $$
  select coalesce(app_private.admin_role() = 'owner', false)
$$;

create function app_private.kerala_today() returns date
language sql stable set search_path = '' as $$ select (now() at time zone 'Asia/Kolkata')::date $$;

-- updated_at --------------------------------------------------------------------------------

create function app_private.touch_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;

do $$
declare t text;
begin
  for t in
    select table_name from information_schema.columns
    where table_schema = 'public' and column_name = 'updated_at'
  loop
    execute format('create trigger touch_updated_at before update on public.%I
      for each row execute function app_private.touch_updated_at()', t);
  end loop;
end $$;

-- History -----------------------------------------------------------------------------------

create function app_private.record_change() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  old_row jsonb := case when tg_op <> 'INSERT' then to_jsonb(old) end;
  new_row jsonb := case when tg_op <> 'DELETE' then to_jsonb(new) end;
begin
  if old_row - 'updated_at' is not distinct from new_row - 'updated_at' then
    return null;
  end if;
  insert into public.schedule_changes
    (schedule_id, entity, change_type, state, old_record, new_record, changed_by)
  values (
    (coalesce(new_row, old_row) ->> case when tg_table_name = 'schedules' then 'id' else 'schedule_id' end)::uuid,
    tg_table_name, lower(tg_op), 'recorded', old_row, new_row,
    (select user_id from public.admin_users where user_id = auth.uid())
  );
  return null;
end $$;

create trigger record_change after insert or update or delete on public.schedules
  for each row execute function app_private.record_change();
create trigger record_change after insert or update or delete on public.schedule_stop_times
  for each row execute function app_private.record_change();
create trigger record_change after insert or update or delete on public.service_days
  for each row execute function app_private.record_change();
create trigger record_change after insert or update or delete on public.schedule_sources
  for each row execute function app_private.record_change();

-- A changed timing is no longer the timing that was verified --------------------------------

create function app_private.withdraw_verification(p_schedule_id uuid, p_reason text) returns void
language plpgsql security definer set search_path = '' as $$
declare previous public.verification_status;
begin
  select status into previous from public.schedules where id = p_schedule_id for update;
  if previous in ('operator_verified', 'physically_verified', 'independently_corroborated') then
    update public.schedules
    set status = 'unverified', verification_method = null, last_verified_on = null,
        operator_confirmed = false, approved_by = null, approved_at = null
    where id = p_schedule_id;
    insert into public.verification_logs (schedule_id, previous_status, new_status, method, notes, admin_id)
    values (p_schedule_id, previous, 'unverified', 'timing_changed', p_reason,
      (select user_id from public.admin_users where user_id = auth.uid()));
  end if;
end $$;

create function app_private.on_timing_change() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'UPDATE' and to_jsonb(old) - 'updated_at' = to_jsonb(new) - 'updated_at' then
    return null;
  end if;
  if tg_op <> 'INSERT' then
    perform app_private.withdraw_verification(old.schedule_id, tg_table_name || ' changed');
  end if;
  if tg_op <> 'DELETE' then
    perform app_private.withdraw_verification(new.schedule_id, tg_table_name || ' changed');
  end if;
  return null;
end $$;
create trigger withdraw_verification after insert or update or delete on public.schedule_stop_times
  for each row execute function app_private.on_timing_change();
create trigger withdraw_verification after insert or update or delete on public.service_days
  for each row execute function app_private.on_timing_change();

create function app_private.on_route_stop_change() returns trigger
language plpgsql security definer set search_path = '' as $$
declare s record;
begin
  for s in
    select id from public.schedules
    where route_id in (case when tg_op <> 'INSERT' then old.route_id end,
                       case when tg_op <> 'DELETE' then new.route_id end)
  loop
    perform app_private.withdraw_verification(s.id, 'route stops changed');
  end loop;
  return null;
end $$;
create trigger withdraw_verification_insert after insert or delete on public.route_stops
  for each row execute function app_private.on_route_stop_change();
create trigger withdraw_verification_update after update of route_id, stop_id, stop_sequence on public.route_stops
  for each row execute function app_private.on_route_stop_change();

create function app_private.on_operator_change() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform app_private.withdraw_verification(new.id, 'operator changed');
  return null;
end $$;
create trigger withdraw_verification after update of operator_id on public.schedules
  for each row when (old.operator_id is distinct from new.operator_id)
  execute function app_private.on_operator_change();

-- Nothing is published without a source and a departure time --------------------------------

create function app_private.assert_publishable(p_schedule_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.schedules where id = p_schedule_id and is_published) then
    return;
  end if;
  if not exists (select 1 from public.schedule_sources where schedule_id = p_schedule_id) then
    raise exception 'A published schedule needs at least one source.' using errcode = 'check_violation';
  end if;
  if not exists (select 1 from public.schedule_stop_times
                 where schedule_id = p_schedule_id and departure_time is not null) then
    raise exception 'A published schedule needs at least one departure time.' using errcode = 'check_violation';
  end if;
end $$;

create function app_private.check_schedule() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform app_private.assert_publishable(new.id);
  return null;
end $$;
create function app_private.check_schedule_child() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform app_private.assert_publishable(old.schedule_id);
  return null;
end $$;
-- Checked at the end of the transaction, so related rows can be saved in any order.
create constraint trigger check_publishable after insert or update on public.schedules
  deferrable initially deferred for each row execute function app_private.check_schedule();
create constraint trigger check_publishable after update or delete on public.schedule_stop_times
  deferrable initially deferred for each row execute function app_private.check_schedule_child();
create constraint trigger check_publishable after update or delete on public.schedule_sources
  deferrable initially deferred for each row execute function app_private.check_schedule_child();

-- Evidence and logs are never edited or deleted ---------------------------------------------

create function app_private.refuse_change() returns trigger
language plpgsql set search_path = '' as $$
begin
  raise exception 'Records in % cannot be changed or deleted.', tg_table_name using errcode = 'check_violation';
end $$;
create trigger keep_forever before delete on public.source_snapshots
  for each row execute function app_private.refuse_change();
create trigger keep_content before update of data_source_id, captured_at, content_hash, payload, file_path on public.source_snapshots
  for each row execute function app_private.refuse_change();
create trigger keep_forever before delete on public.verification_logs
  for each row execute function app_private.refuse_change();
create trigger keep_content before update of schedule_id, previous_status, new_status, method, verified_on, notes on public.verification_logs
  for each row execute function app_private.refuse_change();
create trigger keep_forever before delete on public.schedule_changes
  for each row execute function app_private.refuse_change();
create trigger keep_content before update of schedule_id, entity, change_type, old_record, new_record on public.schedule_changes
  for each row execute function app_private.refuse_change();

-- There is always an owner ------------------------------------------------------------------

create function app_private.keep_an_owner() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if old.role = 'owner' and old.is_active
     and not exists (select 1 from public.admin_users where role = 'owner' and is_active) then
    raise exception 'At least one active owner is required.' using errcode = 'check_violation';
  end if;
  return null;
end $$;
create trigger keep_an_owner after update or delete on public.admin_users
  for each row execute function app_private.keep_an_owner();

-- The only way to change a verification status ----------------------------------------------

create function public.verify_schedule(
  p_schedule_id uuid,
  p_status public.verification_status,
  p_method text,
  p_verified_on date default null,
  p_notes text default null,
  p_snapshot_id uuid default null
) returns void
language plpgsql security definer set search_path = '' as $$
declare
  previous public.verification_status;
  is_verified boolean := p_status in ('operator_verified', 'physically_verified', 'independently_corroborated');
  checked_on date := coalesce(p_verified_on, app_private.kerala_today());
begin
  if not app_private.can_verify() then
    raise exception 'Only an owner or verifier can change a verification status.' using errcode = 'insufficient_privilege';
  end if;
  select status into previous from public.schedules where id = p_schedule_id for update;
  if not found then
    raise exception 'Schedule not found.' using errcode = 'no_data_found';
  end if;
  if (p_method = any (case p_status
        when 'operator_verified' then array['operator_confirmation']
        when 'physically_verified' then array['site_visit', 'timetable_board']
        when 'independently_corroborated' then array['independent_sources']
        else array['administrator_review'] end)) is not true then
    raise exception 'Method "%" does not support status "%".', p_method, p_status using errcode = 'check_violation';
  end if;
  if checked_on > app_private.kerala_today() then
    raise exception 'The verification date is in the future.' using errcode = 'check_violation';
  end if;
  if is_verified and not exists (select 1 from public.schedule_stop_times
      where schedule_id = p_schedule_id and departure_time is not null) then
    raise exception 'There is no departure time to verify.' using errcode = 'check_violation';
  end if;
  if is_verified and not exists (select 1 from public.schedule_sources where schedule_id = p_schedule_id) then
    raise exception 'Add the source before verifying.' using errcode = 'check_violation';
  end if;
  if p_status = 'independently_corroborated' and (
      select count(distinct data_source_id) from public.schedule_sources
      where schedule_id = p_schedule_id and is_independent) < 2 then
    raise exception 'Corroboration needs two sources marked as independent.' using errcode = 'check_violation';
  end if;

  update public.schedules set
    status = p_status,
    operator_confirmed = (p_status = 'operator_verified'),
    verification_method = case when p_status = 'unverified' then null else p_method end,
    last_verified_on = case when is_verified then checked_on
                            when p_status = 'unverified' then null
                            else last_verified_on end,
    approved_by = case when p_status = 'unverified' then null else auth.uid() end,
    approved_at = case when p_status = 'unverified' then null else now() end
  where id = p_schedule_id;

  insert into public.verification_logs
    (schedule_id, previous_status, new_status, method, verified_on, notes, snapshot_id, admin_id)
  values (p_schedule_id, previous, p_status, p_method,
    case when is_verified then checked_on end, p_notes, p_snapshot_id, auth.uid());
end $$;
