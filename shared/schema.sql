-- Digonto — canonical SQLite schema (runtime: node:sqlite on server, sql.js in browser demo)
-- Mirrors db/postgres/schema.sql. Every table carries owner/org scope for authorization.

PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS organizations (
  id TEXT PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('nonprofit','law_firm','employer','government','platform')),
  country TEXT,
  plan TEXT NOT NULL DEFAULT 'demo',
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','suspended')),
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS profiles (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  full_name TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('immigrant','professional','case_worker','recruiter','org_admin','platform_admin','demo')),
  org_id TEXT REFERENCES organizations(id) ON DELETE SET NULL,
  language TEXT NOT NULL DEFAULT 'en' CHECK (language IN ('en','bn')),
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','invited','suspended','deleted')),
  is_demo INTEGER NOT NULL DEFAULT 0,
  onboarding_json TEXT,
  created_at TEXT NOT NULL,
  last_login_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_profiles_org ON profiles(org_id);

CREATE TABLE IF NOT EXISTS organization_members (
  id TEXT PRIMARY KEY,
  org_id TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  profile_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  role TEXT NOT NULL,
  created_at TEXT NOT NULL,
  UNIQUE (org_id, profile_id)
);

CREATE TABLE IF NOT EXISTS sessions (
  id TEXT PRIMARY KEY,
  token_hash TEXT NOT NULL UNIQUE,
  profile_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  revoked_at TEXT,
  ip TEXT,
  user_agent TEXT
);
CREATE INDEX IF NOT EXISTS idx_sessions_profile ON sessions(profile_id);

CREATE TABLE IF NOT EXISTS user_preferences (
  id TEXT PRIMARY KEY,
  profile_id TEXT NOT NULL UNIQUE REFERENCES profiles(id) ON DELETE CASCADE,
  language TEXT NOT NULL DEFAULT 'en',
  theme TEXT NOT NULL DEFAULT 'dark',
  timezone TEXT NOT NULL DEFAULT 'UTC',
  ai_enabled INTEGER NOT NULL DEFAULT 1,
  memory_enabled INTEGER NOT NULL DEFAULT 1,
  retention_days INTEGER NOT NULL DEFAULT 365,
  notifications_json TEXT,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS journey_stages (
  id TEXT PRIMARY KEY,
  key TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  name_bn TEXT NOT NULL,
  description TEXT NOT NULL,
  order_index INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS journeys (
  id TEXT PRIMARY KEY,
  profile_id TEXT NOT NULL UNIQUE REFERENCES profiles(id) ON DELETE CASCADE,
  stage_key TEXT NOT NULL,
  origin_country TEXT,
  target_country TEXT,
  target_date TEXT,
  progress INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS milestones (
  id TEXT PRIMARY KEY,
  journey_id TEXT NOT NULL REFERENCES journeys(id) ON DELETE CASCADE,
  key TEXT NOT NULL,
  title TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','in_progress','done','blocked')),
  target_date TEXT,
  completed_at TEXT,
  order_index INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_milestones_journey ON milestones(journey_id);

CREATE TABLE IF NOT EXISTS user_goals (
  id TEXT PRIMARY KEY,
  profile_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  category TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','done','paused','archived')),
  target_date TEXT,
  progress INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_goals_profile ON user_goals(profile_id);

CREATE TABLE IF NOT EXISTS immigration_cases (
  id TEXT PRIMARY KEY,
  owner_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  org_id TEXT REFERENCES organizations(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  category TEXT NOT NULL,
  jurisdiction TEXT NOT NULL,
  reference TEXT,
  status TEXT NOT NULL CHECK (status IN ('NOT_STARTED','IN_PROGRESS','WAITING_FOR_DOCUMENTS','READY_FOR_REVIEW','SUBMITTED','UNDER_REVIEW','ACTION_REQUIRED','COMPLETED','ON_HOLD')),
  stage TEXT,
  opened_at TEXT NOT NULL,
  target_date TEXT,
  assigned_professional_id TEXT REFERENCES profiles(id) ON DELETE SET NULL,
  notes TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_cases_owner ON immigration_cases(owner_id);
CREATE INDEX IF NOT EXISTS idx_cases_prof ON immigration_cases(assigned_professional_id);

CREATE TABLE IF NOT EXISTS case_assignments (
  id TEXT PRIMARY KEY,
  case_id TEXT NOT NULL REFERENCES immigration_cases(id) ON DELETE CASCADE,
  profile_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  role TEXT NOT NULL,
  created_at TEXT NOT NULL,
  UNIQUE (case_id, profile_id)
);

CREATE TABLE IF NOT EXISTS case_notes (
  id TEXT PRIMARY KEY,
  case_id TEXT NOT NULL REFERENCES immigration_cases(id) ON DELETE CASCADE,
  author_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  body TEXT NOT NULL,
  visibility TEXT NOT NULL DEFAULT 'shared' CHECK (visibility IN ('shared','internal')),
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_case_notes_case ON case_notes(case_id);

CREATE TABLE IF NOT EXISTS case_activities (
  id TEXT PRIMARY KEY,
  case_id TEXT NOT NULL REFERENCES immigration_cases(id) ON DELETE CASCADE,
  actor_id TEXT,
  action TEXT NOT NULL,
  detail TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_case_activities_case ON case_activities(case_id);

CREATE TABLE IF NOT EXISTS tasks (
  id TEXT PRIMARY KEY,
  profile_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  case_id TEXT REFERENCES immigration_cases(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT,
  status TEXT NOT NULL DEFAULT 'todo' CHECK (status IN ('todo','in_progress','done','blocked')),
  priority TEXT NOT NULL DEFAULT 'medium' CHECK (priority IN ('low','medium','high','critical')),
  due_at TEXT,
  completed_at TEXT,
  source TEXT NOT NULL DEFAULT 'user',
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_tasks_profile ON tasks(profile_id, status);
CREATE INDEX IF NOT EXISTS idx_tasks_case ON tasks(case_id);

CREATE TABLE IF NOT EXISTS documents (
  id TEXT PRIMARY KEY,
  owner_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  case_id TEXT REFERENCES immigration_cases(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  category TEXT NOT NULL CHECK (category IN ('identity','passport','immigration','education','employment','financial','housing','language','other')),
  file_name TEXT NOT NULL,
  mime_type TEXT NOT NULL,
  size_bytes INTEGER NOT NULL,
  storage_key TEXT NOT NULL,
  checksum TEXT,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','needs_review','expired','archived','deleted')),
  issued_at TEXT,
  expires_at TEXT,
  is_synthetic INTEGER NOT NULL DEFAULT 0,
  uploaded_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_documents_owner ON documents(owner_id, status);

CREATE TABLE IF NOT EXISTS document_blobs (
  document_id TEXT PRIMARY KEY REFERENCES documents(id) ON DELETE CASCADE,
  mime TEXT NOT NULL,
  bytes_b64 TEXT NOT NULL,
  size_bytes INTEGER NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS document_extractions (
  id TEXT PRIMARY KEY,
  document_id TEXT NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
  field_name TEXT NOT NULL,
  field_value TEXT,
  confidence REAL NOT NULL DEFAULT 0,
  needs_review INTEGER NOT NULL DEFAULT 1,
  reviewed_by TEXT REFERENCES profiles(id) ON DELETE SET NULL,
  reviewed_at TEXT,
  engine TEXT NOT NULL DEFAULT 'simulated-extractor',
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_extractions_doc ON document_extractions(document_id);

CREATE TABLE IF NOT EXISTS document_checklists (
  id TEXT PRIMARY KEY,
  case_id TEXT NOT NULL REFERENCES immigration_cases(id) ON DELETE CASCADE,
  owner_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  item TEXT NOT NULL,
  category TEXT NOT NULL,
  required INTEGER NOT NULL DEFAULT 1,
  status TEXT NOT NULL DEFAULT 'missing' CHECK (status IN ('missing','uploaded','verified','not_applicable')),
  document_id TEXT REFERENCES documents(id) ON DELETE SET NULL,
  note TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_checklist_case ON document_checklists(case_id);

CREATE TABLE IF NOT EXISTS career_profiles (
  id TEXT PRIMARY KEY,
  profile_id TEXT NOT NULL UNIQUE REFERENCES profiles(id) ON DELETE CASCADE,
  headline TEXT,
  summary TEXT,
  target_role TEXT,
  target_country TEXT,
  years_experience INTEGER,
  availability TEXT,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS employment_history (
  id TEXT PRIMARY KEY,
  profile_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  employer TEXT NOT NULL,
  title TEXT NOT NULL,
  country TEXT,
  start_date TEXT,
  end_date TEXT,
  current INTEGER NOT NULL DEFAULT 0,
  description TEXT
);
CREATE INDEX IF NOT EXISTS idx_employment_profile ON employment_history(profile_id);

CREATE TABLE IF NOT EXISTS education_records (
  id TEXT PRIMARY KEY,
  profile_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  institution TEXT NOT NULL,
  qualification TEXT NOT NULL,
  country TEXT,
  graduation_year INTEGER,
  verified INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_education_profile ON education_records(profile_id);

CREATE TABLE IF NOT EXISTS skills (
  id TEXT PRIMARY KEY,
  profile_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  level TEXT NOT NULL DEFAULT 'intermediate',
  source TEXT NOT NULL DEFAULT 'self',
  verified INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_skills_profile ON skills(profile_id);

CREATE TABLE IF NOT EXISTS job_listings (
  id TEXT PRIMARY KEY,
  org_id TEXT REFERENCES organizations(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  employer TEXT NOT NULL,
  location TEXT NOT NULL,
  country TEXT NOT NULL,
  remote INTEGER NOT NULL DEFAULT 0,
  employment_type TEXT NOT NULL,
  salary_min INTEGER,
  salary_max INTEGER,
  currency TEXT NOT NULL DEFAULT 'CAD',
  description TEXT NOT NULL,
  requirements TEXT,
  source TEXT NOT NULL,
  is_synthetic INTEGER NOT NULL DEFAULT 1,
  posted_at TEXT NOT NULL,
  closes_at TEXT,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open','closed','draft'))
);
CREATE INDEX IF NOT EXISTS idx_jobs_status ON job_listings(status);

CREATE TABLE IF NOT EXISTS job_applications (
  id TEXT PRIMARY KEY,
  profile_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  job_id TEXT NOT NULL REFERENCES job_listings(id) ON DELETE CASCADE,
  status TEXT NOT NULL CHECK (status IN ('SAVED','APPLIED','SCREENING','INTERVIEW','OFFER_RECEIVED','REJECTED','WITHDRAWN')),
  cv_version TEXT,
  cover_letter TEXT,
  match_score INTEGER,
  notes TEXT,
  shared_with_org_id TEXT REFERENCES organizations(id) ON DELETE SET NULL,
  consent_at TEXT,
  applied_at TEXT,
  updated_at TEXT NOT NULL,
  UNIQUE (profile_id, job_id)
);
CREATE INDEX IF NOT EXISTS idx_applications_profile ON job_applications(profile_id);

CREATE TABLE IF NOT EXISTS credential_evaluations (
  id TEXT PRIMARY KEY,
  profile_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  credential_name TEXT NOT NULL,
  institution TEXT NOT NULL,
  country TEXT NOT NULL,
  graduation_year INTEGER,
  case_id TEXT REFERENCES immigration_cases(id) ON DELETE SET NULL,
  body TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'NOT_STARTED' CHECK (status IN ('NOT_STARTED','IN_PROGRESS','WAITING_FOR_DOCUMENTS','SUBMITTED','UNDER_REVIEW','COMPLETED','ACTION_REQUIRED')),
  reference TEXT,
  checklist_json TEXT,
  progress INTEGER NOT NULL DEFAULT 0,
  notes TEXT,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_credentials_profile ON credential_evaluations(profile_id);

CREATE TABLE IF NOT EXISTS language_courses (
  id TEXT PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  level TEXT NOT NULL,
  focus TEXT NOT NULL,
  lessons INTEGER NOT NULL,
  minutes INTEGER NOT NULL,
  description TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS learning_progress (
  id TEXT PRIMARY KEY,
  profile_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  course_id TEXT NOT NULL REFERENCES language_courses(id) ON DELETE CASCADE,
  lesson_key TEXT NOT NULL,
  title TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'todo' CHECK (status IN ('todo','in_progress','done')),
  score INTEGER,
  minutes INTEGER NOT NULL DEFAULT 0,
  plan_day INTEGER,
  completed_at TEXT,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_learning_profile ON learning_progress(profile_id);

CREATE TABLE IF NOT EXISTS housing_preferences (
  id TEXT PRIMARY KEY,
  profile_id TEXT NOT NULL UNIQUE REFERENCES profiles(id) ON DELETE CASCADE,
  city TEXT,
  country TEXT,
  budget_max INTEGER,
  currency TEXT NOT NULL DEFAULT 'CAD',
  household_size INTEGER,
  accommodation_type TEXT,
  accessibility_needs TEXT,
  move_in_by TEXT,
  notes TEXT,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS housing_listings (
  id TEXT PRIMARY KEY,
  org_id TEXT REFERENCES organizations(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  city TEXT NOT NULL,
  country TEXT NOT NULL,
  rent INTEGER NOT NULL,
  currency TEXT NOT NULL DEFAULT 'CAD',
  bedrooms INTEGER NOT NULL,
  accommodation_type TEXT NOT NULL,
  accessibility TEXT,
  available_from TEXT,
  source TEXT NOT NULL,
  is_synthetic INTEGER NOT NULL DEFAULT 1,
  landlord_demo TEXT,
  notes TEXT,
  status TEXT NOT NULL DEFAULT 'open'
);
CREATE INDEX IF NOT EXISTS idx_housing_city ON housing_listings(city);

CREATE TABLE IF NOT EXISTS saved_housing (
  id TEXT PRIMARY KEY,
  profile_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  listing_id TEXT NOT NULL REFERENCES housing_listings(id) ON DELETE CASCADE,
  stage TEXT NOT NULL DEFAULT 'saved' CHECK (stage IN ('saved','inquired','viewing_scheduled','applied','declined')),
  notes TEXT,
  viewing_at TEXT,
  created_at TEXT NOT NULL,
  UNIQUE (profile_id, listing_id)
);

CREATE TABLE IF NOT EXISTS knowledge_sources (
  id TEXT PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  publisher TEXT NOT NULL,
  jurisdiction TEXT NOT NULL,
  url TEXT NOT NULL,
  type TEXT NOT NULL,
  verified_at TEXT,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','stale','archived')),
  notes TEXT
);

CREATE TABLE IF NOT EXISTS knowledge_documents (
  id TEXT PRIMARY KEY,
  source_id TEXT NOT NULL REFERENCES knowledge_sources(id) ON DELETE CASCADE,
  slug TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  jurisdiction TEXT NOT NULL,
  category TEXT NOT NULL,
  body TEXT NOT NULL,
  tags TEXT,
  published_at TEXT,
  verified_at TEXT,
  is_official INTEGER NOT NULL DEFAULT 1
);
CREATE INDEX IF NOT EXISTS idx_knowledge_source ON knowledge_documents(source_id);

CREATE VIRTUAL TABLE IF NOT EXISTS knowledge_fts USING fts5(
  doc_id UNINDEXED, title, body, tags, tokenize = 'unicode61'
);

CREATE TABLE IF NOT EXISTS benefit_programs (
  id TEXT PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  jurisdiction TEXT NOT NULL,
  category TEXT NOT NULL,
  summary TEXT NOT NULL,
  criteria TEXT NOT NULL,
  amount_note TEXT,
  official_url TEXT NOT NULL,
  source_id TEXT REFERENCES knowledge_sources(id) ON DELETE SET NULL,
  verified_at TEXT,
  is_demo INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS saved_resources (
  id TEXT PRIMARY KEY,
  profile_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  resource_type TEXT NOT NULL CHECK (resource_type IN ('benefit','job','housing','event','service','knowledge')),
  resource_id TEXT NOT NULL,
  note TEXT,
  created_at TEXT NOT NULL,
  UNIQUE (profile_id, resource_type, resource_id)
);
CREATE INDEX IF NOT EXISTS idx_saved_profile ON saved_resources(profile_id);

CREATE TABLE IF NOT EXISTS nonprofit_services (
  id TEXT PRIMARY KEY,
  org_id TEXT REFERENCES organizations(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  category TEXT NOT NULL,
  description TEXT NOT NULL,
  languages TEXT,
  city TEXT,
  country TEXT,
  contact_email TEXT,
  is_demo INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS referrals (
  id TEXT PRIMARY KEY,
  org_id TEXT REFERENCES organizations(id) ON DELETE SET NULL,
  profile_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  service_id TEXT REFERENCES nonprofit_services(id) ON DELETE SET NULL,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','awaiting_approval','sent','accepted','declined','completed')),
  note TEXT,
  created_by TEXT REFERENCES profiles(id) ON DELETE SET NULL,
  approved_by TEXT REFERENCES profiles(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_referrals_profile ON referrals(profile_id);

CREATE TABLE IF NOT EXISTS community_events (
  id TEXT PRIMARY KEY,
  org_id TEXT REFERENCES organizations(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  starts_at TEXT NOT NULL,
  city TEXT,
  country TEXT,
  format TEXT NOT NULL DEFAULT 'in_person',
  capacity INTEGER,
  registered INTEGER NOT NULL DEFAULT 0,
  is_demo INTEGER NOT NULL DEFAULT 1,
  moderation_status TEXT NOT NULL DEFAULT 'approved' CHECK (moderation_status IN ('pending','approved','removed'))
);

CREATE TABLE IF NOT EXISTS ai_agents (
  id TEXT PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  role TEXT NOT NULL,
  scope TEXT NOT NULL,
  tools_json TEXT NOT NULL,
  escalation TEXT NOT NULL,
  enabled INTEGER NOT NULL DEFAULT 1,
  version TEXT NOT NULL DEFAULT '1.0.0'
);

CREATE TABLE IF NOT EXISTS ai_conversations (
  id TEXT PRIMARY KEY,
  profile_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  cleared_at TEXT,
  retention TEXT NOT NULL DEFAULT 'standard'
);
CREATE INDEX IF NOT EXISTS idx_conversations_profile ON ai_conversations(profile_id);

CREATE TABLE IF NOT EXISTS ai_messages (
  id TEXT PRIMARY KEY,
  conversation_id TEXT NOT NULL REFERENCES ai_conversations(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('user','assistant','system')),
  content TEXT NOT NULL,
  agent_slug TEXT,
  sources_json TEXT,
  context_json TEXT,
  confidence REAL,
  approval_id TEXT,
  is_simulated INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_messages_conversation ON ai_messages(conversation_id, created_at);

CREATE TABLE IF NOT EXISTS agent_executions (
  id TEXT PRIMARY KEY,
  agent_slug TEXT NOT NULL,
  conversation_id TEXT,
  profile_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  intent TEXT NOT NULL,
  steps_json TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('completed','blocked','awaiting_approval','failed')),
  output_summary TEXT,
  latency_ms INTEGER NOT NULL DEFAULT 0,
  approval_id TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_agent_exec_profile ON agent_executions(profile_id);

CREATE TABLE IF NOT EXISTS memory_records (
  id TEXT PRIMARY KEY,
  profile_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  org_id TEXT,
  type TEXT NOT NULL,
  key TEXT NOT NULL,
  value TEXT NOT NULL,
  source TEXT NOT NULL,
  confidence REAL NOT NULL DEFAULT 1,
  retention TEXT NOT NULL DEFAULT 'standard',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_memory_profile ON memory_records(profile_id, type);

CREATE TABLE IF NOT EXISTS workflows (
  id TEXT PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  description TEXT NOT NULL,
  trigger_type TEXT NOT NULL,
  trigger_config TEXT,
  steps_json TEXT NOT NULL,
  enabled INTEGER NOT NULL DEFAULT 1,
  requires_approval INTEGER NOT NULL DEFAULT 1,
  org_id TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS workflow_executions (
  id TEXT PRIMARY KEY,
  workflow_id TEXT NOT NULL REFERENCES workflows(id) ON DELETE CASCADE,
  profile_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  status TEXT NOT NULL CHECK (status IN ('queued','running','awaiting_approval','completed','failed','cancelled')),
  current_step INTEGER NOT NULL DEFAULT 0,
  steps_json TEXT NOT NULL,
  trigger_note TEXT,
  started_at TEXT NOT NULL,
  finished_at TEXT,
  error TEXT,
  approval_id TEXT
);
CREATE INDEX IF NOT EXISTS idx_wf_exec_profile ON workflow_executions(profile_id);

CREATE TABLE IF NOT EXISTS approval_requests (
  id TEXT PRIMARY KEY,
  profile_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  org_id TEXT,
  action_type TEXT NOT NULL,
  target_type TEXT NOT NULL,
  target_id TEXT,
  summary TEXT NOT NULL,
  payload_json TEXT,
  risk TEXT NOT NULL DEFAULT 'medium' CHECK (risk IN ('low','medium','high')),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected','expired')),
  requested_by TEXT,
  decided_by TEXT REFERENCES profiles(id) ON DELETE SET NULL,
  decided_at TEXT,
  decision_note TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_approvals_profile ON approval_requests(profile_id, status);

CREATE TABLE IF NOT EXISTS notifications (
  id TEXT PRIMARY KEY,
  profile_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  type TEXT NOT NULL,
  title TEXT NOT NULL,
  body TEXT,
  href TEXT,
  severity TEXT NOT NULL DEFAULT 'info' CHECK (severity IN ('info','success','warning','critical')),
  read_at TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_notifications_profile ON notifications(profile_id, read_at);

CREATE TABLE IF NOT EXISTS audit_logs (
  id TEXT PRIMARY KEY,
  actor_id TEXT,
  actor_role TEXT,
  org_id TEXT,
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT,
  metadata_json TEXT,
  ip TEXT,
  user_agent TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_audit_created ON audit_logs(created_at);
CREATE INDEX IF NOT EXISTS idx_audit_action ON audit_logs(action);
