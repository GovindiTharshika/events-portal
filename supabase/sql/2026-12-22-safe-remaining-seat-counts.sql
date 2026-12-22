-- Apply after the events and event_registrations tables exist.
-- Registered and confirmed registrations both consume event seats.

create or replace function public.get_published_event_registration_counts()
returns table (
  event_id uuid,
  registered_count bigint
)
language sql
security definer
set search_path = ''
as $$
  select
    e.id as event_id,
    count(r.id)::bigint as registered_count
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
  if (select auth.uid()) is null then
    return false;
  end if;

  select r.event_id into target_event_id
  from public.event_registrations r
  where r.id = p_registration_id
    and r.user_id = (select auth.uid())
    and r.status in ('registered', 'confirmed');

  if target_event_id is null then
    return false;
  end if;

  perform 1
  from public.events e
  where e.id = target_event_id
  for update;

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

notify pgrst, 'reload schema';
