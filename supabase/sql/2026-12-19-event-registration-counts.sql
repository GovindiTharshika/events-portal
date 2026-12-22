-- Returns active registration counts for published events so public event
-- cards and detail pages can display remaining seats without exposing rows.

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

-- Update capacity enforcement trigger so both registered and confirmed
-- registrations consume seats atomically.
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
