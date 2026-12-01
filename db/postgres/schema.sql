-- ============================================================================
-- Digonto — PostgreSQL production reference schema + Row-Level Security
-- ============================================================================
-- This file mirrors shared/schema.sql (SQLite, used by the demo runtime).
-- It is a *reference implementation*: it has NOT been executed against a live
-- PostgreSQL instance in this build. See docs/testing.md for the honest status.
--
-- Design notes
--   * IDs are TEXT so the application layer can keep generating opaque ids.
--   * Timestamps are TIMESTAMPTZ; the demo stores ISO-8601 text.
--   * JSON payloads are JSONB; the demo stores JSON text.
--   * Integer 0/1 booleans are BOOLEAN here.
--   * Every tenant table has RLS enabled. The API must connect with a role that
--     does NOT have BYPASSRLS for user requests, and must run:
--         SET LOCAL app.profile_id = '<uuid>';
--         SET LOCAL app.role       = '<role>';
--         SET LOCAL app.org_id     = '<org or empty>';
--     Service jobs (seed, migrations, retention) use a separate BYPASSRLS role.
--   * Platform admin deliberately has NO blanket case/document read access.
--     Case content requires ownership, assignment, or same-organization admin.
-- ============================================================================

create extension if not exists pgcrypto;
create schema if not exists app;

-- ============================================================================
-- 1. Core identity and tenancy
-- ============================================================================

create table if not exists organizations (
  id          text primary key,
  slug        text not null unique,
  name        text not null,
  type        text not null check (type in ('nonprofit','law_firm','employer','government','platform')),
  country     text,
  plan        text not null default 'demo',
  status      text not null default 'active' check (status in ('active','suspended')),
  created_at  timestamptz not null default now()
);

create table if not exists profiles (
  id              text primary key,
  email           text not null unique,
  password_hash   text not null,
  full_name       text not null,
  role            text not null check (role in ('immigrant','professional','case_worker','recruiter','org_admin','platform_admin','demo')),
  org_id          text references organizations(id) on delete set null,
  language        text not null default 'en' check (language in ('en','bn')),
  status          text not null default 'active' check (status in ('active','invited','suspended','deleted')),
  is_demo         boolean not null default false,
  onboarding_json jsonb,
  created_at      timestamptz not null default now(),
  last_login_at   timestamptz
);
create index if not exists idx_profiles_org on profiles(org_id);

create table if not exists organization_members (
  id          text primary key,
  org_id      text not null references organizations(id) on delete cascade,
  profile_id  text not null references profiles(id) on delete cascade,
  role        text not null,
  created_at  timestamptz not null default now(),
  unique (org_id, profile_id)
);

create table if not exists sessions (
  id          text primary key,
  token_hash  text not null unique,
  profile_id  text not null references profiles(id) on delete cascade,
  created_at  timestamptz not null default now(),
  expires_at  timestamptz not null,
  revoked_at  timestamptz,
  ip          inet,
  user_agent  text
);
create index if not exists idx_sessions_profile on sessions(profile_id);

create table if not exists user_preferences (
  id                text primary key,
  profile_id        text not null unique references profiles(id) on delete cascade,
  language          text not null default 'en',
  theme             text not null default 'dark',
  timezone          text not null default 'UTC',
  ai_enabled        boolean not null default true,
  memory_enabled    boolean not null default true,
  retention_days    integer not null default 365,
  notifications_json jsonb,
  updated_at        timestamptz not null default now()
);

-- ============================================================================
-- 2. Journey, cases, tasks and documents
-- ============================================================================

create table if not exists journey_stages (
  id          text primary key,
  key         text not null unique,
  name        text not null,
  name_bn     text not null,
  description text not null,
  order_index integer not null
);

create table if not exists journeys (
  id              text primary key,
  profile_id      text not null unique references profiles(id) on delete cascade,
  stage_key       text not null,
  origin_country  text,
  target_country  text,
  target_date     date,
  progress        integer not null default 0,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

create table if not exists milestones (
  id           text primary key,
  journey_id   text not null references journeys(id) on delete cascade,
  key          text not null,
  title        text not null,
  status       text not null default 'pending' check (status in ('pending','in_progress','done','blocked')),
  target_date  date,
  completed_at timestamptz,
  order_index  integer not null default 0
);
create index if not exists idx_milestones_journey on milestones(journey_id);

create table if not exists user_goals (
  id          text primary key,
  profile_id  text not null references profiles(id) on delete cascade,
  title       text not null,
  category    text not null,
  status      text not null default 'active' check (status in ('active','done','paused','archived')),
  target_date date,
  progress    integer not null default 0,
  created_at  timestamptz not null default now()
);
create index if not exists idx_goals_profile on user_goals(profile_id);

create table if not exists immigration_cases (
  id                        text primary key,
  owner_id                  text not null references profiles(id) on delete cascade,
  org_id                    text references organizations(id) on delete set null,
  title                     text not null,
  category                  text not null,
  jurisdiction              text not null,
  reference                 text,
  status                    text not null check (status in ('NOT_STARTED','IN_PROGRESS','WAITING_FOR_DOCUMENTS','READY_FOR_REVIEW','SUBMITTED','UNDER_REVIEW','ACTION_REQUIRED','COMPLETED','ON_HOLD')),
  stage                     text,
  opened_at                 timestamptz not null default now(),
  target_date               date,
  assigned_professional_id  text references profiles(id) on delete set null,
  notes                     text,
  created_at                timestamptz not null default now(),
  updated_at                timestamptz not null default now()
);
create index if not exists idx_cases_owner on immigration_cases(owner_id);
create index if not exists idx_cases_prof on immigration_cases(assigned_professional_id);
create index if not exists idx_cases_org on immigration_cases(org_id);

create table if not exists case_assignments (
  id          text primary key,
  case_id     text not null references immigration_cases(id) on delete cascade,
  profile_id  text not null references profiles(id) on delete cascade,
  role        text not null,
  created_at  timestamptz not null default now(),
  unique (case_id, profile_id)
);

create table if not exists case_notes (
  id          text primary key,
  case_id     text not null references immigration_cases(id) on delete cascade,
  author_id   text not null references profiles(id) on delete cascade,
  body        text not null,
  visibility  text not null default 'shared' check (visibility in ('shared','internal')),
  created_at  timestamptz not null default now()
);
create index if not exists idx_case_notes_case on case_notes(case_id);

create table if not exists case_activities (
  id          text primary key,
  case_id     text not null references immigration_cases(id) on delete cascade,
  actor_id    text,
  action      text not null,
  detail      text,
  created_at  timestamptz not null default now()
);
create index if not exists idx_case_activities_case on case_activities(case_id);

create table if not exists tasks (
  id           text primary key,
  profile_id   text not null references profiles(id) on delete cascade,
  case_id      text references immigration_cases(id) on delete cascade,
  title        text not null,
  description  text,
  status       text not null default 'todo' check (status in ('todo','in_progress','done','blocked')),
  priority     text not null default 'medium' check (priority in ('low','medium','high','critical')),
  due_at       timestamptz,
  completed_at timestamptz,
  source       text not null default 'user',
  created_at   timestamptz not null default now()
);
create index if not exists idx_tasks_profile on tasks(profile_id, status);
create index if not exists idx_tasks_case on tasks(case_id);

create table if not exists documents (
  id           text primary key,
  owner_id     text not null references profiles(id) on delete cascade,
  case_id      text references immigration_cases(id) on delete set null,
  title        text not null,
  category     text not null check (category in ('identity','passport','immigration','education','employment','financial','housing','language','other')),
  file_name    text not null,
  mime_type    text not null,
  size_bytes   bigint not null,
  storage_key  text not null,
  checksum     text,
  status       text not null default 'active' check (status in ('active','needs_review','expired','archived','deleted')),
  issued_at    date,
  expires_at   date,
  is_synthetic boolean not null default false,
  uploaded_at  timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  deleted_at   timestamptz
);
create index if not exists idx_documents_owner on documents(owner_id, status);

create table if not exists document_blobs (
  document_id text primary key references documents(id) on delete cascade,
  mime        text not null,
  bytes_b64   text not null,
  size_bytes  bigint not null,
  created_at  timestamptz not null default now()
);

create table if not exists document_extractions (
  id           text primary key,
  document_id  text not null references documents(id) on delete cascade,
  field_name   text not null,
  field_value  text,
  confidence   numeric(4,3) not null default 0,
  needs_review boolean not null default true,
  reviewed_by  text references profiles(id) on delete set null,
  reviewed_at  timestamptz,
  engine       text not null default 'simulated-extractor',
  created_at   timestamptz not null default now()
);
create index if not exists idx_extractions_doc on document_extractions(document_id);

create table if not exists document_checklists (
  id          text primary key,
  case_id     text not null references immigration_cases(id) on delete cascade,
  owner_id    text not null references profiles(id) on delete cascade,
  item        text not null,
  category    text not null,
  required    boolean not null default true,
  status      text not null default 'missing' check (status in ('missing','uploaded','verified','not_applicable')),
  document_id text references documents(id) on delete set null,
  note        text,
  created_at  timestamptz not null default now()
);
create index if not exists idx_checklist_case on document_checklists(case_id);

-- ============================================================================
-- 3. Career, credentials, language, housing
-- ============================================================================

create table if not exists career_profiles (
  id              text primary key,
  profile_id      text not null unique references profiles(id) on delete cascade,
  headline        text,
  summary         text,
  target_role     text,
  target_country  text,
  years_experience integer,
  availability    text,
  updated_at      timestamptz not null default now()
);

create table if not exists employment_history (
  id          text primary key,
  profile_id  text not null references profiles(id) on delete cascade,
  employer    text not null,
  title       text not null,
  country     text,
  start_date  date,
  end_date    date,
  current     boolean not null default false,
  description text
);
create index if not exists idx_employment_profile on employment_history(profile_id);

create table if not exists education_records (
  id              text primary key,
  profile_id      text not null references profiles(id) on delete cascade,
  institution     text not null,
  qualification   text not null,
  country         text,
  graduation_year integer,
  verified        boolean not null default false
);
create index if not exists idx_education_profile on education_records(profile_id);

create table if not exists skills (
  id          text primary key,
  profile_id  text not null references profiles(id) on delete cascade,
  name        text not null,
  level       text not null default 'intermediate',
  source      text not null default 'self',
  verified    boolean not null default false
);
create index if not exists idx_skills_profile on skills(profile_id);

create table if not exists job_listings (
  id              text primary key,
  org_id          text references organizations(id) on delete set null,
  title           text not null,
  employer        text not null,
  location        text not null,
  country         text not null,
  remote          boolean not null default false,
  employment_type text not null,
  salary_min      integer,
  salary_max      integer,
  currency        text not null default 'CAD',
  description     text not null,
  requirements    text,
  source          text not null,
  is_synthetic    boolean not null default true,
  posted_at       timestamptz not null default now(),
  closes_at       timestamptz,
  status          text not null default 'open' check (status in ('open','closed','draft'))
);
create index if not exists idx_jobs_status on job_listings(status);
create index if not exists idx_jobs_org on job_listings(org_id);

create table if not exists job_applications (
  id                  text primary key,
  profile_id          text not null references profiles(id) on delete cascade,
  job_id              text not null references job_listings(id) on delete cascade,
  status              text not null check (status in ('SAVED','APPLIED','SCREENING','INTERVIEW','OFFER_RECEIVED','REJECTED','WITHDRAWN')),
  cv_version          text,
  cover_letter        text,
  match_score         integer,
  notes               text,
  shared_with_org_id  text references organizations(id) on delete set null,
  consent_at          timestamptz,
  applied_at          timestamptz,
  updated_at          timestamptz not null default now(),
  unique (profile_id, job_id)
);
create index if not exists idx_applications_profile on job_applications(profile_id);
create index if not exists idx_applications_org on job_applications(shared_with_org_id);

create table if not exists credential_evaluations (
  id              text primary key,
  profile_id      text not null references profiles(id) on delete cascade,
  credential_name text not null,
  institution     text not null,
  country         text not null,
  graduation_year integer,
  case_id         text references immigration_cases(id) on delete set null,
  body            text not null,
  status          text not null default 'NOT_STARTED' check (status in ('NOT_STARTED','IN_PROGRESS','WAITING_FOR_DOCUMENTS','SUBMITTED','UNDER_REVIEW','COMPLETED','ACTION_REQUIRED')),
  reference       text,
  checklist_json  jsonb,
  progress        integer not null default 0,
  notes           text,
  updated_at      timestamptz not null default now()
);
create index if not exists idx_credentials_profile on credential_evaluations(profile_id);

create table if not exists language_courses (
  id          text primary key,
  slug        text not null unique,
  title       text not null,
  level       text not null,
  focus       text not null,
  lessons     integer not null,
  minutes     integer not null,
  description text not null
);

create table if not exists learning_progress (
  id           text primary key,
  profile_id   text not null references profiles(id) on delete cascade,
  course_id    text not null references language_courses(id) on delete cascade,
  lesson_key   text not null,
  title        text not null,
  status       text not null default 'todo' check (status in ('todo','in_progress','done')),
  score        integer,
  minutes      integer not null default 0,
  plan_day     integer,
  completed_at timestamptz,
  updated_at   timestamptz not null default now()
);
create index if not exists idx_learning_profile on learning_progress(profile_id);

create table if not exists housing_preferences (
  id                  text primary key,
  profile_id          text not null unique references profiles(id) on delete cascade,
  city                text,
  country             text,
  budget_max          integer,
  currency            text not null default 'CAD',
  household_size      integer,
  accommodation_type  text,
  accessibility_needs text,
  move_in_by          date,
  notes               text,
  updated_at          timestamptz not null default now()
);

create table if not exists housing_listings (
  id                  text primary key,
  org_id              text references organizations(id) on delete set null,
  title               text not null,
  city                text not null,
  country             text not null,
  rent                integer not null,
  currency            text not null default 'CAD',
  bedrooms            integer not null,
  accommodation_type  text not null,
  accessibility       text,
  available_from      date,
  source              text not null,
  is_synthetic        boolean not null default true,
  landlord_demo       text,
  notes               text,
  status              text not null default 'open'
);
create index if not exists idx_housing_city on housing_listings(city);

create table if not exists saved_housing (
  id          text primary key,
  profile_id  text not null references profiles(id) on delete cascade,
  listing_id  text not null references housing_listings(id) on delete cascade,
  stage       text not null default 'saved' check (stage in ('saved','inquired','viewing_scheduled','applied','declined')),
  notes       text,
  viewing_at  timestamptz,
  created_at  timestamptz not null default now(),
  unique (profile_id, listing_id)
);

-- ============================================================================
-- 4. Knowledge, benefits, community
-- ============================================================================

create table if not exists knowledge_sources (
  id          text primary key,
  slug        text not null unique,
  name        text not null,
  publisher   text not null,
  jurisdiction text not null,
  url         text not null,
  type        text not null,
  verified_at timestamptz,
  status      text not null default 'active' check (status in ('active','stale','archived')),
  notes       text
);

create table if not exists knowledge_documents (
  id           text primary key,
  source_id    text not null references knowledge_sources(id) on delete cascade,
  slug         text not null unique,
  title        text not null,
  jurisdiction text not null,
  category     text not null,
  body         text not null,
  tags         text,
  published_at timestamptz,
  verified_at  timestamptz,
  is_official  boolean not null default true,
  search_vector tsvector generated always as (
    to_tsvector('simple', coalesce(title,'') || ' ' || coalesce(body,'') || ' ' || coalesce(tags,''))
  ) stored
);
create index if not exists idx_knowledge_source on knowledge_documents(source_id);
create index if not exists idx_knowledge_search on knowledge_documents using gin(search_vector);

create table if not exists benefit_programs (
  id           text primary key,
  slug         text not null unique,
  name         text not null,
  jurisdiction text not null,
  category     text not null,
  summary      text not null,
  criteria     text not null,
  amount_note  text,
  official_url text not null,
  source_id    text references knowledge_sources(id) on delete set null,
  verified_at  timestamptz,
  is_demo      boolean not null default true
);

create table if not exists saved_resources (
  id            text primary key,
  profile_id    text not null references profiles(id) on delete cascade,
  resource_type text not null check (resource_type in ('benefit','job','housing','event','service','knowledge')),
  resource_id   text not null,
  note          text,
  created_at    timestamptz not null default now(),
  unique (profile_id, resource_type, resource_id)
);
create index if not exists idx_saved_profile on saved_resources(profile_id);

create table if not exists nonprofit_services (
  id            text primary key,
  org_id        text references organizations(id) on delete cascade,
  name          text not null,
  category      text not null,
  description   text not null,
  languages     text,
  city          text,
  country       text,
  contact_email text,
  is_demo       boolean not null default true
);

create table if not exists referrals (
  id          text primary key,
  org_id      text references organizations(id) on delete set null,
  profile_id  text not null references profiles(id) on delete cascade,
  service_id  text references nonprofit_services(id) on delete set null,
  status      text not null default 'draft' check (status in ('draft','awaiting_approval','sent','accepted','declined','completed')),
  note        text,
  created_by  text references profiles(id) on delete set null,
  approved_by text references profiles(id) on delete set null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index if not exists idx_referrals_profile on referrals(profile_id);
create index if not exists idx_referrals_org on referrals(org_id);

create table if not exists community_events (
  id               text primary key,
  org_id           text references organizations(id) on delete set null,
  title            text not null,
  description      text not null,
  starts_at        timestamptz not null,
  city             text,
  country          text,
  format           text not null default 'in_person',
  capacity         integer,
  registered       integer not null default 0,
  is_demo          boolean not null default true,
  moderation_status text not null default 'approved' check (moderation_status in ('pending','approved','removed'))
);

-- ============================================================================
-- 5. Agents, memory, workflows, approvals, audit
-- ============================================================================

create table if not exists ai_agents (
  id          text primary key,
  slug        text not null unique,
  name        text not null,
  role        text not null,
  scope       text not null,
  tools_json  jsonb not null,
  escalation  text not null,
  enabled     boolean not null default true,
  version     text not null default '1.0.0'
);

create table if not exists ai_conversations (
  id          text primary key,
  profile_id  text not null references profiles(id) on delete cascade,
  title       text not null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  cleared_at  timestamptz,
  retention   text not null default 'standard'
);
create index if not exists idx_conversations_profile on ai_conversations(profile_id);

create table if not exists ai_messages (
  id              text primary key,
  conversation_id text not null references ai_conversations(id) on delete cascade,
  role            text not null check (role in ('user','assistant','system')),
  content         text not null,
  agent_slug      text,
  sources_json    jsonb,
  context_json    jsonb,
  confidence      numeric(4,3),
  approval_id     text,
  is_simulated    boolean not null default true,
  created_at      timestamptz not null default now()
);
create index if not exists idx_messages_conversation on ai_messages(conversation_id, created_at);

create table if not exists agent_executions (
  id              text primary key,
  agent_slug      text not null,
  conversation_id text,
  profile_id      text not null references profiles(id) on delete cascade,
  intent          text not null,
  steps_json      jsonb not null,
  status          text not null check (status in ('completed','blocked','awaiting_approval','failed')),
  output_summary  text,
  latency_ms      integer not null default 0,
  approval_id     text,
  created_at      timestamptz not null default now()
);
create index if not exists idx_agent_exec_profile on agent_executions(profile_id);

create table if not exists memory_records (
  id          text primary key,
  profile_id  text not null references profiles(id) on delete cascade,
  org_id      text,
  type        text not null,
  key         text not null,
  value       text not null,
  source      text not null,
  confidence  numeric(4,3) not null default 1,
  retention   text not null default 'standard',
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  deleted_at  timestamptz
);
create index if not exists idx_memory_profile on memory_records(profile_id, type);

create table if not exists workflows (
  id                text primary key,
  slug              text not null unique,
  name              text not null,
  description       text not null,
  trigger_type      text not null,
  trigger_config    jsonb,
  steps_json        jsonb not null,
  enabled           boolean not null default true,
  requires_approval boolean not null default true,
  org_id            text,
  created_at        timestamptz not null default now()
);

create table if not exists workflow_executions (
  id            text primary key,
  workflow_id   text not null references workflows(id) on delete cascade,
  profile_id    text not null references profiles(id) on delete cascade,
  status        text not null check (status in ('queued','running','awaiting_approval','completed','failed','cancelled')),
  current_step  integer not null default 0,
  steps_json    jsonb not null,
  trigger_note  text,
  started_at    timestamptz not null default now(),
  finished_at   timestamptz,
  error         text,
  approval_id   text
);
create index if not exists idx_wf_exec_profile on workflow_executions(profile_id);

create table if not exists approval_requests (
  id            text primary key,
  profile_id    text not null references profiles(id) on delete cascade,
  org_id        text,
  action_type   text not null,
  target_type   text not null,
  target_id     text,
  summary       text not null,
  payload_json  jsonb,
  risk          text not null default 'medium' check (risk in ('low','medium','high')),
  status        text not null default 'pending' check (status in ('pending','approved','rejected','expired')),
  requested_by  text,
  decided_by    text references profiles(id) on delete set null,
  decided_at    timestamptz,
  decision_note text,
  created_at    timestamptz not null default now()
);
create index if not exists idx_approvals_profile on approval_requests(profile_id, status);

create table if not exists notifications (
  id          text primary key,
  profile_id  text not null references profiles(id) on delete cascade,
  type        text not null,
  title       text not null,
  body        text,
  href        text,
  severity    text not null default 'info' check (severity in ('info','success','warning','critical')),
  read_at     timestamptz,
  created_at  timestamptz not null default now()
);
create index if not exists idx_notifications_profile on notifications(profile_id, read_at);

create table if not exists audit_logs (
  id            text primary key,
  actor_id      text,
  actor_role    text,
  org_id        text,
  action        text not null,
  entity_type   text not null,
  entity_id     text,
  metadata_json jsonb,
  ip            inet,
  user_agent    text,
  created_at    timestamptz not null default now()
);
create index if not exists idx_audit_created on audit_logs(created_at);
create index if not exists idx_audit_action on audit_logs(action);
create index if not exists idx_audit_actor on audit_logs(actor_id);

-- ============================================================================
-- 6. Session helpers
-- ============================================================================

create or replace function app.profile_id() returns text
language sql stable as $$
  select nullif(current_setting('app.profile_id', true), '')
$$;

create or replace function app.role() returns text
language sql stable as $$
  select coalesce(nullif(current_setting('app.role', true), ''), 'anonymous')
$$;

create or replace function app.org_id() returns text
language sql stable as $$
  select nullif(current_setting('app.org_id', true), '')
$$;

create or replace function app.is_platform_admin() returns boolean
language sql stable as $$
  select app.role() = 'platform_admin'
$$;

create or replace function app.is_org_admin() returns boolean
language sql stable as $$
  select app.role() = 'org_admin' and app.org_id() is not null
$$;

create or replace function app.is_authenticated() returns boolean
language sql stable as $$
  select app.profile_id() is not null
$$;

-- SECURITY DEFINER avoids recursive RLS evaluation on immigration_cases.
create or replace function app.can_read_case(p_case_id text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1
    from immigration_cases c
    where c.id = p_case_id
      and (
        c.owner_id = app.profile_id()
        or c.assigned_professional_id = app.profile_id()
        or exists (
          select 1 from case_assignments ca
          where ca.case_id = c.id and ca.profile_id = app.profile_id()
        )
        or (app.is_org_admin() and c.org_id = app.org_id())
      )
  )
$$;

create or replace function app.can_read_document(p_document_id text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1
    from documents d
    where d.id = p_document_id
      and d.deleted_at is null
      and (
        d.owner_id = app.profile_id()
        or (d.case_id is not null and app.can_read_case(d.case_id))
      )
  )
$$;

-- ============================================================================
-- 7. Row-Level Security
-- ============================================================================

alter table organizations          enable row level security;
alter table profiles               enable row level security;
alter table organization_members   enable row level security;
alter table sessions               enable row level security;
alter table user_preferences       enable row level security;
alter table journeys               enable row level security;
alter table milestones             enable row level security;
alter table user_goals             enable row level security;
alter table immigration_cases      enable row level security;
alter table case_assignments       enable row level security;
alter table case_notes             enable row level security;
alter table case_activities        enable row level security;
alter table tasks                  enable row level security;
alter table documents              enable row level security;
alter table document_blobs         enable row level security;
alter table document_extractions   enable row level security;
alter table document_checklists    enable row level security;
alter table career_profiles        enable row level security;
alter table employment_history     enable row level security;
alter table education_records      enable row level security;
alter table skills                 enable row level security;
alter table job_listings           enable row level security;
alter table job_applications       enable row level security;
alter table credential_evaluations enable row level security;
alter table learning_progress      enable row level security;
alter table housing_preferences    enable row level security;
alter table housing_listings       enable row level security;
alter table saved_housing          enable row level security;
alter table knowledge_sources      enable row level security;
alter table knowledge_documents    enable row level security;
alter table benefit_programs       enable row level security;
alter table saved_resources        enable row level security;
alter table nonprofit_services     enable row level security;
alter table referrals              enable row level security;
alter table community_events       enable row level security;
alter table ai_agents              enable row level security;
alter table ai_conversations       enable row level security;
alter table ai_messages            enable row level security;
alter table agent_executions       enable row level security;
alter table memory_records         enable row level security;
alter table workflows              enable row level security;
alter table workflow_executions    enable row level security;
alter table approval_requests      enable row level security;
alter table notifications          enable row level security;
alter table audit_logs             enable row level security;

-- --- Identity ---------------------------------------------------------------
create policy profiles_select on profiles for select using (
  id = app.profile_id()
  or app.is_platform_admin()
  or (org_id is not null and org_id = app.org_id())
);
create policy profiles_update_self on profiles for update using (
  id = app.profile_id() or app.is_platform_admin()
) with check (
  id = app.profile_id() or app.is_platform_admin()
);

create policy organizations_select on organizations for select using (
  app.is_platform_admin() or id = app.org_id()
);
create policy organization_members_select on organization_members for select using (
  app.is_platform_admin() or org_id = app.org_id() or profile_id = app.profile_id()
);

create policy sessions_select_self on sessions for select using (
  profile_id = app.profile_id() or app.is_platform_admin()
);

create policy preferences_owner on user_preferences for all using (
  profile_id = app.profile_id() or app.is_platform_admin()
) with check (
  profile_id = app.profile_id() or app.is_platform_admin()
);

-- --- Journey ----------------------------------------------------------------
create policy journeys_owner on journeys for all using (
  profile_id = app.profile_id() or app.is_platform_admin()
) with check (
  profile_id = app.profile_id() or app.is_platform_admin()
);
create policy milestones_via_journey on milestones for all using (
  exists (select 1 from journeys j where j.id = milestones.journey_id and j.profile_id = app.profile_id())
  or app.is_platform_admin()
) with check (
  exists (select 1 from journeys j where j.id = milestones.journey_id and j.profile_id = app.profile_id())
  or app.is_platform_admin()
);
create policy goals_owner on user_goals for all using (
  profile_id = app.profile_id() or app.is_platform_admin()
) with check (
  profile_id = app.profile_id() or app.is_platform_admin()
);

-- --- Cases ------------------------------------------------------------------
-- Platform admin has NO blanket case read. This is intentional and audited.
create policy cases_select on immigration_cases for select using (
  app.can_read_case(id)
);
create policy cases_insert on immigration_cases for insert with check (
  owner_id = app.profile_id()
);
create policy cases_update on immigration_cases for update using (
  owner_id = app.profile_id()
  or assigned_professional_id = app.profile_id()
  or (app.is_org_admin() and org_id = app.org_id())
) with check (
  owner_id = app.profile_id()
  or assigned_professional_id = app.profile_id()
  or (app.is_org_admin() and org_id = app.org_id())
);

create policy assignments_select on case_assignments for select using (
  profile_id = app.profile_id() or app.can_read_case(case_id)
);
create policy assignments_manage on case_assignments for all using (
  app.is_org_admin()
  and exists (select 1 from immigration_cases c where c.id = case_assignments.case_id and c.org_id = app.org_id())
) with check (
  app.is_org_admin()
  and exists (select 1 from immigration_cases c where c.id = case_assignments.case_id and c.org_id = app.org_id())
);

create policy case_notes_select on case_notes for select using (
  app.can_read_case(case_id)
  and (visibility = 'shared' or app.role() not in ('immigrant','demo'))
);
create policy case_notes_insert on case_notes for insert with check (
  app.can_read_case(case_id)
  and author_id = app.profile_id()
  and (visibility = 'shared' or app.role() not in ('immigrant','demo'))
);
create policy case_activities_select on case_activities for select using (
  app.can_read_case(case_id)
);

create policy tasks_owner on tasks for all using (
  profile_id = app.profile_id()
  or (case_id is not null and app.can_read_case(case_id))
) with check (
  profile_id = app.profile_id()
  or (case_id is not null and app.can_read_case(case_id))
);

-- --- Documents --------------------------------------------------------------
create policy documents_select on documents for select using (
  app.can_read_document(id)
);
create policy documents_insert on documents for insert with check (
  owner_id = app.profile_id()
  and (case_id is null or app.can_read_case(case_id))
);
create policy documents_update on documents for update using (
  owner_id = app.profile_id()
) with check (
  owner_id = app.profile_id()
);
create policy documents_delete on documents for delete using (
  owner_id = app.profile_id()
);

create policy document_blobs_select on document_blobs for select using (
  app.can_read_document(document_id)
);
create policy document_blobs_write on document_blobs for all using (
  exists (select 1 from documents d where d.id = document_blobs.document_id and d.owner_id = app.profile_id())
) with check (
  exists (select 1 from documents d where d.id = document_blobs.document_id and d.owner_id = app.profile_id())
);

create policy extractions_select on document_extractions for select using (
  app.can_read_document(document_id)
);
create policy extractions_write on document_extractions for all using (
  exists (select 1 from documents d where d.id = document_extractions.document_id and d.owner_id = app.profile_id())
) with check (
  exists (select 1 from documents d where d.id = document_extractions.document_id and d.owner_id = app.profile_id())
);

create policy checklists_select on document_checklists for select using (
  app.can_read_case(case_id)
);
create policy checklists_write on document_checklists for all using (
  app.can_read_case(case_id)
) with check (
  app.can_read_case(case_id)
);

-- --- Career and growth ------------------------------------------------------
create policy career_owner on career_profiles for all using (
  profile_id = app.profile_id() or app.is_platform_admin()
) with check (
  profile_id = app.profile_id() or app.is_platform_admin()
);
create policy employment_owner on employment_history for all using (
  profile_id = app.profile_id() or app.is_platform_admin()
) with check (
  profile_id = app.profile_id() or app.is_platform_admin()
);
create policy education_owner on education_records for all using (
  profile_id = app.profile_id() or app.is_platform_admin()
) with check (
  profile_id = app.profile_id() or app.is_platform_admin()
);
create policy skills_owner on skills for all using (
  profile_id = app.profile_id() or app.is_platform_admin()
) with check (
  profile_id = app.profile_id() or app.is_platform_admin()
);
create policy credentials_owner on credential_evaluations for all using (
  profile_id = app.profile_id() or app.is_platform_admin()
) with check (
  profile_id = app.profile_id() or app.is_platform_admin()
);
create policy learning_owner on learning_progress for all using (
  profile_id = app.profile_id() or app.is_platform_admin()
) with check (
  profile_id = app.profile_id() or app.is_platform_admin()
);
create policy housing_prefs_owner on housing_preferences for all using (
  profile_id = app.profile_id() or app.is_platform_admin()
) with check (
  profile_id = app.profile_id() or app.is_platform_admin()
);
create policy saved_housing_owner on saved_housing for all using (
  profile_id = app.profile_id() or app.is_platform_admin()
) with check (
  profile_id = app.profile_id() or app.is_platform_admin()
);

-- --- Public catalogues (read for authenticated, write for platform/owner org)
create policy job_listings_read on job_listings for select using (
  app.is_authenticated()
);
create policy job_listings_write on job_listings for all using (
  app.is_platform_admin() or (app.is_org_admin() and org_id = app.org_id())
) with check (
  app.is_platform_admin() or (app.is_org_admin() and org_id = app.org_id())
);

create policy applications_read on job_applications for select using (
  profile_id = app.profile_id()
  or (shared_with_org_id is not null and shared_with_org_id = app.org_id() and consent_at is not null)
);
create policy applications_owner_write on job_applications for all using (
  profile_id = app.profile_id()
) with check (
  profile_id = app.profile_id()
);
create policy applications_recruiter_update on job_applications for update using (
  shared_with_org_id is not null and shared_with_org_id = app.org_id() and consent_at is not null
) with check (
  shared_with_org_id is not null and shared_with_org_id = app.org_id() and consent_at is not null
);

create policy housing_listings_read on housing_listings for select using (
  app.is_authenticated()
);
create policy housing_listings_write on housing_listings for all using (
  app.is_platform_admin() or (app.is_org_admin() and org_id = app.org_id())
) with check (
  app.is_platform_admin() or (app.is_org_admin() and org_id = app.org_id())
);

-- --- Knowledge and benefits -------------------------------------------------
create policy knowledge_sources_read on knowledge_sources for select using (
  app.is_authenticated()
);
create policy knowledge_sources_write on knowledge_sources for all using (
  app.is_platform_admin()
) with check (
  app.is_platform_admin()
);
create policy knowledge_documents_read on knowledge_documents for select using (
  app.is_authenticated()
);
create policy knowledge_documents_write on knowledge_documents for all using (
  app.is_platform_admin()
) with check (
  app.is_platform_admin()
);
create policy benefits_read on benefit_programs for select using (
  app.is_authenticated()
);
create policy benefits_write on benefit_programs for all using (
  app.is_platform_admin()
) with check (
  app.is_platform_admin()
);
create policy saved_resources_owner on saved_resources for all using (
  profile_id = app.profile_id() or app.is_platform_admin()
) with check (
  profile_id = app.profile_id() or app.is_platform_admin()
);
create policy services_read on nonprofit_services for select using (
  app.is_authenticated()
);
create policy services_write on nonprofit_services for all using (
  app.is_platform_admin() or (app.is_org_admin() and org_id = app.org_id())
) with check (
  app.is_platform_admin() or (app.is_org_admin() and org_id = app.org_id())
);
create policy events_read on community_events for select using (
  app.is_authenticated() and moderation_status = 'approved'
);
create policy events_write on community_events for all using (
  app.is_platform_admin() or (app.is_org_admin() and org_id = app.org_id())
) with check (
  app.is_platform_admin() or (app.is_org_admin() and org_id = app.org_id())
);

create policy referrals_read on referrals for select using (
  profile_id = app.profile_id()
  or (app.org_id() is not null and org_id = app.org_id() and app.role() in ('case_worker','org_admin'))
  or app.is_platform_admin()
);
create policy referrals_write on referrals for all using (
  profile_id = app.profile_id()
  or (org_id = app.org_id() and app.role() in ('case_worker','org_admin'))
) with check (
  profile_id = app.profile_id()
  or (org_id = app.org_id() and app.role() in ('case_worker','org_admin'))
);

-- --- Agents, conversations and memory --------------------------------------
create policy agents_read on ai_agents for select using (
  app.is_authenticated()
);
create policy agents_write on ai_agents for all using (
  app.is_platform_admin()
) with check (
  app.is_platform_admin()
);

create policy conversations_owner on ai_conversations for all using (
  profile_id = app.profile_id() or app.is_platform_admin()
) with check (
  profile_id = app.profile_id() or app.is_platform_admin()
);
create policy messages_via_conversation on ai_messages for all using (
  exists (select 1 from ai_conversations c where c.id = ai_messages.conversation_id and c.profile_id = app.profile_id())
  or app.is_platform_admin()
) with check (
  exists (select 1 from ai_conversations c where c.id = ai_messages.conversation_id and c.profile_id = app.profile_id())
  or app.is_platform_admin()
);
create policy executions_owner on agent_executions for all using (
  profile_id = app.profile_id() or app.is_platform_admin()
) with check (
  profile_id = app.profile_id() or app.is_platform_admin()
);
create policy memory_owner on memory_records for all using (
  profile_id = app.profile_id() or app.is_platform_admin()
) with check (
  profile_id = app.profile_id() or app.is_platform_admin()
);

-- --- Workflows and approvals ------------------------------------------------
create policy workflows_read on workflows for select using (
  app.is_authenticated()
);
create policy workflows_write on workflows for all using (
  app.is_platform_admin()
) with check (
  app.is_platform_admin()
);
create policy executions_wf_owner on workflow_executions for all using (
  profile_id = app.profile_id() or app.is_platform_admin()
) with check (
  profile_id = app.profile_id() or app.is_platform_admin()
);

create policy approvals_read on approval_requests for select using (
  profile_id = app.profile_id()
  or (app.is_org_admin() and org_id = app.org_id())
  or app.is_platform_admin()
);
create policy approvals_owner_decide on approval_requests for update using (
  profile_id = app.profile_id()
  or (app.is_org_admin() and org_id = app.org_id())
  or app.is_platform_admin()
) with check (
  status in ('approved','rejected','expired')
);
create policy approvals_insert on approval_requests for insert with check (
  profile_id = app.profile_id()
);

create policy notifications_owner on notifications for all using (
  profile_id = app.profile_id() or app.is_platform_admin()
) with check (
  profile_id = app.profile_id() or app.is_platform_admin()
);

-- --- Audit ------------------------------------------------------------------
-- Audit rows are written by the service role (which bypasses RLS) or by the
-- application role for its own actions. Reads are limited to the actor, their
-- organization admin, or the platform admin. The anonymous /audit/public route
-- in the demo build is demo-only and must not be exposed in production.
create policy audit_select on audit_logs for select using (
  actor_id = app.profile_id()
  or (app.is_org_admin() and org_id = app.org_id())
  or app.is_platform_admin()
);
create policy audit_insert on audit_logs for insert with check (
  actor_id = app.profile_id() or app.is_platform_admin()
);

-- ============================================================================
-- 8. Notes for operators
-- ============================================================================
-- * Set `app.profile_id`, `app.role` and `app.org_id` on every request
--   transaction. Never trust a role supplied in the request body.
-- * Run migrations and seeding as a separate role with BYPASSRLS.
-- * The demo's in-memory SQLite runtime does not use these policies; the same
--   authorization rules are enforced in shared/auth.ts and shared/api.ts.
-- * This file has not been executed against a live PostgreSQL instance in this
--   build. Treat it as a reviewed reference, not a certified deployment.
