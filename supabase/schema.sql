-- SESC Events Portal: baseline schema for a new Supabase project.
-- Run in the Supabase SQL Editor as a database owner...

create extension if not exists pgcrypto;

do $$ begin
  create type public.event_type as enum ('onsite', 'virtual', 'industry_visit');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.event_status as enum ('draft', 'published', 'archived');
exception when duplicate_object then null; end $$;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  full_name text,
  student_id text,
  is_admin boolean not null default false,
  is_volunteer boolean not null default false,
  nic_number text,
  phone_number text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.events (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  title text not null,
  description text not null,
  type public.event_type not null default 'onsite',
  category text,
  location text,
  meeting_url text,
  start_at timestamptz not null,
  end_at timestamptz,
  capacity integer check (capacity is null or capacity >= 0),
  status public.event_status not null default 'draft',
  flyer_image_url text,
  color_code text,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint events_end_after_start check (end_at is null or end_at >= start_at),
  constraint events_category_check check (category is null or category in ('workshop', 'hackathon', 'career', 'industry_visit', 'online'))
);

create table if not exists public.event_registrations (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  status text not null default 'registered'
    check (status in ('registered', 'confirmed', 'pending', 'cancelled', 'rejected')),
  attended boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint event_registrations_event_user_unique unique (event_id, user_id)
);

-- Public aggregate only: never return individual registration data.
create or replace function public.get_published_event_registration_counts()
returns table (event_id uuid, registered_count bigint)
language sql
security definer
set search_path = ''
as $$
  select e.id, count(r.id)::bigint
  from public.events e
  left join public.event_registrations r
    on r.event_id = e.id
    and r.status in ('registered', 'confirmed')
  where e.status = 'published'
  group by e.id;
$$;
revoke all on function public.get_published_event_registration_counts() from public;
grant execute on function public.get_published_event_registration_counts() to anon, authenticated;

create or replace function public.enforce_event_capacity()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  event_capacity integer;
  active_registration_count integer;
begin
  select e.capacity into event_capacity
  from public.events e
  where e.id = new.event_id
  for update;

  if new.status not in ('registered', 'confirmed') then
    return new;
  end if;

  if event_capacity is not null then
    select count(*) into active_registration_count
    from public.event_registrations r
    where r.event_id = new.event_id
      and r.status in ('registered', 'confirmed')
      and r.id is distinct from new.id;

    if active_registration_count >= event_capacity then
      raise exception 'EVENT_FULL' using errcode = 'P0001';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists event_registrations_capacity on public.event_registrations;
create trigger event_registrations_capacity
before insert or update of status on public.event_registrations
for each row execute function public.enforce_event_capacity();

create or replace function public.cancel_event_registration(p_registration_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  target_event_id uuid;
begin
  if (select auth.uid()) is null then return false; end if;

  select r.event_id into target_event_id
  from public.event_registrations r
  where r.id = p_registration_id
    and r.user_id = (select auth.uid())
    and r.status in ('registered', 'confirmed');

  if target_event_id is null then return false; end if;

  perform 1 from public.events e where e.id = target_event_id for update;

  update public.event_registrations r
  set status = 'cancelled'
  where r.id = p_registration_id
    and r.user_id = (select auth.uid())
    and r.status in ('registered', 'confirmed');
  return found;
end;
$$;
revoke all on function public.cancel_event_registration(uuid) from public;
revoke all on function public.cancel_event_registration(uuid) from anon;
grant execute on function public.cancel_event_registration(uuid) to authenticated;

create table if not exists public.audit_logs (
  id bigint generated by default as identity primary key,
  admin_id uuid references auth.users(id) on delete set null,
  action_description text not null,
  created_at timestamptz not null default now()
);

create index if not exists events_status_start_at_idx on public.events(status, start_at);
create index if not exists registrations_user_status_created_idx on public.event_registrations(user_id, status, created_at desc);
create index if not exists registrations_event_status_idx on public.event_registrations(event_id, status);
create index if not exists audit_logs_created_at_idx on public.audit_logs(created_at desc);
-- One account per student ID.
create unique index if not exists profiles_student_id_unique on public.profiles (upper(btrim(student_id)))
where nullif(btrim(student_id), '') is not null;

-- SECURITY DEFINER helpers avoid recursive profile RLS checks.
create or replace function public.is_current_user_admin()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.is_admin)
$$;

create or replace function public.is_current_user_volunteer_or_admin()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles p where p.id = (select auth.uid()) and (p.is_admin or p.is_volunteer))
$$;

revoke all on function public.is_current_user_admin() from public;
grant execute on function public.is_current_user_admin() to authenticated;
revoke all on function public.is_current_user_volunteer_or_admin() from public;
grant execute on function public.is_current_user_volunteer_or_admin() to authenticated;

-- Users may create their own profile from Auth callbacks, but cannot grant themselves roles.
create or replace function public.protect_profile_roles()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is not null and not public.is_current_user_admin() then
    if tg_op = 'INSERT' then
      new.is_admin := false;
      new.is_volunteer := false;
    else
      new.is_admin := old.is_admin;
      new.is_volunteer := old.is_volunteer;
    end if;
  end if;
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists profiles_protect_roles on public.profiles;
create trigger profiles_protect_roles before insert or update on public.profiles
for each row execute function public.protect_profile_roles();

-- For students, email mirrors the sign-in email, and student ID and NIC cannot
-- be changed once set (admins can still correct them).
create or replace function public.protect_profile_identity()
returns trigger language plpgsql security definer set search_path = '' as $$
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
    if nullif(btrim(old.student_id), '') is not null then new.student_id := old.student_id; end if;
    if nullif(btrim(old.nic_number), '') is not null then new.nic_number := old.nic_number; end if;
  end if;
  return new;
end;
$$;
drop trigger if exists profiles_protect_identity on public.profiles;
create trigger profiles_protect_identity before insert or update on public.profiles
for each row execute function public.protect_profile_identity();

-- Non-admin updates through the API (volunteers) may only check people in.
-- Database functions such as cancel_event_registration run as their owner.
create or replace function public.protect_registration_changes()
returns trigger language plpgsql set search_path = '' as $$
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

create or replace function public.set_updated_at()
returns trigger language plpgsql set search_path = '' as $$
begin new.updated_at := now(); return new; end;
$$;
drop trigger if exists events_set_updated_at on public.events;
create trigger events_set_updated_at before update on public.events for each row execute function public.set_updated_at();
drop trigger if exists registrations_set_updated_at on public.event_registrations;
create trigger registrations_set_updated_at before update on public.event_registrations for each row execute function public.set_updated_at();
drop trigger if exists event_registrations_protect_changes on public.event_registrations;
create trigger event_registrations_protect_changes before update on public.event_registrations
for each row execute function public.protect_registration_changes();

alter table public.profiles enable row level security;
alter table public.events enable row level security;
alter table public.event_registrations enable row level security;
alter table public.audit_logs enable row level security;

drop policy if exists profiles_select_self_or_admin on public.profiles;
create policy profiles_select_self_or_admin on public.profiles for select to authenticated
using (id = (select auth.uid()) or public.is_current_user_admin());
drop policy if exists profiles_insert_self on public.profiles;
create policy profiles_insert_self on public.profiles for insert to authenticated
with check (id = (select auth.uid()));
drop policy if exists profiles_update_self_or_admin on public.profiles;
create policy profiles_update_self_or_admin on public.profiles for update to authenticated
using (id = (select auth.uid()) or public.is_current_user_admin())
with check (id = (select auth.uid()) or public.is_current_user_admin());

-- Published events are public. Admins can manage every event.
drop policy if exists events_public_read_published on public.events;
create policy events_public_read_published on public.events for select to anon, authenticated
using (status = 'published' or public.is_current_user_admin());
drop policy if exists events_admin_insert on public.events;
create policy events_admin_insert on public.events for insert to authenticated
with check (public.is_current_user_admin());
drop policy if exists events_admin_update on public.events;
create policy events_admin_update on public.events for update to authenticated
using (public.is_current_user_admin()) with check (public.is_current_user_admin());
drop policy if exists events_admin_delete on public.events;
create policy events_admin_delete on public.events for delete to authenticated
using (public.is_current_user_admin());

-- Self-registration needs a published event that has not ended and, for
-- industry visits, a NIC and phone on the profile.
create or replace function public.can_self_register(p_event_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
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
        or (nullif(btrim(p.nic_number), '') is not null and nullif(btrim(p.phone_number), '') is not null)
      )
  )
$$;
revoke all on function public.can_self_register(uuid) from public;
revoke all on function public.can_self_register(uuid) from anon;
grant execute on function public.can_self_register(uuid) to authenticated;

-- Owners can register for themselves and read their tickets. Event staff can manage check-in.
drop policy if exists registrations_read_owner_or_staff on public.event_registrations;
create policy registrations_read_owner_or_staff on public.event_registrations for select to authenticated
using (user_id = (select auth.uid()) or public.is_current_user_volunteer_or_admin());
drop policy if exists registrations_insert_owner_or_admin on public.event_registrations;
create policy registrations_insert_owner_or_admin on public.event_registrations for insert to authenticated
with check (
  (
    user_id = (select auth.uid())
    and status = 'registered'
    and attended = false
    and public.can_self_register(event_id)
  )
  or public.is_current_user_admin()
);
drop policy if exists registrations_update_staff on public.event_registrations;
create policy registrations_update_staff on public.event_registrations for update to authenticated
using (public.is_current_user_volunteer_or_admin())
with check (public.is_current_user_volunteer_or_admin());
drop policy if exists registrations_delete_admin on public.event_registrations;
create policy registrations_delete_admin on public.event_registrations for delete to authenticated
using (public.is_current_user_admin());

-- Only admins can view audit records. Admins and volunteers (check-in scans) can create them.
drop policy if exists audit_logs_admin_select on public.audit_logs;
create policy audit_logs_admin_select on public.audit_logs for select to authenticated
using (public.is_current_user_admin());
drop policy if exists audit_logs_admin_insert on public.audit_logs;
create policy audit_logs_admin_insert on public.audit_logs for insert to authenticated
with check (public.is_current_user_volunteer_or_admin() and admin_id = (select auth.uid()));

-- Required table privileges for the Supabase API roles; RLS remains authoritative.
grant usage on schema public to anon, authenticated;
grant select on public.events to anon, authenticated;
grant select, insert, update, delete on public.profiles to authenticated;
grant select, insert, update, delete on public.events to authenticated;
grant select, insert, update, delete on public.event_registrations to authenticated;
grant select, insert on public.audit_logs to authenticated;
grant usage, select on sequence public.audit_logs_id_seq to authenticated;

-- Public flyer access; uploads and deletes are restricted to admins.
insert into storage.buckets (id, name, public)
values ('event-flyers', 'event-flyers', true)
on conflict (id) do update set public = excluded.public;
-- Flyers: images only, up to 5 MB.
update storage.buckets
set file_size_limit = 5242880,
    allowed_mime_types = array['image/png', 'image/jpeg', 'image/webp', 'image/gif']
where id = 'event-flyers';
drop policy if exists event_flyers_public_read on storage.objects;
create policy event_flyers_public_read on storage.objects for select to anon, authenticated
using (bucket_id = 'event-flyers');
drop policy if exists event_flyers_admin_upload on storage.objects;
create policy event_flyers_admin_upload on storage.objects for insert to authenticated
with check (bucket_id = 'event-flyers' and public.is_current_user_admin());
drop policy if exists event_flyers_admin_update on storage.objects;
create policy event_flyers_admin_update on storage.objects for update to authenticated
using (bucket_id = 'event-flyers' and public.is_current_user_admin())
with check (bucket_id = 'event-flyers' and public.is_current_user_admin());
drop policy if exists event_flyers_admin_delete on storage.objects;
create policy event_flyers_admin_delete on storage.objects for delete to authenticated
using (bucket_id = 'event-flyers' and public.is_current_user_admin());

-- Meeting links are private: only admins and students with a registered or
-- confirmed registration can read them. events.meeting_url is legacy and kept
-- empty by the trigger below.
create table if not exists public.event_meeting_links (
  event_id uuid primary key
    references public.events(id) on delete cascade
    deferrable initially deferred,
  meeting_url text not null
    check (meeting_url ~ '^https://' and char_length(meeting_url) <= 2048),
  updated_at timestamptz not null default now()
);

drop trigger if exists event_meeting_links_set_updated_at on public.event_meeting_links;
create trigger event_meeting_links_set_updated_at
before update on public.event_meeting_links
for each row execute function public.set_updated_at();

alter table public.event_meeting_links enable row level security;

-- Supabase grants new public tables to anon by default; this table is never
-- readable without signing in.
revoke all on public.event_meeting_links from anon, public;
grant select, insert, update, delete on public.event_meeting_links to authenticated;

drop policy if exists meeting_links_select_admin_or_registrant on public.event_meeting_links;
create policy meeting_links_select_admin_or_registrant on public.event_meeting_links
for select to authenticated
using (
  public.is_current_user_admin()
  or exists (
    select 1
    from public.event_registrations r
    where r.event_id = event_meeting_links.event_id
      and r.user_id = (select auth.uid())
      and r.status in ('registered', 'confirmed')
  )
);

drop policy if exists meeting_links_admin_insert on public.event_meeting_links;
create policy meeting_links_admin_insert on public.event_meeting_links
for insert to authenticated
with check (public.is_current_user_admin());

drop policy if exists meeting_links_admin_update on public.event_meeting_links;
create policy meeting_links_admin_update on public.event_meeting_links
for update to authenticated
using (public.is_current_user_admin())
with check (public.is_current_user_admin());

drop policy if exists meeting_links_admin_delete on public.event_meeting_links;
create policy meeting_links_admin_delete on public.event_meeting_links
for delete to authenticated
using (public.is_current_user_admin());

-- Any link written to public.events.meeting_url (for example by older code) is
-- moved into the private table, so the public column never holds a link.
create or replace function public.move_event_meeting_url()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if nullif(btrim(new.meeting_url), '') is not null then
    insert into public.event_meeting_links (event_id, meeting_url)
    values (new.id, btrim(new.meeting_url))
    on conflict (event_id) do update set meeting_url = excluded.meeting_url;
  end if;
  new.meeting_url := null;
  return new;
end;
$$;

revoke all on function public.move_event_meeting_url() from public, anon, authenticated;

drop trigger if exists events_move_meeting_url on public.events;
create trigger events_move_meeting_url
before insert or update of meeting_url on public.events
for each row execute function public.move_event_meeting_url();

-- Supabase Realtime is used by the registrant table.
do $$ begin
  alter publication supabase_realtime add table public.event_registrations;
exception when duplicate_object then null; when undefined_object then null; end $$;

notify pgrst, 'reload schema';
