-- Apply after profiles, events, and event_registrations tables exist.
-- Creates the feedback table for post-event ratings and optional comments,
-- enforces 1-5 rating bounds and one submission per user per event,
-- and restricts inserts via RLS to eligible past-event attendees.

create table if not exists public.feedback (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  rating smallint not null check (rating >= 1 and rating <= 5),
  comment text check (comment is null or char_length(comment) <= 2000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint feedback_event_user_unique unique (event_id, user_id)
);

create index if not exists feedback_event_id_idx on public.feedback(event_id);
create index if not exists feedback_user_id_idx on public.feedback(user_id);

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists feedback_set_updated_at on public.feedback;
create trigger feedback_set_updated_at
before update on public.feedback
for each row execute function public.set_updated_at();

alter table public.feedback enable row level security;

-- Students can read their own feedback; admins can read all feedback for evaluation.
drop policy if exists feedback_select_owner_or_admin on public.feedback;
create policy feedback_select_owner_or_admin
on public.feedback
for select
to authenticated
using (
  user_id = (select auth.uid())
  or public.is_current_user_admin()
);

-- Only the authenticated attendee of a past, non-draft event may insert feedback for themselves.
drop policy if exists feedback_insert_eligible_attendee on public.feedback;
create policy feedback_insert_eligible_attendee
on public.feedback
for insert
to authenticated
with check (
  user_id = (select auth.uid())
  and exists (
    select 1
    from public.event_registrations r
    join public.events e on e.id = r.event_id
    where r.event_id = feedback.event_id
      and r.user_id = (select auth.uid())
      and r.status in ('registered', 'confirmed')
      and r.attended = true
      and e.status <> 'draft'
      and coalesce(e.end_at, e.start_at) <= now()
  )
);

grant select, insert on public.feedback to authenticated;

notify pgrst, 'reload schema';
