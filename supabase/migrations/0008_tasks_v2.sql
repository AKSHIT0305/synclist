-- 0008_tasks_v2: what the task manager needs beyond the v1 schema.
--   1. A personal Inbox list for every user (created on sign-up and backfilled).
--   2. Tasks: repeat rule and date-only due dates.
--   3. Tasks can move between lists the caller can edit (was blocked with SL403).
--   4. task_steps: checklist steps inside a task, synced like notes.
-- See docs/PLAN-expansion.md, section 2.

-- ---------------------------------------------------------------------------
-- 1. Inbox
-- ---------------------------------------------------------------------------
alter table public.lists add column is_inbox boolean not null default false;

-- One live Inbox per user.
create unique index lists_one_inbox_per_owner
  on public.lists (owner_id) where is_inbox and deleted_at is null;

create or replace function public.create_inbox()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.lists (name, owner_id, is_inbox, updated_by)
  values ('Inbox', new.id, true, new.id)
  on conflict do nothing;
  return new;
end;
$$;

create trigger profiles_create_inbox
  after insert on public.profiles
  for each row execute function public.create_inbox();

insert into public.lists (name, owner_id, is_inbox, updated_by)
select 'Inbox', p.id, true, p.id
from public.profiles p
where not exists (
  select 1 from public.lists l where l.owner_id = p.id and l.is_inbox and l.deleted_at is null
);

-- Same rules as 0003, plus: the Inbox can't be deleted. (is_inbox itself is not granted to clients.)
create or replace function public.guard_list_update()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if auth.uid() is not null then
    if new.owner_id is distinct from old.owner_id then
      raise exception 'owner_id cannot be changed' using errcode = 'SL403';
    end if;
    if old.is_inbox and new.deleted_at is not null and old.deleted_at is null then
      raise exception 'the Inbox cannot be deleted' using errcode = 'SL403';
    end if;
  end if;
  return new;
end;
$$;

-- The Inbox is personal: it can't be shared through an invite.
create or replace function public.guard_invite_list()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if exists (select 1 from public.lists l where l.id = new.list_id and l.is_inbox) then
    raise exception 'the Inbox cannot be shared' using errcode = 'SL403';
  end if;
  return new;
end;
$$;

create trigger invites_guard_list
  before insert on public.invites
  for each row execute function public.guard_invite_list();

-- ---------------------------------------------------------------------------
-- 2. Repeat and date-only due dates
-- ---------------------------------------------------------------------------
create type public.task_repeat as enum ('daily', 'weekdays', 'weekly', 'monthly');

-- due_has_time = false means a calendar date stored at UTC midnight and read as a UTC date, so a
-- shared "12 Dec" shows as 12 Dec in every time zone. true means due_at is an exact instant.
alter table public.tasks
  add column repeat public.task_repeat,
  add column due_has_time boolean not null default false;

-- Dues written before this migration were exact instants.
update public.tasks set due_has_time = true where due_at is not null;

alter table public.tasks
  add constraint tasks_date_only_due_is_utc_midnight
    check (due_has_time or due_at is null or due_at = date_trunc('day', due_at, 'UTC')),
  add constraint tasks_repeat_needs_due
    check (repeat is null or due_at is not null);

grant insert (repeat, due_has_time) on public.tasks to authenticated;
grant update (list_id, repeat, due_has_time) on public.tasks to authenticated;

-- ---------------------------------------------------------------------------
-- 3. Moving tasks between lists
-- ---------------------------------------------------------------------------
-- RLS already requires edit rights on the old list (USING) and the new one (WITH CHECK).
-- Same as 0005 without the list_id block.
create or replace function public.guard_task_write()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' then
    new.created_by := old.created_by;
    new.created_at := old.created_at;
  elsif auth.uid() is not null then
    new.created_by := auth.uid();
    new.created_at := now();
  end if;

  if new.is_done then
    if tg_op = 'INSERT' or not old.is_done then
      new.done_at := least(coalesce(new.done_at, now()), now());
      new.done_by := coalesce(auth.uid(), new.done_by);
    else
      new.done_at := old.done_at;
      new.done_by := old.done_by;
    end if;
  else
    new.done_at := null;
    new.done_by := null;
  end if;

  return new;
end;
$$;

-- The open-task limit also applies to the list a task moves into.
create or replace function public.enforce_open_task_limit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not new.is_done and new.deleted_at is null
     and (tg_op = 'INSERT' or old.is_done or old.deleted_at is not null
          or new.list_id is distinct from old.list_id) then
    perform pg_advisory_xact_lock(hashtextextended('tasks:' || new.list_id::text, 0));
    if (select count(*) from public.tasks t
        where t.list_id = new.list_id and not t.is_done and t.deleted_at is null
          and t.id <> new.id) >= 2000 then
      raise exception 'a list can have at most 2000 open tasks' using errcode = 'SL413';
    end if;
  end if;
  return new;
end;
$$;

drop trigger tasks_enforce_open_limit on public.tasks;
create trigger tasks_enforce_open_limit
  before insert or update of is_done, deleted_at, list_id on public.tasks
  for each row execute function public.enforce_open_task_limit();

-- ---------------------------------------------------------------------------
-- 4. task_steps
-- ---------------------------------------------------------------------------
create table public.task_steps (
  id          uuid primary key default gen_random_uuid(),  -- clients may supply ids (offline create)
  task_id     uuid not null references public.tasks (id) on delete cascade,
  -- Denormalised from tasks (set by trigger) so RLS and Realtime can filter by list.
  list_id     uuid not null references public.lists (id) on delete cascade,
  title       text not null check (char_length(btrim(title)) between 1 and 200),
  is_done     boolean not null default false,
  position    text collate "C" not null check (char_length(position) between 1 and 256),
  created_at  timestamptz not null default now(),
  version     integer not null default 1,
  updated_at  timestamptz not null default now(),
  updated_by  uuid references auth.users (id) on delete set null,
  deleted_at  timestamptz
);

create index task_steps_task_position_idx on public.task_steps (task_id, position);
create index task_steps_list_updated_idx on public.task_steps (list_id, updated_at);

create trigger task_steps_set_updated_at
  before insert or update on public.task_steps
  for each row execute function public.set_updated_at();

create trigger task_steps_bump_version
  before insert or update on public.task_steps
  for each row execute function public.bump_version();

-- list_id always mirrors the task's list; task_id and created_at are fixed after insert.
create or replace function public.set_step_list_id()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' then
    if new.task_id is distinct from old.task_id then
      raise exception 'task_id cannot be changed' using errcode = 'SL403';
    end if;
    new.created_at := old.created_at;
  end if;
  select t.list_id into new.list_id from public.tasks t where t.id = new.task_id;
  if new.list_id is null then
    raise exception 'task % not found', new.task_id using errcode = '23503';
  end if;
  return new;
end;
$$;

create trigger task_steps_set_list_id
  before insert or update on public.task_steps
  for each row execute function public.set_step_list_id();

-- v1 limit: 100 live steps per task.
create or replace function public.enforce_step_limit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.deleted_at is null and (tg_op = 'INSERT' or old.deleted_at is not null) then
    perform pg_advisory_xact_lock(hashtextextended('steps:' || new.task_id::text, 0));
    if (select count(*) from public.task_steps s
        where s.task_id = new.task_id and s.deleted_at is null and s.id <> new.id) >= 100 then
      raise exception 'a task can have at most 100 steps' using errcode = 'SL413';
    end if;
  end if;
  return new;
end;
$$;

create trigger task_steps_enforce_limit
  before insert or update of deleted_at on public.task_steps
  for each row execute function public.enforce_step_limit();

-- When a task moves, its note and steps follow (their own triggers re-read the task's list).
create or replace function public.cascade_task_list_id()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.task_notes set list_id = new.list_id where task_id = new.id;
  update public.task_steps set list_id = new.list_id where task_id = new.id;
  return null;
end;
$$;

create trigger tasks_cascade_list_id
  after update of list_id on public.tasks
  for each row when (new.list_id is distinct from old.list_id)
  execute function public.cascade_task_list_id();

-- RLS: same shape as task_notes.
alter table public.task_steps enable row level security;
revoke all on public.task_steps from anon, authenticated;

grant select on public.task_steps to authenticated;
grant insert (id, task_id, list_id, title, is_done, position, deleted_at)
  on public.task_steps to authenticated;
grant update (title, is_done, position, deleted_at) on public.task_steps to authenticated;

create policy "task_steps: members read"
  on public.task_steps for select to authenticated
  using (public.is_list_member(list_id));

create policy "task_steps: editors create"
  on public.task_steps for insert to authenticated
  with check (public.can_edit_list(list_id));

create policy "task_steps: editors update"
  on public.task_steps for update to authenticated
  using (public.can_edit_list(list_id))
  with check (public.can_edit_list(list_id));

alter publication supabase_realtime add table public.task_steps;
