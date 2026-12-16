-- Volunteer Task Board (Issue #24)
-- Run in the Supabase SQL Editor after supabase/schema.sql.

create table if not exists public.tasks (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(trim(title)) between 1 and 200),
  assignee_id uuid references public.profiles(id) on delete set null,
  status text not null default 'todo'
    check (status in ('todo', 'in_progress', 'done')),
  event_id uuid not null references public.events(id) on delete cascade,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists tasks_status_created_at_idx
  on public.tasks(status, created_at desc);
create index if not exists tasks_event_id_idx
  on public.tasks(event_id);
create index if not exists tasks_assignee_id_idx
  on public.tasks(assignee_id);

drop trigger if exists tasks_set_updated_at on public.tasks;
create trigger tasks_set_updated_at
before update on public.tasks
for each row execute function public.set_updated_at();

alter table public.tasks enable row level security;

drop policy if exists tasks_select_staff on public.tasks;
create policy tasks_select_staff
on public.tasks
for select
to authenticated
using (public.is_current_user_volunteer_or_admin());

drop policy if exists tasks_insert_staff on public.tasks;
create policy tasks_insert_staff
on public.tasks
for insert
to authenticated
with check (
  public.is_current_user_volunteer_or_admin()
  and (created_by is null or created_by = (select auth.uid()))
);

drop policy if exists tasks_update_staff on public.tasks;
create policy tasks_update_staff
on public.tasks
for update
to authenticated
using (public.is_current_user_volunteer_or_admin())
with check (public.is_current_user_volunteer_or_admin());

drop policy if exists tasks_delete_admin on public.tasks;
create policy tasks_delete_admin
on public.tasks
for delete
to authenticated
using (public.is_current_user_admin());

grant select, insert, update, delete on public.tasks to authenticated;

-- Exposes only staff (volunteer/admin) id, full_name, and email to authorized
-- volunteers/admins without loosening general profiles RLS.
create or replace function public.list_task_assignees()
returns table (
  id uuid,
  full_name text,
  email text
)
language sql
stable
security definer
set search_path = ''
as $$
  select p.id, p.full_name, p.email
  from public.profiles p
  where public.is_current_user_volunteer_or_admin()
    and (p.is_volunteer or p.is_admin)
  order by coalesce(nullif(trim(p.full_name), ''), p.email) asc;
$$;

revoke all on function public.list_task_assignees() from public;
revoke all on function public.list_task_assignees() from anon;
grant execute on function public.list_task_assignees() to authenticated;

notify pgrst, 'reload schema';
