-- =====================================================================
--  EB CRM - Initial database schema
--  Run this ONCE in Supabase: Dashboard > SQL Editor > New query > paste > Run
--
--  What this file creates:
--    1. User profiles + roles (admin / agent / viewer / pending)
--    2. Companies, contacts, policies, plan categories
--    3. Sales pipeline (opportunities), quotations, activities
--    4. Renewal reminders, documents, audit log
--    5. Row Level Security (RLS): the database itself checks who may
--       see or change every single row.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 0. Small helpers
-- ---------------------------------------------------------------------

-- "Today" in Malaysia time (UTC+8), regardless of server time zone.
create or replace function public.my_today()
returns date
language sql
stable
set search_path = ''
as $$
  select (now() at time zone 'Asia/Kuala_Lumpur')::date;
$$;

-- Keeps updated_at current on every UPDATE.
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

-- ---------------------------------------------------------------------
-- 1. Organisation settings (exactly one row)
-- ---------------------------------------------------------------------
create table public.org_settings (
  id                     int primary key default 1 check (id = 1),
  business_name          text not null default 'EB CRM',
  -- false = agents only see companies assigned to them (safer default)
  agents_see_all         boolean not null default false,
  reminder_email_enabled boolean not null default true,
  updated_at             timestamptz not null default now()
);
insert into public.org_settings (id) values (1);

-- ---------------------------------------------------------------------
-- 2. User profiles and roles
-- ---------------------------------------------------------------------
--  admin   : full access, manages users and settings, can delete
--  agent   : works on companies assigned to them
--  viewer  : read-only access to everything
--  pending : newly invited, NO access until an admin assigns a role
create table public.profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  email       text not null,
  full_name   text not null default '',
  phone       text,
  role        text not null default 'pending'
              check (role in ('admin', 'agent', 'viewer', 'pending')),
  is_active   boolean not null default true,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

-- Role of the logged-in user (null if inactive / not logged in).
create or replace function public.current_user_role()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select p.role
  from public.profiles p
  where p.id = auth.uid() and p.is_active;
$$;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(public.current_user_role() = 'admin', false);
$$;

-- admin, agent or viewer (i.e. an approved, active team member)
create or replace function public.is_staff()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(public.current_user_role() in ('admin', 'agent', 'viewer'), false);
$$;

-- When someone signs up / is invited, create their profile.
-- The very first user becomes admin; everyone after that is "pending".
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, email, full_name, role)
  values (
    new.id,
    coalesce(new.email, ''),
    coalesce(new.raw_user_meta_data ->> 'full_name', ''),
    case
      when exists (select 1 from public.profiles where role = 'admin') then 'pending'
      else 'admin'
    end
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Only admins may change role / active status / email,
-- and the last active admin can never be removed.
create or replace function public.protect_profile_fields()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (new.role is distinct from old.role
      or new.is_active is distinct from old.is_active
      or new.email is distinct from old.email)
     and auth.uid() is not null          -- null = run by the system / SQL editor
     and not public.is_admin() then
    raise exception 'Only an admin can change role, status or email';
  end if;

  if old.role = 'admin' and old.is_active
     and (new.role <> 'admin' or not new.is_active)
     and not exists (
       select 1 from public.profiles
       where role = 'admin' and is_active and id <> old.id
     ) then
    raise exception 'Cannot remove the last active admin';
  end if;

  return new;
end;
$$;

create trigger profiles_protect_fields
  before update on public.profiles
  for each row execute function public.protect_profile_fields();

create trigger profiles_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------
-- 3. Companies
-- ---------------------------------------------------------------------
create table public.companies (
  id               uuid primary key default gen_random_uuid(),
  name             text not null check (length(trim(name)) > 0),
  registration_no  text,                 -- SSM number
  industry         text,
  employee_count   int check (employee_count >= 0),
  address_line1    text,
  address_line2    text,
  postcode         text,
  city             text,
  state            text,
  phone            text,
  email            text,
  website          text,
  lead_source      text,
  status           text not null default 'prospect'
                   check (status in ('prospect', 'active_client', 'inactive', 'lost')),
  owner_id         uuid references public.profiles (id) on delete set null default auth.uid(),
  notes            text,
  created_by       uuid references public.profiles (id) on delete set null default auth.uid(),
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);
create unique index companies_registration_no_key
  on public.companies (upper(registration_no)) where registration_no is not null and registration_no <> '';
create index companies_owner_idx on public.companies (owner_id);
create index companies_name_idx on public.companies (lower(name));

create trigger companies_updated_at
  before update on public.companies
  for each row execute function public.set_updated_at();

-- Is the "agents can view all companies" setting switched on?
create or replace function public.agents_see_all()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((select s.agents_see_all from public.org_settings s where s.id = 1), false);
$$;

-- Can the logged-in user SEE this company (and everything under it)?
create or replace function public.can_view_company(cid uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select case public.current_user_role()
    when 'admin'  then true
    when 'viewer' then true
    when 'agent'  then
      public.agents_see_all()
      or exists (select 1 from public.companies c where c.id = cid and c.owner_id = auth.uid())
    else false
  end;
$$;

-- Can the logged-in user CHANGE this company (and everything under it)?
create or replace function public.can_edit_company(cid uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select case public.current_user_role()
    when 'admin' then true
    when 'agent' then
      exists (select 1 from public.companies c where c.id = cid and c.owner_id = auth.uid())
    else false
  end;
$$;

-- ---------------------------------------------------------------------
-- 4. Contacts (HR, finance, decision makers)
-- ---------------------------------------------------------------------
create table public.contacts (
  id                 uuid primary key default gen_random_uuid(),
  company_id         uuid not null references public.companies (id) on delete cascade,
  full_name          text not null check (length(trim(full_name)) > 0),
  job_title          text,
  department         text,
  email              text,
  mobile             text,
  office_phone       text,
  is_primary         boolean not null default false,
  is_decision_maker  boolean not null default false,
  preferred_channel  text check (preferred_channel in ('whatsapp', 'email', 'phone', 'any')),
  notes              text,
  created_by         uuid references public.profiles (id) on delete set null default auth.uid(),
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now()
);
create index contacts_company_idx on public.contacts (company_id);

create trigger contacts_updated_at
  before update on public.contacts
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------
-- 5. Policies (one row per policy term / year)
-- ---------------------------------------------------------------------
--  GHS    = Group Hospital & Surgical (medical)
--  GTL    = Group Term Life
--  GPA    = Group Personal Accident
--  GOP    = Group Outpatient
--  GCI    = Group Critical Illness
--  DENTAL = Group Dental
create table public.policies (
  id                  uuid primary key default gen_random_uuid(),
  company_id          uuid not null references public.companies (id) on delete cascade,
  product_type        text not null
                      check (product_type in ('GHS', 'GTL', 'GPA', 'GOP', 'GCI', 'DENTAL', 'OTHER')),
  policy_no           text,
  insurer             text not null default 'AIA',
  start_date          date not null,
  end_date            date not null,
  annual_premium      numeric(14, 2) check (annual_premium >= 0),
  lives_count         int check (lives_count >= 0),
  status              text not null default 'active'
                      check (status in ('active', 'renewing', 'renewed', 'lapsed', 'cancelled')),
  previous_policy_id  uuid references public.policies (id) on delete set null,
  notes               text,
  created_by          uuid references public.profiles (id) on delete set null default auth.uid(),
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now(),
  constraint policies_dates_check check (end_date > start_date)
);
create index policies_company_idx on public.policies (company_id);
create index policies_end_date_idx on public.policies (end_date);

create trigger policies_updated_at
  before update on public.policies
  for each row execute function public.set_updated_at();

create or replace function public.policy_company_id(pid uuid)
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select company_id from public.policies where id = pid;
$$;

-- ---------------------------------------------------------------------
-- 6. Plan categories within a policy (e.g. Cat 1 Managers, Cat 2 Executives)
-- ---------------------------------------------------------------------
create table public.policy_plans (
  id                      uuid primary key default gen_random_uuid(),
  policy_id               uuid not null references public.policies (id) on delete cascade,
  category_name           text not null,
  description             text,
  employees_count         int not null default 0 check (employees_count >= 0),
  spouses_count           int not null default 0 check (spouses_count >= 0),
  children_count          int not null default 0 check (children_count >= 0),
  premium                 numeric(14, 2) check (premium >= 0),
  -- Medical (GHS) benefits
  room_board_rm           numeric(12, 2),   -- RM per day
  annual_limit_rm         numeric(14, 2),
  outpatient_cover        boolean,
  maternity_cover         boolean,
  -- Group Term Life benefits
  sum_assured_basis       text check (sum_assured_basis in ('fixed', 'salary_multiple')),
  sum_assured_rm          numeric(14, 2),   -- when basis = fixed
  salary_multiple         numeric(6, 2),    -- e.g. 24 = 24x monthly salary
  free_cover_limit_rm     numeric(14, 2),
  tpd_cover               boolean,
  ci_cover                boolean,
  accidental_death_cover  boolean,
  notes                   text,
  created_at              timestamptz not null default now(),
  updated_at              timestamptz not null default now()
);
create index policy_plans_policy_idx on public.policy_plans (policy_id);

create trigger policy_plans_updated_at
  before update on public.policy_plans
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------
-- 7. Sales pipeline (opportunities / deals)
-- ---------------------------------------------------------------------
create table public.opportunities (
  id                   uuid primary key default gen_random_uuid(),
  company_id           uuid not null references public.companies (id) on delete cascade,
  title                text not null,
  deal_type            text not null default 'new_business'
                       check (deal_type in ('new_business', 'renewal', 'cross_sell')),
  stage                text not null default 'lead'
                       check (stage in ('lead', 'contacted', 'fact_finding', 'quotation',
                                        'proposal', 'negotiation', 'won', 'lost')),
  products             text[] not null default '{}',
  estimated_premium    numeric(14, 2) check (estimated_premium >= 0),
  probability          int check (probability between 0 and 100),
  expected_close_date  date,
  related_policy_id    uuid references public.policies (id) on delete set null,
  lost_reason          text,
  closed_at            timestamptz,
  owner_id             uuid references public.profiles (id) on delete set null default auth.uid(),
  notes                text,
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now()
);
create index opportunities_company_idx on public.opportunities (company_id);
create index opportunities_stage_idx on public.opportunities (stage);

create trigger opportunities_updated_at
  before update on public.opportunities
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------
-- 8. Quotations
-- ---------------------------------------------------------------------
create sequence public.quotation_no_seq;

create table public.quotations (
  id                 uuid primary key default gen_random_uuid(),
  quote_no           text not null unique,
  company_id         uuid not null references public.companies (id) on delete cascade,
  opportunity_id     uuid references public.opportunities (id) on delete set null,
  products           text[] not null default '{}',
  revision           int not null default 1 check (revision >= 1),
  status             text not null default 'draft'
                     check (status in ('draft', 'submitted', 'quoted', 'sent', 'negotiating',
                                       'accepted', 'rejected', 'expired')),
  requested_date     date,
  submitted_date     date,     -- submitted to insurer underwriting
  quoted_date        date,     -- quote received from insurer
  valid_until        date,
  quoted_premium     numeric(14, 2) check (quoted_premium >= 0),
  lives_count        int check (lives_count >= 0),
  incumbent_insurer  text,
  current_premium    numeric(14, 2) check (current_premium >= 0),
  outcome_reason     text,
  owner_id           uuid references public.profiles (id) on delete set null default auth.uid(),
  notes              text,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now()
);
create index quotations_company_idx on public.quotations (company_id);
create index quotations_status_idx on public.quotations (status);

-- Auto quotation number: Q-2026-0001, Q-2026-0002, ...
create or replace function public.set_quote_no()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.quote_no is null or new.quote_no = '' then
    new.quote_no := 'Q-' || to_char(public.my_today(), 'YYYY') || '-'
                    || lpad(nextval('public.quotation_no_seq')::text, 4, '0');
  end if;
  return new;
end;
$$;

create trigger quotations_set_no
  before insert on public.quotations
  for each row execute function public.set_quote_no();

create trigger quotations_updated_at
  before update on public.quotations
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------
-- 9. Activities and follow-ups
-- ---------------------------------------------------------------------
create table public.activities (
  id              uuid primary key default gen_random_uuid(),
  company_id      uuid not null references public.companies (id) on delete cascade,
  contact_id      uuid references public.contacts (id) on delete set null,
  opportunity_id  uuid references public.opportunities (id) on delete set null,
  quotation_id    uuid references public.quotations (id) on delete set null,
  policy_id       uuid references public.policies (id) on delete set null,
  activity_type   text not null
                  check (activity_type in ('call', 'whatsapp', 'email', 'meeting',
                                           'site_visit', 'note', 'task')),
  subject         text not null check (length(trim(subject)) > 0),
  details         text,
  activity_date   timestamptz not null default now(),
  follow_up_date  date,
  status          text not null default 'done' check (status in ('open', 'done')),
  completed_at    timestamptz,
  assigned_to     uuid references public.profiles (id) on delete set null default auth.uid(),
  created_by      uuid references public.profiles (id) on delete set null default auth.uid(),
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);
create index activities_company_idx on public.activities (company_id);
create index activities_follow_up_idx on public.activities (follow_up_date) where status = 'open';

create trigger activities_updated_at
  before update on public.activities
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------
-- 10. Renewal reminders (filled by the daily reminder job in Phase 4)
-- ---------------------------------------------------------------------
create table public.renewal_reminders (
  id             uuid primary key default gen_random_uuid(),
  policy_id      uuid not null references public.policies (id) on delete cascade,
  reminder_days  int not null check (reminder_days in (90, 60, 30)),
  due_date       date not null,
  sent_at        timestamptz,
  is_done        boolean not null default false,
  created_at     timestamptz not null default now(),
  unique (policy_id, reminder_days)
);

-- ---------------------------------------------------------------------
-- 11. Documents (files themselves live in private Supabase Storage)
-- ---------------------------------------------------------------------
create table public.documents (
  id            uuid primary key default gen_random_uuid(),
  company_id    uuid not null references public.companies (id) on delete cascade,
  policy_id     uuid references public.policies (id) on delete set null,
  quotation_id  uuid references public.quotations (id) on delete set null,
  file_name     text not null,
  storage_path  text not null unique,
  file_size     bigint,
  mime_type     text,
  uploaded_by   uuid references public.profiles (id) on delete set null default auth.uid(),
  created_at    timestamptz not null default now()
);
create index documents_company_idx on public.documents (company_id);

-- ---------------------------------------------------------------------
-- 12. Audit log: who changed what, and when (admins can read it)
-- ---------------------------------------------------------------------
create table public.audit_log (
  id          bigint generated always as identity primary key,
  table_name  text not null,
  record_id   uuid,
  action      text not null check (action in ('INSERT', 'UPDATE', 'DELETE')),
  changed_by  uuid,
  changed_at  timestamptz not null default now(),
  old_data    jsonb,
  new_data    jsonb
);
create index audit_log_record_idx on public.audit_log (table_name, record_id);

create or replace function public.write_audit_log()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.audit_log (table_name, record_id, action, changed_by, old_data, new_data)
  values (
    tg_table_name,
    case when tg_op = 'DELETE' then old.id else new.id end,
    tg_op,
    auth.uid(),
    case when tg_op in ('UPDATE', 'DELETE') then to_jsonb(old) end,
    case when tg_op in ('INSERT', 'UPDATE') then to_jsonb(new) end
  );
  return null;
end;
$$;

do $$
declare t text;
begin
  foreach t in array array['companies', 'contacts', 'policies', 'policy_plans',
                           'opportunities', 'quotations', 'activities', 'documents', 'profiles']
  loop
    execute format(
      'create trigger %I after insert or update or delete on public.%I
         for each row execute function public.write_audit_log()',
      t || '_audit', t);
  end loop;
end;
$$;

-- ---------------------------------------------------------------------
-- 13. Upcoming renewals view (respects the same security rules)
-- ---------------------------------------------------------------------
create view public.upcoming_renewals
with (security_invoker = true)
as
select
  p.id              as policy_id,
  p.company_id,
  c.name            as company_name,
  c.owner_id,
  p.product_type,
  p.policy_no,
  p.insurer,
  p.end_date,
  p.annual_premium,
  p.lives_count,
  p.status,
  (p.end_date - public.my_today()) as days_to_renewal
from public.policies p
join public.companies c on c.id = p.company_id
where p.status in ('active', 'renewing');

-- =====================================================================
-- 14. ROW LEVEL SECURITY
--     Every table is locked by default; these policies open exactly
--     what each role is allowed to do.
-- =====================================================================
alter table public.org_settings      enable row level security;
alter table public.profiles          enable row level security;
alter table public.companies         enable row level security;
alter table public.contacts          enable row level security;
alter table public.policies          enable row level security;
alter table public.policy_plans      enable row level security;
alter table public.opportunities     enable row level security;
alter table public.quotations        enable row level security;
alter table public.activities        enable row level security;
alter table public.renewal_reminders enable row level security;
alter table public.documents         enable row level security;
alter table public.audit_log         enable row level security;

-- org_settings: staff read, admin edit
create policy "staff read settings" on public.org_settings
  for select to authenticated using (public.is_staff());
create policy "admin edit settings" on public.org_settings
  for update to authenticated using (public.is_admin()) with check (public.is_admin());

-- profiles: you can always see yourself; staff see the team list
create policy "read profiles" on public.profiles
  for select to authenticated using (id = auth.uid() or public.is_staff());
create policy "update own profile or admin" on public.profiles
  for update to authenticated
  using (id = auth.uid() or public.is_admin())
  with check (id = auth.uid() or public.is_admin());

-- companies
-- (These rules read owner_id straight from the row, so they also work for a
--  row that is being created in the same statement.)
create policy "view companies" on public.companies
  for select to authenticated
  using (
    public.current_user_role() in ('admin', 'viewer')
    or (public.current_user_role() = 'agent'
        and (owner_id = auth.uid() or public.agents_see_all()))
  );
create policy "create companies" on public.companies
  for insert to authenticated
  with check (
    public.is_admin()
    or (public.current_user_role() = 'agent' and owner_id = auth.uid())
  );
create policy "edit companies" on public.companies
  for update to authenticated
  using (public.is_admin() or (public.current_user_role() = 'agent' and owner_id = auth.uid()))
  with check (public.is_admin() or owner_id = auth.uid());
create policy "admin delete companies" on public.companies
  for delete to authenticated using (public.is_admin());

-- Tables that hang directly off a company
do $$
declare t text;
begin
  foreach t in array array['contacts', 'opportunities', 'quotations', 'activities', 'documents']
  loop
    execute format('create policy "view %1$s" on public.%1$I for select to authenticated
                      using (public.can_view_company(company_id))', t);
    execute format('create policy "create %1$s" on public.%1$I for insert to authenticated
                      with check (public.can_edit_company(company_id))', t);
    execute format('create policy "edit %1$s" on public.%1$I for update to authenticated
                      using (public.can_edit_company(company_id))
                      with check (public.can_edit_company(company_id))', t);
    execute format('create policy "delete %1$s" on public.%1$I for delete to authenticated
                      using (public.can_edit_company(company_id))', t);
  end loop;
end;
$$;

-- policies: same as above, but only admins may delete
create policy "view policies" on public.policies
  for select to authenticated using (public.can_view_company(company_id));
create policy "create policies" on public.policies
  for insert to authenticated with check (public.can_edit_company(company_id));
create policy "edit policies" on public.policies
  for update to authenticated
  using (public.can_edit_company(company_id))
  with check (public.can_edit_company(company_id));
create policy "admin delete policies" on public.policies
  for delete to authenticated using (public.is_admin());

-- policy_plans: follow the parent policy's company
create policy "view plans" on public.policy_plans
  for select to authenticated
  using (public.can_view_company(public.policy_company_id(policy_id)));
create policy "create plans" on public.policy_plans
  for insert to authenticated
  with check (public.can_edit_company(public.policy_company_id(policy_id)));
create policy "edit plans" on public.policy_plans
  for update to authenticated
  using (public.can_edit_company(public.policy_company_id(policy_id)))
  with check (public.can_edit_company(public.policy_company_id(policy_id)));
create policy "delete plans" on public.policy_plans
  for delete to authenticated
  using (public.can_edit_company(public.policy_company_id(policy_id)));

-- renewal_reminders: created by the system job; users can view and tick "done"
create policy "view reminders" on public.renewal_reminders
  for select to authenticated
  using (public.can_view_company(public.policy_company_id(policy_id)));
create policy "edit reminders" on public.renewal_reminders
  for update to authenticated
  using (public.can_edit_company(public.policy_company_id(policy_id)))
  with check (public.can_edit_company(public.policy_company_id(policy_id)));

-- audit_log: admins read only; nobody can edit or delete history
create policy "admin read audit" on public.audit_log
  for select to authenticated using (public.is_admin());

-- Anonymous (not logged in) visitors get nothing at all.
revoke all on all tables in schema public from anon;
revoke all on all sequences in schema public from anon;
revoke execute on all functions in schema public from public, anon;
grant execute on all functions in schema public to authenticated, service_role;
