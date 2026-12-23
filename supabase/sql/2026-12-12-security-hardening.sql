-- Security hardening, December 2026.
-- Apply in the Supabase SQL editor (as the postgres role) after schema.sql.
-- Safe to re-run. Existing rows are not changed. Admins are unaffected.

-- 1) Self-registration -------------------------------------------------------
-- Students may only create their own registration when:
--   * it starts as status 'registered' and not attended,
--   * the event is published and has not ended, and
--   * for industry visits, their profile has a NIC and phone number.

create or replace function public.can_self_register(p_event_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.events e
    left join public.profiles p on p.id = (select auth.uid())
    where e.id = p_event_id
      and (select auth.uid()) is not null
      and e.status = 'published'
      and coalesce(e.end_at, e.start_at) > now()
      and (
        e.type <> 'industry_visit'
        or (
          nullif(btrim(p.nic_number), '') is not null
          and nullif(btrim(p.phone_number), '') is not null
        )
      )
  )
$$;

revoke all on function public.can_self_register(uuid) from public;
revoke all on function public.can_self_register(uuid) from anon;
grant execute on function public.can_self_register(uuid) to authenticated;

drop policy if exists registrations_insert_owner_or_admin on public.event_registrations;
create policy registrations_insert_owner_or_admin on public.event_registrations
for insert to authenticated
with check (
  (
    user_id = (select auth.uid())
    and status = 'registered'
    and attended = false
    and public.can_self_register(event_id)
  )
  or public.is_current_user_admin()
);

-- 2) Volunteers may only check people in -------------------------------------
-- Direct API updates by non-admins (volunteers) may only set attended = true.
-- Database functions such as cancel_event_registration run as their owner and
-- are not affected.

create or replace function public.protect_registration_changes()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if current_user <> 'authenticated' or public.is_current_user_admin() then
    return new;
  end if;

  if new.id is distinct from old.id
     or new.event_id is distinct from old.event_id
     or new.user_id is distinct from old.user_id
     or new.status is distinct from old.status
     or new.created_at is distinct from old.created_at
     or (old.attended and not new.attended)
  then
    raise exception 'Only check-in is allowed' using errcode = '42501';
  end if;

  return new;
end;
$$;

drop trigger if exists event_registrations_protect_changes on public.event_registrations;
create trigger event_registrations_protect_changes
before update on public.event_registrations
for each row execute function public.protect_registration_changes();

-- 3) Profile identity fields --------------------------------------------------
-- For students: email always mirrors the sign-in email, and student ID and NIC
-- cannot be changed once set (an admin can still correct them).

create or replace function public.protect_profile_identity()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  sign_in_email text;
begin
  if (select auth.uid()) is null or public.is_current_user_admin() then
    return new;
  end if;

  select lower(u.email) into sign_in_email from auth.users u where u.id = new.id;
  if sign_in_email is not null then
    new.email := sign_in_email;
  elsif tg_op = 'UPDATE' then
    new.email := old.email;
  end if;

  if tg_op = 'UPDATE' then
    if nullif(btrim(old.student_id), '') is not null then
      new.student_id := old.student_id;
    end if;
    if nullif(btrim(old.nic_number), '') is not null then
      new.nic_number := old.nic_number;
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists profiles_protect_identity on public.profiles;
create trigger profiles_protect_identity
before insert or update on public.profiles
for each row execute function public.protect_profile_identity();

-- 4) One account per student ID ----------------------------------------------
-- Skipped (with a notice) if the live data already has duplicates; clean those
-- up and re-run this file.

do $$
begin
  if exists (
    select 1 from public.profiles
    where nullif(btrim(student_id), '') is not null
    group by upper(btrim(student_id))
    having count(*) > 1
  ) then
    raise notice 'Duplicate student IDs exist: unique index NOT created. Run: select upper(btrim(student_id)), count(*) from public.profiles group by 1 having count(*) > 1;';
  else
    create unique index if not exists profiles_student_id_unique
      on public.profiles (upper(btrim(student_id)))
      where nullif(btrim(student_id), '') is not null;
  end if;
end $$;

-- 5) Volunteer check-ins are audit-logged -------------------------------------

drop policy if exists audit_logs_admin_insert on public.audit_logs;
create policy audit_logs_admin_insert on public.audit_logs for insert to authenticated
with check (
  public.is_current_user_volunteer_or_admin()
  and admin_id = (select auth.uid())
);

-- 6) Flyer uploads: images only, up to 5 MB ----------------------------------

update storage.buckets
set file_size_limit = 5242880,
    allowed_mime_types = array['image/png', 'image/jpeg', 'image/webp', 'image/gif']
where id = 'event-flyers';

notify pgrst, 'reload schema';
