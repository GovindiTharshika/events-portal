-- Apply after the event_registrations and events tables have been created.
-- Capacity checks and cancellations lock the event row so concurrent seat
-- changes are serialized.

create or replace function public.enforce_event_capacity()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  event_capacity integer;
  registered_count integer;
begin
  select e.capacity into event_capacity
  from public.events e
  where e.id = new.event_id
  for update;

  if new.status <> 'registered' then
    return new;
  end if;

  if event_capacity is not null then
    select count(*) into registered_count
    from public.event_registrations r
    where r.event_id = new.event_id
      and r.status = 'registered'
      and r.id is distinct from new.id;

    if registered_count >= event_capacity then
      raise exception 'EVENT_FULL' using errcode = 'P0001';
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists event_registrations_capacity
  on public.event_registrations;
create trigger event_registrations_capacity
before insert or update of status on public.event_registrations
for each row execute function public.enforce_event_capacity();

create or replace function public.cancel_event_registration(
  p_registration_id uuid
)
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
    and r.status = 'registered';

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
    and r.status = 'registered';

  return found;
end;
$$;

revoke all on function public.cancel_event_registration(uuid) from public;
revoke all on function public.cancel_event_registration(uuid) from anon;
grant execute on function public.cancel_event_registration(uuid) to authenticated;
