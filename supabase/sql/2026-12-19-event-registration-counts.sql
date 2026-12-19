-- Returns active registration counts for published events so public event
-- cards can display capacity progress without exposing individual rows.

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
    and r.status = 'registered'
  where e.status = 'published'
    and e.capacity is not null
  group by e.id;
$$;

revoke all on function public.get_published_event_registration_counts() from public;
grant execute on function public.get_published_event_registration_counts() to anon, authenticated;
