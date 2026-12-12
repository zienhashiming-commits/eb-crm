-- Security test: run after supabase_stub.sql + the migration.
\set ON_ERROR_STOP on
\set QUIET on

-- Test helpers
create or replace function pg_temp.login(uid uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claim.sub', coalesce(uid::text, ''), false);
  if uid is null then execute 'set role anon'; else execute 'set role authenticated'; end if;
end $$;
create or replace function pg_temp.logout() returns void language plpgsql as $$
begin
  execute 'reset role';
  perform set_config('request.jwt.claim.sub', '', false);
end $$;
create or replace function pg_temp.check(ok boolean, label text) returns void language plpgsql as $$
begin
  if not ok then raise exception 'FAIL: %', label; end if;
  raise notice 'PASS: %', label;
end $$;
grant execute on all functions in schema pg_temp to anon, authenticated;

-- Users: first becomes admin, rest pending
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-00000000000a', 'admin@test.my', '{"full_name":"Admin"}'),
  ('00000000-0000-0000-0000-0000000000a1', 'agent1@test.my', '{"full_name":"Agent One"}'),
  ('00000000-0000-0000-0000-0000000000a2', 'agent2@test.my', '{"full_name":"Agent Two"}'),
  ('00000000-0000-0000-0000-0000000000b1', 'viewer@test.my', '{}'),
  ('00000000-0000-0000-0000-0000000000c1', 'pending@test.my', '{}');

select pg_temp.check((select role from profiles where email='admin@test.my') = 'admin', 'first user becomes admin');
select pg_temp.check((select role from profiles where email='agent1@test.my') = 'pending', 'later users start as pending');

-- Admin assigns roles
select pg_temp.login('00000000-0000-0000-0000-00000000000a');
update profiles set role='agent'  where email in ('agent1@test.my','agent2@test.my');
update profiles set role='viewer' where email = 'viewer@test.my';
select pg_temp.logout();

-- Agent 1 creates a company, contact, policy, plan, quotation
select pg_temp.login('00000000-0000-0000-0000-0000000000a1');
-- (RETURNING is what the app uses, so test it: the new row must be readable straight away)
with c as (
  insert into companies (id, name, registration_no, state) values
    ('10000000-0000-0000-0000-000000000001', 'Syarikat Maju Sdn Bhd', '202001012345', 'Selangor')
  returning id
) select pg_temp.check((select count(*) from c) = 1, 'agent creates a company and reads it back');
with c as (
  insert into contacts (company_id, full_name, job_title) values
    ('10000000-0000-0000-0000-000000000001', 'Puan Aminah', 'HR Manager')
  returning id
) select pg_temp.check((select count(*) from c) = 1, 'agent adds a contact and reads it back');
insert into policies (id, company_id, product_type, start_date, end_date, annual_premium, lives_count) values
  ('20000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', 'GHS',
   my_today() - 300, my_today() + 65, 85000, 120);
insert into policy_plans (policy_id, category_name, employees_count, room_board_rm, annual_limit_rm) values
  ('20000000-0000-0000-0000-000000000001', 'Cat 1 - Managers', 20, 250, 100000);
with q as (
  insert into quotations (company_id, products) values ('10000000-0000-0000-0000-000000000001', '{GHS,GTL}')
  returning id
) select pg_temp.check((select count(*) from q) = 1, 'agent creates a quotation and reads it back');
select pg_temp.check((select quote_no from quotations limit 1) ~ '^Q-\d{4}-0001$', 'quotation number auto-generated');
select pg_temp.check((select owner_id from companies limit 1) = '00000000-0000-0000-0000-0000000000a1', 'company owner defaults to creator');
select pg_temp.check((select days_to_renewal from upcoming_renewals) = 65, 'upcoming_renewals view works');

-- Agent 1 cannot create a company for someone else
do $$ begin
  insert into companies (name, owner_id) values ('Hijack', '00000000-0000-0000-0000-0000000000a2');
  raise exception 'FAIL: agent created company for another agent';
exception when insufficient_privilege then raise notice 'PASS: agent cannot assign company to another agent';
end $$;
-- Agent cannot delete a company or policy
delete from companies; delete from policies;
select pg_temp.check((select count(*) from companies) = 1 and (select count(*) from policies) = 1, 'agent cannot delete companies/policies');
-- Agent cannot promote self
do $$ begin
  update profiles set role='admin' where id = auth.uid();
  raise exception 'FAIL: agent promoted self';
exception when raise_exception then raise notice 'PASS: agent cannot change own role';
end $$;
-- Agent can update own name
update profiles set full_name = 'Agent 1 Renamed' where id = auth.uid();
select pg_temp.check((select full_name from profiles where id = auth.uid()) = 'Agent 1 Renamed', 'agent can edit own name');
-- Agent cannot read audit log
select pg_temp.check((select count(*) from audit_log) = 0, 'agent cannot read audit log');
select pg_temp.logout();

-- Agent 2 sees nothing of agent 1's clients
select pg_temp.login('00000000-0000-0000-0000-0000000000a2');
select pg_temp.check((select count(*) from companies) = 0, 'agent2 cannot see agent1 companies');
select pg_temp.check((select count(*) from contacts) = 0, 'agent2 cannot see agent1 contacts');
select pg_temp.check((select count(*) from policies) = 0, 'agent2 cannot see agent1 policies');
select pg_temp.check((select count(*) from policy_plans) = 0, 'agent2 cannot see agent1 plans');
select pg_temp.check((select count(*) from upcoming_renewals) = 0, 'agent2 cannot see agent1 renewals');
update companies set name = 'Hacked';
do $$ begin
  insert into contacts (company_id, full_name) values ('10000000-0000-0000-0000-000000000001', 'Spy');
  raise exception 'FAIL: agent2 inserted contact into agent1 company';
exception when insufficient_privilege then raise notice 'PASS: agent2 cannot add contacts to agent1 company';
end $$;
select pg_temp.logout();
select pg_temp.check((select name from companies) = 'Syarikat Maju Sdn Bhd', 'agent2 update had no effect');

-- "Agents see all" setting: agent2 can now view but still not edit
update org_settings set agents_see_all = true;
select pg_temp.login('00000000-0000-0000-0000-0000000000a2');
select pg_temp.check((select count(*) from companies) = 1, 'agents_see_all lets agent2 view');
update companies set name = 'Hacked';
select pg_temp.logout();
select pg_temp.check((select name from companies) = 'Syarikat Maju Sdn Bhd', 'agents_see_all is still read-only for others');
update org_settings set agents_see_all = false;

-- Viewer: reads everything, changes nothing
select pg_temp.login('00000000-0000-0000-0000-0000000000b1');
select pg_temp.check((select count(*) from companies) = 1, 'viewer can read companies');
update companies set name = 'Viewer edit';
do $$ begin
  insert into companies (name) values ('Viewer co');
  raise exception 'FAIL: viewer inserted';
exception when insufficient_privilege then raise notice 'PASS: viewer cannot create';
end $$;
select pg_temp.logout();
select pg_temp.check((select name from companies) = 'Syarikat Maju Sdn Bhd', 'viewer cannot edit');

-- Pending user: nothing at all
select pg_temp.login('00000000-0000-0000-0000-0000000000c1');
select pg_temp.check((select count(*) from companies) = 0, 'pending user sees no companies');
select pg_temp.check((select count(*) from profiles) = 1, 'pending user sees only own profile');
select pg_temp.logout();

-- Deactivated agent loses access
update profiles set is_active = false where email = 'agent1@test.my';
select pg_temp.login('00000000-0000-0000-0000-0000000000a1');
select pg_temp.check((select count(*) from companies) = 0, 'deactivated agent loses access');
select pg_temp.logout();
update profiles set is_active = true where email = 'agent1@test.my';

-- Anonymous visitor: blocked completely
select pg_temp.login(null);
do $$ begin
  perform count(*) from companies;
  raise exception 'FAIL: anon read companies';
exception when insufficient_privilege then raise notice 'PASS: anonymous visitors blocked';
end $$;
select pg_temp.logout();

-- Admin: sees all, can delete, reads audit log; last admin protected
select pg_temp.login('00000000-0000-0000-0000-00000000000a');
select pg_temp.check((select count(*) from audit_log) > 0, 'admin can read audit log');
do $$ begin
  update profiles set role = 'agent' where id = auth.uid();
  raise exception 'FAIL: last admin demoted';
exception when raise_exception then raise notice 'PASS: last admin cannot be removed';
end $$;
delete from companies;
select pg_temp.check((select count(*) from companies) = 0, 'admin can delete companies (cascade)');
select pg_temp.logout();
select pg_temp.check((select count(*) from contacts) = 0, 'contacts removed with company');
\echo ALL SECURITY TESTS PASSED
