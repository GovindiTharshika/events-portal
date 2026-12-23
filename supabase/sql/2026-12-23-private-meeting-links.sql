-- Private meeting links (Issue #83).
-- Apply in the Supabase SQL editor (as the postgres role) after schema.sql.
-- Safe to re-run.
--
-- Meeting links move from public.events (readable by anyone for published
-- events) to public.event_meeting_links, which only admins and students with a
-- registered or confirmed registration for that event can read.
--
-- public.events.meeting_url is kept for now so older deployed code keeps
-- working, but it is always empty: any link written to it is moved into
-- public.event_meeting_links by a trigger. It can be dropped in a later release.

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

-- Move existing links. Updating meeting_url fires the trigger above, which
-- copies each link into the private table and clears the public column.
update public.events
set meeting_url = meeting_url
where nullif(btrim(meeting_url), '') is not null;

notify pgrst, 'reload schema';
