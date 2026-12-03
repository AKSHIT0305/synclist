-- 0008: Inbox lists, repeat / date-only dues, moving tasks between lists, task_steps.
select * from no_plan();

-- Inbox ------------------------------------------------------------------------
select is(
  (select count(*)::int from public.lists where is_inbox and owner_id in (
    '00000000-0000-4000-a000-000000000001', '00000000-0000-4000-a000-000000000002',
    '00000000-0000-4000-a000-000000000003', '00000000-0000-4000-a000-000000000004')),
  4, 'every new user gets exactly one Inbox');
select is(
  (select m.role::text from public.lists l join public.list_members m on m.list_id = l.id
   where l.is_inbox and l.owner_id = '00000000-0000-4000-a000-000000000002'
     and m.user_id = '00000000-0000-4000-a000-000000000002'),
  'owner', 'the Inbox owner is its owner member');

select pg_temp.login_as('00000000-0000-4000-a000-000000000004');
select is(
  (select count(*)::int from public.lists where is_inbox),
  1, 'a user sees only their own Inbox');
select pg_temp.logout();

select pg_temp.login_as('00000000-0000-4000-a000-000000000001');
select throws_ok(
  $$ update public.lists set deleted_at = now()
     where is_inbox and owner_id = '00000000-0000-4000-a000-000000000001' $$,
  'SL403', null, 'the Inbox cannot be deleted');
select lives_ok(
  $$ update public.lists set name = 'Capture'
     where is_inbox and owner_id = '00000000-0000-4000-a000-000000000001' $$,
  'the Inbox can be renamed');
select throws_ok(
  $$ insert into public.lists (name, owner_id, is_inbox)
     values ('Second inbox', '00000000-0000-4000-a000-000000000001', true) $$,
  '42501', null, 'clients cannot create Inbox lists');
select throws_ok(
  $$ insert into public.invites (list_id)
     select id from public.lists where is_inbox and owner_id = '00000000-0000-4000-a000-000000000001' $$,
  'SL403', null, 'the Inbox cannot be shared');
select lives_ok(
  $$ insert into public.invites (list_id) values ('10000000-0000-4000-a000-000000000001') $$,
  'normal lists can still be shared');
select pg_temp.logout();

-- Repeat and date-only dues ------------------------------------------------------
select pg_temp.login_as('00000000-0000-4000-a000-000000000002');
select lives_ok(
  $$ update public.tasks set due_at = '2026-12-12T00:00:00Z', due_has_time = false, repeat = 'weekly'
     where id = '20000000-0000-4000-a000-000000000002' $$,
  'editor can set a date-only due and a repeat');
select throws_ok(
  $$ update public.tasks set due_at = '2026-12-12T09:30:00Z', due_has_time = false
     where id = '20000000-0000-4000-a000-000000000002' $$,
  '23514', null, 'a date-only due must be at UTC midnight');
select lives_ok(
  $$ update public.tasks set due_at = '2026-12-12T09:30:00Z', due_has_time = true
     where id = '20000000-0000-4000-a000-000000000002' $$,
  'a timed due can be any instant');
select throws_ok(
  $$ update public.tasks set due_at = null, due_has_time = false
     where id = '20000000-0000-4000-a000-000000000002' $$,
  '23514', null, 'a repeating task needs a due date');
select throws_ok(
  $$ update public.tasks set repeat = 'yearly' where id = '20000000-0000-4000-a000-000000000002' $$,
  '22P02', null, 'repeat only accepts known rules');

-- Moving tasks -------------------------------------------------------------------
insert into public.task_steps (id, task_id, title, position) values
  ('30000000-0000-4000-a000-000000000001', '20000000-0000-4000-a000-000000000001', '2 litres', 'a0');

select lives_ok(
  $$ update public.tasks set list_id = (
       select id from public.lists where is_inbox and owner_id = '00000000-0000-4000-a000-000000000002')
     where id = '20000000-0000-4000-a000-000000000001' $$,
  'an editor can move a task to another list they can edit');
select is(
  (select list_id from public.task_notes where task_id = '20000000-0000-4000-a000-000000000001'),
  (select id from public.lists where is_inbox and owner_id = '00000000-0000-4000-a000-000000000002'),
  'the note follows the task');
select is(
  (select list_id from public.task_steps where id = '30000000-0000-4000-a000-000000000001'),
  (select id from public.lists where is_inbox and owner_id = '00000000-0000-4000-a000-000000000002'),
  'the steps follow the task');
select throws_ok(
  $$ update public.tasks set list_id = '10000000-0000-4000-a000-000000000002'
     where id = '20000000-0000-4000-a000-000000000002' $$,
  '42501', null, 'a task cannot move into a list the caller cannot edit');
select pg_temp.logout();

select pg_temp.login_as('00000000-0000-4000-a000-000000000003');
select results_eq(
  $$ with u as (update public.tasks set list_id = (
       select id from public.lists where is_inbox and owner_id = '00000000-0000-4000-a000-000000000003')
     where id = '20000000-0000-4000-a000-000000000002' returning 1)
     select count(*)::int from u $$,
  $$ values (0) $$, 'a viewer cannot move tasks out of a list');
select pg_temp.logout();

-- Steps --------------------------------------------------------------------------
select pg_temp.login_as('00000000-0000-4000-a000-000000000002');
select lives_ok(
  $$ insert into public.task_steps (id, task_id, list_id, title, position)
     values ('30000000-0000-4000-a000-000000000002', '20000000-0000-4000-a000-000000000002',
             '10000000-0000-4000-a000-000000000002', 'Wholemeal', 'a0') $$,
  'an editor can add a step');
select is(
  (select list_id from public.task_steps where id = '30000000-0000-4000-a000-000000000002'),
  '10000000-0000-4000-a000-000000000001'::uuid, 'a forged list_id is replaced by the task''s list');
select lives_ok(
  $$ update public.task_steps set is_done = true where id = '30000000-0000-4000-a000-000000000002' $$,
  'an editor can tick a step');
select is(
  (select version from public.task_steps where id = '30000000-0000-4000-a000-000000000002'), 2,
  'step versions are bumped by the server');
select throws_ok(
  $$ update public.task_steps set task_id = '20000000-0000-4000-a000-000000000001'
     where id = '30000000-0000-4000-a000-000000000002' $$,
  '42501', null, 'task_id is not writable');
select throws_ok(
  $$ delete from public.task_steps where id = '30000000-0000-4000-a000-000000000002' $$,
  '42501', null, 'nobody can hard-delete steps');
select pg_temp.logout();

select pg_temp.login_as('00000000-0000-4000-a000-000000000003');
select is((select count(*)::int from public.task_steps where id = '30000000-0000-4000-a000-000000000002'), 1,
  'a viewer can read steps');
select throws_ok(
  $$ insert into public.task_steps (task_id, title, position)
     values ('20000000-0000-4000-a000-000000000002', 'Nope', 'a1') $$,
  '42501', null, 'a viewer cannot add steps');
select pg_temp.logout();

select pg_temp.login_as('00000000-0000-4000-a000-000000000004');
select is((select count(*)::int from public.task_steps), 0, 'outsiders see no steps');
select pg_temp.logout();

insert into public.task_steps (task_id, title, position)
select '20000000-0000-4000-a000-000000000002', 'Step ' || g, 'b' || lpad(g::text, 3, '0')
from generate_series(1, 99) g;
select throws_ok(
  $$ insert into public.task_steps (task_id, title, position)
     values ('20000000-0000-4000-a000-000000000002', 'One too many', 'z0') $$,
  'SL413', null, 'a task can have at most 100 steps');

select ok(
  exists (select 1 from pg_publication_tables
          where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'task_steps'),
  'task_steps is published to Realtime');

select * from finish();
