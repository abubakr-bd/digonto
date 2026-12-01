import type { SqlDriver } from './db';
import { uid, nowIso, daysAgo, daysFromNow } from './db';
import type { CryptoPort } from './crypto';
import { seedKnowledge } from './knowledge';

function insert(driver: SqlDriver, table: string, row: Record<string, any>) {
  const keys = Object.keys(row);
  driver.run(
    `INSERT INTO ${table} (${keys.join(',')}) VALUES (${keys.map(() => '?').join(',')})`,
    keys.map((k) => row[k]),
  );
}

export const DEMO_PASSWORD = 'Digonto2026!';

export const DEMO_ACCOUNTS = [
  { id: 'usr_nusrat', email: 'nusrat@demo.digonto.app', role: 'immigrant', name: 'Nusrat Jahan', label: 'Immigrant (demo story)' },
  { id: 'usr_farhan', email: 'farhan@demo.digonto.app', role: 'professional', name: 'Farhan Rahman', label: 'Authorized Professional' },
  { id: 'usr_ayesha', email: 'ayesha@demo.digonto.app', role: 'case_worker', name: 'Ayesha Karim', label: 'Nonprofit Case Worker' },
  { id: 'usr_daniel', email: 'daniel@demo.digonto.app', role: 'recruiter', name: 'Daniel Okafor', label: 'Recruiter / Employer' },
  { id: 'usr_priya', email: 'priya@demo.digonto.app', role: 'org_admin', name: 'Priya Nair', label: 'Organization Admin' },
  { id: 'usr_admin', email: 'admin@demo.digonto.app', role: 'platform_admin', name: 'Samira Chowdhury', label: 'Platform Admin' },
  { id: 'usr_rafiq', email: 'rafiq@demo.digonto.app', role: 'immigrant', name: 'Rafiq Hossain', label: 'Second immigrant (isolation test)' },
] as const;

export function seedDatabase(driver: SqlDriver, crypto: CryptoPort) {
  const existing = driver.get<{ c: number }>(`SELECT COUNT(*) AS c FROM profiles`);
  if (existing && Number(existing.c) > 0) return { seeded: false };

  const t0 = nowIso();
  const pw = crypto.hashPassword(DEMO_PASSWORD);

  /* ------------------------------ organizations ----------------------------- */
  const orgs = [
    ['org_bridges', 'bridges', 'Bridges Resettlement Network', 'nonprofit', 'CA'],
    ['org_northline', 'northline', 'Northline Immigration Law', 'law_firm', 'CA'],
    ['org_meridian', 'meridian', 'Meridian Talent Partners', 'employer', 'CA'],
    ['org_platform', 'digonto', 'Digonto Platform Operations', 'platform', 'GLOBAL'],
  ];
  for (const [id, slug, name, type, country] of orgs) {
    insert(driver, 'organizations', { id, slug, name, type, country, plan: 'demo', status: 'active', created_at: daysAgo(120) });
  }

  /* --------------------------------- profiles -------------------------------- */
  const profiles: Array<[string, string, string, string, string, string | null, number]> = [
    ['usr_nusrat', 'nusrat@demo.digonto.app', 'Nusrat Jahan', 'immigrant', 'en', null, 1],
    ['usr_rafiq', 'rafiq@demo.digonto.app', 'Rafiq Hossain', 'immigrant', 'bn', null, 1],
    ['usr_farhan', 'farhan@demo.digonto.app', 'Farhan Rahman', 'professional', 'en', 'org_northline', 1],
    ['usr_ayesha', 'ayesha@demo.digonto.app', 'Ayesha Karim', 'case_worker', 'en', 'org_bridges', 1],
    ['usr_priya', 'priya@demo.digonto.app', 'Priya Nair', 'org_admin', 'en', 'org_bridges', 1],
    ['usr_daniel', 'daniel@demo.digonto.app', 'Daniel Okafor', 'recruiter', 'en', 'org_meridian', 1],
    ['usr_admin', 'admin@demo.digonto.app', 'Samira Chowdhury', 'platform_admin', 'en', 'org_platform', 1],
  ];
  for (const [id, email, name, role, lang, org, demo] of profiles) {
    insert(driver, 'profiles', {
      id, email, password_hash: pw, full_name: name, role, org_id: org, language: lang,
      status: 'active', is_demo: demo, onboarding_json: null, created_at: daysAgo(60), last_login_at: daysAgo(1),
    });
  }
  for (const [id, org, role] of [
    ['usr_farhan', 'org_northline', 'professional'],
    ['usr_ayesha', 'org_bridges', 'case_worker'],
    ['usr_priya', 'org_bridges', 'org_admin'],
    ['usr_daniel', 'org_meridian', 'recruiter'],
    ['usr_admin', 'org_platform', 'platform_admin'],
  ]) {
    insert(driver, 'organization_members', { id: uid('mem'), org_id: org, profile_id: id, role, created_at: daysAgo(60) });
  }

  /* ----------------------------- onboarding + prefs ---------------------------- */
  driver.run(`UPDATE profiles SET onboarding_json = ? WHERE id = 'usr_nusrat'`, [
    JSON.stringify({
      preferredLanguage: 'en',
      currentCountry: 'BD',
      destinationCountry: 'CA',
      journeyStage: 'application',
      careerInterests: ['Financial Analysis', 'Data Analytics'],
      educationInterest: 'Credential assessment',
      learningGoals: 'Workplace English confidence for finance interviews',
      supportNeeds: ['document help', 'job search', 'housing'],
    }),
  ]);
  driver.run(`UPDATE profiles SET onboarding_json = ? WHERE id = 'usr_rafiq'`, [
    JSON.stringify({
      preferredLanguage: 'bn',
      currentCountry: 'BD',
      destinationCountry: 'CA',
      journeyStage: 'preparation',
      careerInterests: ['Software Development'],
      learningGoals: 'Academic English for college',
      supportNeeds: ['study permit guidance'],
    }),
  ]);

  for (const [pid, lang, ai, mem, retention] of [
    ['usr_nusrat', 'en', 1, 1, 365],
    ['usr_rafiq', 'bn', 1, 1, 180],
    ['usr_farhan', 'en', 0, 0, 365],
    ['usr_ayesha', 'en', 0, 0, 365],
    ['usr_daniel', 'en', 0, 0, 365],
    ['usr_priya', 'en', 0, 0, 365],
    ['usr_admin', 'en', 0, 0, 365],
  ]) {
    insert(driver, 'user_preferences', {
      id: uid('pref'), profile_id: pid, language: lang, theme: 'dark', timezone: pid === 'usr_nusrat' ? 'Asia/Dhaka' : 'America/Toronto',
      ai_enabled: ai, memory_enabled: mem, retention_days: retention,
      notifications_json: JSON.stringify({ email: false, inApp: true, deadlines: true }), updated_at: t0,
    });
  }

  /* ------------------------------ journey stages ----------------------------- */
  const stages = [
    ['preparation', 'Preparation', 'প্রস্তুতি', 'Research routes, gather baseline documents, plan budget and timelines.', 1],
    ['application', 'Application & documentation', 'আবেদন ও ডকুমেন্টেশন', 'Build the application package, complete assessments, submit on official channels.', 2],
    ['pre_arrival', 'Pre-arrival planning', 'প্রস্থান-পূর্ব পরিকল্পনা', 'Housing research, funds, travel, credential and job preparation before moving.', 3],
    ['arrival', 'Arrival & settlement', 'আগমন ও বসতি', 'First weeks: identification, banking, health coverage, local services.', 4],
    ['employment_education', 'Employment & education', 'কর্ম ও শিক্ষা', 'Job search, credential recognition, licensing, language and study.', 5],
    ['long_term', 'Long-term integration', 'দীর্ঘমেয়াদি একীভূতকরণ', 'Stability, community, career growth and pathways to permanence.', 6],
  ];
  for (const [key, name, name_bn, description, order] of stages) {
    insert(driver, 'journey_stages', { id: uid('stage'), key, name, name_bn, description, order_index: order });
  }

  insert(driver, 'journeys', {
    id: 'jrny_nusrat', profile_id: 'usr_nusrat', stage_key: 'application', origin_country: 'BD', target_country: 'CA',
    target_date: daysFromNow(120), progress: 42, created_at: daysAgo(60), updated_at: t0,
  });
  insert(driver, 'journeys', {
    id: 'jrny_rafiq', profile_id: 'usr_rafiq', stage_key: 'preparation', origin_country: 'BD', target_country: 'CA',
    target_date: daysFromNow(240), progress: 12, created_at: daysAgo(20), updated_at: t0,
  });

  const nusratMilestones = [
    ['profile_created', 'Express Entry profile created', 'done', daysAgo(40)],
    ['language_test', 'Language test completed (IELTS)', 'done', daysAgo(28)],
    ['eca_requested', 'Credential assessment requested', 'in_progress', daysFromNow(10)],
    ['documents_complete', 'Application document set complete', 'pending', daysFromNow(35)],
    ['ita_received', 'Invitation to Apply received', 'pending', null],
    ['submission', 'Permanent residence application submitted', 'pending', daysFromNow(110)],
  ];
  nusratMilestones.forEach(([key, title, status, date], i) => {
    insert(driver, 'milestones', {
      id: uid('ms'), journey_id: 'jrny_nusrat', key, title, status,
      target_date: date as string | null, completed_at: status === 'done' ? (date as string) : null, order_index: i,
    });
  });
  [
    ['language_prep', 'Book and sit a language test', 'done'],
    ['research_programs', 'Shortlist eligible immigration programs', 'done'],
    ['study_permit_docs', 'Collect study permit documents', 'in_progress'],
  ].forEach(([key, title, status], i) => {
    insert(driver, 'milestones', {
      id: uid('ms'), journey_id: 'jrny_rafiq', key, title, status, target_date: null,
      completed_at: status === 'done' ? daysAgo(5) : null, order_index: i,
    });
  });

  const goals = [
    ['usr_nusrat', 'Complete ECA before the ITA deadline window', 'credentials', 'active', 45, daysFromNow(30)],
    ['usr_nusrat', 'Reach workplace-ready interview English', 'language', 'active', 38, daysFromNow(60)],
    ['usr_nusrat', 'Secure 3 informational interviews in Canadian finance', 'career', 'active', 25, daysFromNow(45)],
    ['usr_nusrat', 'Shortlist two housing options near transit', 'housing', 'active', 20, daysFromNow(50)],
    ['usr_nusrat', 'Submit PR application package', 'immigration', 'active', 10, daysFromNow(110)],
    ['usr_rafiq', 'Collect study permit documents', 'immigration', 'active', 30, daysFromNow(40)],
  ];
  for (const [pid, title, category, status, progress, target] of goals) {
    insert(driver, 'user_goals', {
      id: uid('goal'), profile_id: pid, title, category, status, target_date: target, progress,
      created_at: daysAgo(30),
    });
  }

  /* ----------------------------------- cases ---------------------------------- */
  const cases = [
    ['case_ee', 'usr_nusrat', 'org_northline', 'Express Entry — Permanent Residence (FSW)', 'immigration', 'CA', 'E00-DEMO-2026', 'IN_PROGRESS', 'application', daysAgo(45), daysFromNow(110), 'usr_farhan', 'Primary economic immigration pathway. Professional review scheduled before submission.'],
    ['case_eca', 'usr_nusrat', 'org_northline', 'ECA — Educational Credential Assessment', 'credentials', 'CA', 'WES-DEMO-8841', 'WAITING_FOR_DOCUMENTS', 'application', daysAgo(30), daysFromNow(20), 'usr_farhan', 'Transcripts must arrive directly from the awarding institution.'],
    ['case_wp', 'usr_nusrat', 'org_northline', 'Spousal Open Work Permit — supporting documents', 'immigration', 'CA', 'SOWP-DEMO-1180', 'READY_FOR_REVIEW', 'application', daysAgo(18), daysFromNow(45), 'usr_farhan', 'Draft package ready; awaiting professional review before submission.'],
    ['case_rafiq', 'usr_rafiq', null, 'Study Permit — college application', 'immigration', 'CA', 'SP-DEMO-2210', 'IN_PROGRESS', 'preparation', daysAgo(10), daysFromNow(150), null, 'Private case belonging to a second demo user (isolation test).'],
  ];
  for (const [id, owner, org, title, category, jurisdiction, reference, status, stage, opened, target, prof, notes] of cases) {
    insert(driver, 'immigration_cases', {
      id, owner_id: owner, org_id: org, title, category, jurisdiction, reference, status, stage,
      opened_at: opened, target_date: target, assigned_professional_id: prof, notes,
      created_at: opened, updated_at: t0,
    });
  }
  for (const [caseId, profileId, role] of [
    ['case_ee', 'usr_farhan', 'lead_counsel'],
    ['case_eca', 'usr_farhan', 'reviewer'],
    ['case_wp', 'usr_farhan', 'lead_counsel'],
    ['case_ee', 'usr_ayesha', 'case_worker'],
    ['case_rafiq', 'usr_rafiq', 'owner'],
  ]) {
    insert(driver, 'case_assignments', { id: uid('casg'), case_id: caseId, profile_id: profileId, role, created_at: daysAgo(20) });
  }

  /* --------------------------------- documents -------------------------------- */
  const docs = [
    ['doc_passport', 'usr_nusrat', 'case_ee', 'Passport — Bangladesh e-passport', 'passport', 'passport.pdf', 'application/pdf', 1_284_000, daysAgo(45), daysAgo(3400), daysFromNow(300), 'active'],
    ['doc_ielts', 'usr_nusrat', 'case_ee', 'IELTS General Training — Test Report Form', 'language', 'ielts-trf.pdf', 'application/pdf', 412_000, daysAgo(28), daysAgo(28), daysFromNow(700), 'active'],
    ['doc_degree', 'usr_nusrat', 'case_eca', 'BBA — University of Dhaka degree certificate', 'education', 'degree-certificate.pdf', 'application/pdf', 688_000, daysAgo(26), daysAgo(2900), null, 'needs_review'],
    ['doc_transcript', 'usr_nusrat', 'case_eca', 'Official academic transcript (scanned copy)', 'education', 'transcript-scan.pdf', 'application/pdf', 1_020_000, daysAgo(26), daysAgo(2900), null, 'active'],
    ['doc_employment', 'usr_nusrat', 'case_ee', 'Employment reference — BRAC Bank', 'employment', 'reference-brac.pdf', 'application/pdf', 356_000, daysAgo(24), daysAgo(24), null, 'active'],
    ['doc_bank', 'usr_nusrat', 'case_ee', 'Proof of funds — 6 month statement', 'financial', 'bank-statement.pdf', 'application/pdf', 890_000, daysAgo(20), daysAgo(20), daysFromNow(12), 'active'],
    ['doc_marriage', 'usr_nusrat', 'case_wp', 'Marriage certificate (English translation)', 'identity', 'marriage-cert.pdf', 'application/pdf', 512_000, daysAgo(18), daysAgo(1500), null, 'active'],
    ['doc_spouse_passport', 'usr_nusrat', 'case_wp', 'Passport — spouse', 'passport', 'spouse-passport.pdf', 'application/pdf', 1_190_000, daysAgo(18), daysAgo(2100), daysFromNow(420), 'active'],
    ['doc_relationship', 'usr_nusrat', 'case_wp', 'Relationship evidence bundle', 'identity', 'relationship-bundle.pdf', 'application/pdf', 4_600_000, daysAgo(16), null, null, 'active'],
    ['doc_rafiq_admission', 'usr_rafiq', 'case_rafiq', 'College admission correspondence', 'education', 'admission-letter.pdf', 'application/pdf', 220_000, daysAgo(8), daysAgo(8), null, 'active'],
    ['doc_rafiq_passport', 'usr_rafiq', 'case_rafiq', 'Passport — Bangladesh', 'passport', 'passport-rafiq.pdf', 'application/pdf', 1_100_000, daysAgo(9), daysAgo(900), daysFromNow(1500), 'active'],
  ];
  for (const [id, owner, caseId, title, category, fileName, mime, size, uploaded, issued, expires, status] of docs) {
    insert(driver, 'documents', {
      id, owner_id: owner, case_id: caseId, title, category, file_name: fileName, mime_type: mime,
      size_bytes: size, storage_key: `private/${owner}/${id}/${fileName}`,
      checksum: crypto.sha256Hex(`${id}:${size}`).slice(0, 32), status, issued_at: issued, expires_at: expires,
      is_synthetic: 1, uploaded_at: uploaded, updated_at: t0, deleted_at: null,
    });
  }

  /* -------------------------- case document checklists ------------------------ */
  const checklists: Array<[string, string, string, string, string | null, string | null]> = [
    ['case_ee', 'Passport (all pages, valid 6+ months)', 'passport', 'verified', 'doc_passport', 'Expires in under 12 months — renewal reminder created.'],
    ['case_ee', 'Language test result (IELTS General)', 'language', 'verified', 'doc_ielts', null],
    ['case_ee', 'Educational Credential Assessment report', 'education', 'missing', null, 'Depends on ECA case completion.'],
    ['case_ee', 'Reference letters from employers', 'employment', 'uploaded', 'doc_employment', 'One letter still needs company letterhead.'],
    ['case_ee', 'Proof of funds — 6 months bank statements', 'financial', 'uploaded', 'doc_bank', 'Statement expires soon; a fresh one may be requested.'],
    ['case_ee', 'Police certificate', 'immigration', 'missing', null, 'Request through the official channel for each country of residence.'],
    ['case_eca', 'Degree certificate', 'education', 'uploaded', 'doc_degree', 'Extraction flagged for review.'],
    ['case_eca', 'Official transcripts (institution-sealed)', 'education', 'missing', null, 'Must be sent directly by the university.'],
    ['case_eca', 'Certified translation of transcript', 'education', 'missing', null, 'Required if the original is not in English or French.'],
    ['case_wp', 'Marriage certificate', 'identity', 'verified', 'doc_marriage', null],
    ['case_wp', 'Spouse passport copy', 'passport', 'uploaded', 'doc_spouse_passport', null],
    ['case_wp', 'Relationship evidence bundle', 'identity', 'uploaded', 'doc_relationship', 'Reviewed by professional; no action needed.'],
    ['case_rafiq', 'Offer of admission letter', 'education', 'missing', null, 'Awaiting college decision.'],
    ['case_rafiq', 'Proof of tuition payment', 'financial', 'missing', null, null],
  ];
  for (const [caseId, item, category, status, docId, note] of checklists) {
    insert(driver, 'document_checklists', {
      id: uid('chk'), case_id: caseId, owner_id: caseId === 'case_rafiq' ? 'usr_rafiq' : 'usr_nusrat',
      item, category, required: 1, status, document_id: docId, note, created_at: daysAgo(20),
    });
  }

  const extractions = [
    ['doc_degree', 'Institution', 'University of Dhaka', 0.93, 0],
    ['doc_degree', 'Qualification', 'Bachelor of Business Administration', 0.88, 0],
    ['doc_degree', 'Graduation year', '2016', 0.71, 1],
    ['doc_degree', 'Student name', 'Nusrat Jahan', 0.96, 0],
    ['doc_passport', 'Passport number', 'BX••••••7', 0.94, 0],
    ['doc_passport', 'Expiry date', '2027-09-14', 0.9, 0],
    ['doc_ielts', 'Overall band', '7.5', 0.92, 0],
    ['doc_ielts', 'Test date', '2026-10-28', 0.89, 0],
    ['doc_bank', 'Statement period end', '2026-11-01', 0.84, 1],
  ];
  for (const [docId, field, value, conf, needsReview] of extractions) {
    insert(driver, 'document_extractions', {
      id: uid('ext'), document_id: docId, field_name: field, field_value: value, confidence: conf,
      needs_review: needsReview, reviewed_by: null, reviewed_at: null, engine: 'simulated-extractor', created_at: daysAgo(10),
    });
  }

  /* ---------------------------------- tasks ----------------------------------- */
  const tasks = [
    ['usr_nusrat', 'case_eca', 'Request sealed transcript from University of Dhaka', 'The assessment provider requires documents sent directly by the institution.', 'in_progress', 'critical', daysFromNow(4), 'workflow'],
    ['usr_nusrat', 'case_ee', 'Request police certificate for Bangladesh', 'Apply through the official channel; allow for processing time.', 'todo', 'high', daysFromNow(9), 'workflow'],
    ['usr_nusrat', 'case_ee', 'Order a fresh 6-month bank statement', 'Current statement expires in 12 days.', 'todo', 'high', daysFromNow(6), 'system'],
    ['usr_nusrat', 'case_wp', 'Confirm relationship bundle with professional', 'Package is ready for review.', 'todo', 'medium', daysFromNow(11), 'user'],
    ['usr_nusrat', null, 'Practice interview: "Walk me through your financial analysis experience"', 'Use the Language agent for a 10-minute practice run.', 'todo', 'medium', daysFromNow(3), 'user'],
    ['usr_nusrat', null, 'Review CV summary suggested by Career agent', 'Suggestion awaits your approval.', 'todo', 'medium', daysFromNow(2), 'agent'],
    ['usr_nusrat', 'case_eca', 'Upload certified translation of transcript', null, 'todo', 'high', daysFromNow(12), 'workflow'],
    ['usr_nusrat', null, 'Shortlist two housing options near transit', 'Compare saved options in Housing.', 'todo', 'low', daysFromNow(20), 'user'],
    ['usr_nusrat', 'case_ee', 'Passport renewal reminder acknowledged', 'Passport expires in 10 months; renewal is recommended before travel.', 'done', 'medium', daysAgo(3), 'system'],
    ['usr_nusrat', null, 'Complete language plan day 1–3', 'Vocabulary + workplace scenario practice.', 'done', 'low', daysAgo(1), 'agent'],
    ['usr_rafiq', 'case_rafiq', 'Wait for college admission decision', null, 'in_progress', 'high', daysFromNow(30), 'user'],
  ];
  for (const [pid, caseId, title, description, status, priority, due, source] of tasks) {
    insert(driver, 'tasks', {
      id: uid('task'), profile_id: pid, case_id: caseId, title, description, status, priority, due_at: due,
      completed_at: status === 'done' ? due : null, source, created_at: daysAgo(12),
    });
  }

  /* ------------------------------ case notes / acts ---------------------------- */
  const notes = [
    ['case_ee', 'usr_farhan', 'Reviewed language results and work history. Next step is a complete document set before we consider submission.', 'shared', daysAgo(6)],
    ['case_eca', 'usr_farhan', 'Provider will not accept applicant-sent transcripts. Request must come from the registrar.', 'shared', daysAgo(4)],
    ['case_ee', 'usr_nusrat', 'Asked about proof of funds — will upload a fresh statement this week.', 'shared', daysAgo(3)],
    ['case_wp', 'usr_farhan', 'Internal: relationship evidence is strong. Prepare cover letter draft for client approval.', 'internal', daysAgo(2)],
  ];
  for (const [caseId, author, body, visibility, created] of notes) {
    insert(driver, 'case_notes', { id: uid('note'), case_id: caseId, author_id: author, body, visibility, created_at: created });
  }
  const activities = [
    ['case_ee', 'usr_nusrat', 'case.created', 'Case created from Express Entry template', daysAgo(45)],
    ['case_ee', 'usr_farhan', 'case.assigned', 'Assigned as lead counsel', daysAgo(44)],
    ['case_ee', 'usr_nusrat', 'document.uploaded', 'Uploaded IELTS Test Report Form', daysAgo(28)],
    ['case_ee', 'usr_farhan', 'case.status_changed', 'Status: NOT_STARTED → IN_PROGRESS', daysAgo(20)],
    ['case_eca', 'usr_nusrat', 'case.created', 'ECA case created', daysAgo(30)],
    ['case_eca', 'usr_farhan', 'case.status_changed', 'Status: IN_PROGRESS → WAITING_FOR_DOCUMENTS', daysAgo(4)],
    ['case_wp', 'usr_farhan', 'case.status_changed', 'Status: IN_PROGRESS → READY_FOR_REVIEW', daysAgo(2)],
    ['case_ee', 'usr_nusrat', 'task.completed', 'Passport renewal reminder acknowledged', daysAgo(3)],
  ];
  for (const [caseId, actor, action, detail, created] of activities) {
    insert(driver, 'case_activities', { id: uid('act'), case_id: caseId, actor_id: actor, action, detail, created_at: created });
  }

  /* ---------------------------------- career ---------------------------------- */
  insert(driver, 'career_profiles', {
    id: uid('cp'), profile_id: 'usr_nusrat', headline: 'Financial Analyst → Data-driven Finance (Canada-bound)',
    summary: 'Six years in corporate banking credit analysis and portfolio reporting. Building Canadian-market data analytics skills and preparing for a credential assessment and workplace English interviews.',
    target_role: 'Financial Analyst', target_country: 'CA', years_experience: 6, availability: 'From arrival + 30 days', updated_at: t0,
  });
  insert(driver, 'career_profiles', {
    id: uid('cp'), profile_id: 'usr_rafiq', headline: 'Junior Software Developer', summary: 'Two years of web development experience.',
    target_role: 'Software Developer', target_country: 'CA', years_experience: 2, availability: 'Flexible', updated_at: t0,
  });
  for (const [employer, title, country, start, end, current, desc] of [
    ['BRAC Bank PLC', 'Senior Officer, Credit Risk Analysis', 'BD', '2021-03-01', null, 1, 'Portfolio reporting for SME lending; built Excel and SQL dashboards used by regional managers.'],
    ['City Bank Ltd', 'Management Trainee → Officer, Corporate Banking', 'BD', '2019-07-01', '2021-02-28', 0, 'Credit documentation, client onboarding and compliance checks.'],
  ]) {
    insert(driver, 'employment_history', {
      id: uid('emp'), profile_id: 'usr_nusrat', employer, title, country, start_date: start, end_date: end, current, description: desc,
    });
  }
  for (const [institution, qualification, country, year] of [
    ['University of Dhaka', 'Bachelor of Business Administration', 'BD', 2016],
    ['Dhaka College', 'Higher Secondary Certificate (Science)', 'BD', 2012],
    ['Coursera (verified certificate)', 'Google Data Analytics Professional Certificate', 'US', 2025],
  ] as Array<[string, string, string, number]>) {
    insert(driver, 'education_records', {
      id: uid('edu'), profile_id: 'usr_nusrat', institution, qualification, country, graduation_year: year,
      verified: qualification.includes('Coursera') ? 1 : 0,
    });
  }
  const skills = [
    ['Financial Analysis', 'advanced', 'self', 0],
    ['Credit Risk', 'advanced', 'employer', 1],
    ['SQL', 'intermediate', 'self', 0],
    ['Excel / Power Query', 'advanced', 'self', 0],
    ['Power BI', 'beginner', 'self', 0],
    ['Stakeholder Communication', 'advanced', 'employer', 1],
    ['Python (pandas)', 'beginner', 'self', 0],
    ['Canadian regulatory literacy', 'beginner', 'self', 0],
  ];
  for (const [name, level, source, verified] of skills) {
    insert(driver, 'skills', { id: uid('skl'), profile_id: 'usr_nusrat', name, level, source, verified });
  }

  const jobs: Array<[string, string, string, string, string, number, string, number, number, string, string, string, string, string | null, string | null]> = [
    ['job_fin_analyst', 'Financial Analyst — Corporate Banking', 'Northline Demo Bank', 'Toronto, ON', 'CA', 0, 'full_time', 78000, 96000, 'CAD', 'Analyze corporate credit requests, build financial models and prepare portfolio reporting for a mid-size commercial banking team.', '3+ years credit analysis; advanced Excel; SQL an asset; strong written English.', 'Synthetic demo listing', daysAgo(5), daysFromNow(25)],
    ['job_data_analyst', 'Data Analyst — Settlement Services', 'Bridges Resettlement Network', 'Toronto, ON', 'CA', 1, 'full_time', 68000, 82000, 'CAD', 'Build reporting on program outcomes, maintain dashboards and support grant reporting for a nonprofit serving newcomers.', 'Power BI or Tableau; SQL; experience with public-sector reporting an asset.', 'Synthetic demo listing', daysAgo(9), daysFromNow(18)],
    ['job_fp_a', 'FP&A Analyst', 'Meridian Demo Manufacturing', 'Mississauga, ON', 'CA', 0, 'full_time', 75000, 90000, 'CAD', 'Support budgeting, forecasting and variance analysis across two production sites.', 'CPA progress or equivalent experience; strong Excel modelling.', 'Synthetic demo listing', daysAgo(12), daysFromNow(10)],
    ['job_risk', 'Risk Reporting Specialist', 'Demo Financial Group', 'Remote (Canada)', 'CA', 1, 'contract', 70000, 85000, 'CAD', 'Produce monthly risk reporting packs and automate data extracts with SQL.', 'SQL; regulatory reporting exposure; attention to detail.', 'Synthetic demo listing', daysAgo(3), daysFromNow(30)],
    ['job_advisor', 'Newcomer Employment Advisor', 'Bridges Resettlement Network', 'Toronto, ON', 'CA', 0, 'full_time', 62000, 74000, 'CAD', 'Coach newcomer clients on job search strategy, resumes and interview preparation.', 'Case management experience; cross-cultural communication; second language an asset.', 'Synthetic demo listing', daysAgo(7), daysFromNow(21)],
    ['job_ba', 'Business Analyst — Payments', 'Demo Payments Co', 'Vancouver, BC', 'CA', 1, 'full_time', 80000, 98000, 'CAD', 'Translate payment operations requirements into user stories and reporting.', '2+ years BA experience; SQL; payment operations exposure.', 'Synthetic demo listing', daysAgo(15), daysFromNow(5)],
  ];
  for (const [id, title, employer, location, country, remote, type, min, max, currency, desc, req, source, posted, closes] of jobs) {
    insert(driver, 'job_listings', {
      id, org_id: employer.includes('Bridges') ? 'org_bridges' : 'org_meridian', title, employer, location, country,
      remote, employment_type: type, salary_min: min, salary_max: max, currency, description: desc, requirements: req,
      source, is_synthetic: 1, posted_at: posted, closes_at: closes, status: 'open',
    });
  }

  const apps = [
    ['app_fin', 'usr_nusrat', 'job_fin_analyst', 'SAVED', 82, 'Saved after Career agent matched credit-risk experience to the role.', null, null, daysAgo(4)],
    ['app_data', 'usr_nusrat', 'job_data_analyst', 'APPLIED', 74, 'Applied with tailored CV emphasising SQL dashboards.', 'org_meridian', daysAgo(3), daysAgo(6)],
    ['app_fpa', 'usr_nusrat', 'job_fp_a', 'SCREENING', 68, 'Recruiter screen scheduled.', 'org_meridian', daysAgo(2), daysAgo(10)],
    ['app_risk', 'usr_nusrat', 'job_risk', 'INTERVIEW', 71, 'First interview completed; awaiting next stage.', null, null, daysAgo(9)],
  ];
  for (const [id, pid, jobId, status, score, notes, shared, consent, applied] of apps) {
    insert(driver, 'job_applications', {
      id, profile_id: pid, job_id: jobId, status, cv_version: 'cv-v3-2026', cover_letter: null, match_score: score,
      notes, shared_with_org_id: shared, consent_at: consent, applied_at: applied, updated_at: t0,
    });
  }

  /* -------------------------------- credentials -------------------------------- */
  for (const [id, name, inst, country, year, caseId, body, status, ref, progress, checklist, notes] of [
    ['cred_bba', 'Bachelor of Business Administration', 'University of Dhaka', 'BD', 2016, 'case_eca', 'WES (demo reference)', 'WAITING_FOR_DOCUMENTS', 'WES-DEMO-8841', 45,
      JSON.stringify([
        { label: 'Create provider account', done: true },
        { label: 'Pay assessment fee', done: true },
        { label: 'Request institution-sealed transcript', done: false },
        { label: 'Certified translation', done: false },
        { label: 'Provider review', done: false },
      ]),
      'Transcript must come directly from the registrar. Digonto cannot confirm any equivalency outcome.'],
    ['cred_cert', 'Google Data Analytics Professional Certificate', 'Coursera', 'US', 2025, null, 'Not usually assessed as a degree', 'COMPLETED', null, 100,
      JSON.stringify([
        { label: 'Verify certificate', done: true },
        { label: 'Attach to CV', done: true },
        { label: 'Ask employer whether assessment is needed', done: true },
      ]),
      'Short professional certificates are typically listed on a CV rather than assessed as academic credentials. Confirm with the employer.'],
  ] as any[]) {
    insert(driver, 'credential_evaluations', {
      id, profile_id: 'usr_nusrat', credential_name: name, institution: inst, country, graduation_year: year,
      case_id: caseId, body, status, reference: ref, checklist_json: checklist, progress, notes, updated_at: t0,
    });
  }

  /* --------------------------------- language --------------------------------- */
  const courses = [
    ['c_workplace', 'Workplace English for Finance', 'B1–B2', 'speaking', 12, 360, 'Meetings, status updates, explaining numbers and handling pushback in a finance team.'],
    ['c_interview', 'Interview English Lab', 'B1–B2', 'interview', 8, 240, 'Structured interview answers, follow-up questions and salary conversations.'],
    ['c_daily', 'Everyday Canadian English', 'A2–B1', 'conversation', 10, 250, 'Renting, healthcare appointments, school communication and government offices.'],
    ['c_grammar', 'Grammar Clinic: Tense & Articles', 'B1', 'grammar', 6, 120, 'Targeted drills for the grammar patterns that most affect clarity in professional writing.'],
  ];
  for (const [id, title, level, focus, lessons, minutes, desc] of courses) {
    insert(driver, 'language_courses', {
      id, slug: id, title, level, focus, lessons, minutes, description: desc,
    });
  }
  const learning: Array<[string, string, string, string, number | null, number, number]> = [
    ['c_workplace', 'w1', 'Introducing your role in one minute', 'done', 88, 18, 1],
    ['c_workplace', 'w2', 'Explaining a variance in results', 'done', 76, 22, 2],
    ['c_workplace', 'w3', 'Handling an interruption politely', 'in_progress', null, 10, 3],
    ['c_interview', 'i1', 'Tell me about yourself (finance version)', 'done', 82, 20, 2],
    ['c_interview', 'i2', 'Describe a difficult stakeholder', 'todo', null, 0, 4],
    ['c_daily', 'd1', 'Calling about a rental viewing', 'todo', null, 0, 5],
    ['c_grammar', 'g1', 'Present perfect in status updates', 'done', 91, 12, 3],
    ['c_grammar', 'g2', 'Articles with institutions', 'todo', null, 0, 6],
  ];
  for (const [courseId, key, title, status, score, minutes, day] of learning) {
    insert(driver, 'learning_progress', {
      id: uid('lp'), profile_id: 'usr_nusrat', course_id: courseId, lesson_key: key, title, status, score,
      minutes, plan_day: day, completed_at: status === 'done' ? daysAgo(day) : null, updated_at: t0,
    });
  }

  /* ---------------------------------- housing --------------------------------- */
  insert(driver, 'housing_preferences', {
    id: uid('hp'), profile_id: 'usr_nusrat', city: 'Toronto', country: 'CA', budget_max: 2400, currency: 'CAD',
    household_size: 2, accommodation_type: 'apartment', accessibility_needs: 'Step-free entrance preferred',
    move_in_by: daysFromNow(100), notes: 'Prefer transit within 10 minutes; in-unit laundry if possible.', updated_at: t0,
  });
  const listings = [
    ['house_1', '2-bed apartment near Danforth GO', 'Toronto', 'CA', 2350, 'CAD', 2, 'apartment', 'Step-free entrance', daysFromNow(60), 'Synthetic demo listing', 'Demo Property Co (fictional)', 'Utilities included; 12-month lease.'],
    ['house_2', '1-bed + den, waterfront district', 'Toronto', 'CA', 2280, 'CAD', 1, 'condo', null, daysFromNow(45), 'Synthetic demo listing', 'Harbour Demo Rentals (fictional)', 'Den suitable for a home office.'],
    ['house_3', 'Basement unit, family-friendly street', 'Scarborough', 'CA', 1750, 'CAD', 2, 'basement', null, daysFromNow(30), 'Synthetic demo listing', 'Demo Landlord (fictional)', 'Separate entrance; utilities shared 40%.'],
    ['house_4', 'Co-op unit, member interview required', 'Toronto', 'CA', 1980, 'CAD', 2, 'co_op', 'Elevator building', daysFromNow(75), 'Synthetic demo listing', 'Demo Housing Co-op (fictional)', 'Application includes a member interview.'],
    ['house_5', 'Furnished short-term, 3 months', 'Mississauga', 'CA', 2600, 'CAD', 2, 'furnished', null, daysFromNow(14), 'Synthetic demo listing', 'Demo Short Stay (fictional)', 'Useful as interim housing on arrival.'],
  ];
  for (const [id, title, city, country, rent, currency, beds, type, access, available, source, landlord, notes] of listings) {
    insert(driver, 'housing_listings', {
      id, org_id: 'org_bridges', title, city, country, rent, currency, bedrooms: beds, accommodation_type: type,
      accessibility: access, available_from: available, source, is_synthetic: 1, landlord_demo: landlord, notes, status: 'open',
    });
  }
  insert(driver, 'saved_housing', {
    id: uid('sh'), profile_id: 'usr_nusrat', listing_id: 'house_1', stage: 'saved',
    notes: 'Best fit for budget and transit. Ask about lease start flexibility.', viewing_at: null, created_at: daysAgo(3),
  });
  insert(driver, 'saved_housing', {
    id: uid('sh'), profile_id: 'usr_nusrat', listing_id: 'house_5', stage: 'inquired',
    notes: 'Interim option if arrival date is earlier than lease starts.', viewing_at: daysFromNow(6), created_at: daysAgo(2),
  });

  /* --------------------------------- benefits --------------------------------- */
  const sourceIdBySlug = new Map<string, string>();
  for (const r of driver.all<{ id: string; slug: string }>(`SELECT id, slug FROM knowledge_sources`)) {
    sourceIdBySlug.set(r.slug, r.id);
  }
  const benefits = [
    ['ben_newcomer_loan', 'Newcomer settlement support (demo entry)', 'CA', 'settlement', 'General orientation funding and settlement support offered through community organisations in many regions.', 'Usually newcomers with recent arrival status; varies by provider and location.', 'Varies by provider', 'https://www.canada.ca/en/immigration-refugees-citizenship/services/settle-canada.html', 'ircc'],
    ['ben_linc', 'Language Instruction for Newcomers (LINC) — general information', 'CA', 'language', 'Free language training for eligible newcomers, delivered by funded organisations, usually after a language assessment.', 'Eligibility depends on immigration status and assessment; confirm with the local provider.', 'Usually free for eligible learners', 'https://www.canada.ca/en/immigration-refugees-citizenship/services/settle-canada/language-skills.html', 'ircc'],
    ['ben_ccb', 'Canada Child Benefit — general information', 'CA', 'family', 'A tax-free monthly payment for eligible families with children under 18.', 'Based on residency, tax filing and family income. Only the CRA decides eligibility and amounts.', 'Amount depends on income and number of children', 'https://www.canada.ca/en/revenue-agency/services/child-family-benefits/canada-child-benefit.html', 'cra'],
    ['ben_snap', 'SNAP (US) — general information', 'US', 'food', 'Nutrition assistance administered by state agencies; application and determination happen through the state.', 'Household composition, income, resources and immigration status categories matter. Only the state agency decides.', 'Varies by household and state', 'https://www.fns.usda.gov/snap/recipient/eligibility', 'snap'],
    ['ben_hud', 'HUD rental assistance (US) — general information', 'US', 'housing', 'Locally administered rental assistance through public housing agencies, including vouchers where available.', 'Local waiting lists and eligibility rules apply. Only the local agency decides.', 'Varies by program', 'https://www.hud.gov/topics/rental_assistance', 'hud'],
    ['ben_uk_uc', 'Universal Credit (UK) — general information', 'UK', 'income', 'A monthly payment for people on a low income or out of work, administered by the Department for Work and Pensions.', 'Eligibility depends on circumstances, savings and immigration status. Only the DWP decides.', 'Varies by circumstances', 'https://www.gov.uk/universal-credit', 'gov-uk-benefits'],
  ];
  for (const [slug, name, jur, cat, summary, criteria, amount, url, srcSlug] of benefits) {
    insert(driver, 'benefit_programs', {
      id: uid('ben'), slug, name, jurisdiction: jur, category: cat, summary, criteria, amount_note: amount,
      official_url: url, source_id: sourceIdBySlug.get(srcSlug) ?? null, verified_at: daysAgo(6), is_demo: 1,
    });
  }
  const benefitIds = driver.all<{ id: string; slug: string }>(`SELECT id, slug FROM benefit_programs`);
  const linc = benefitIds.find((b) => b.slug === 'ben_linc');
  if (linc) {
    insert(driver, 'saved_resources', {
      id: uid('sr'), profile_id: 'usr_nusrat', resource_type: 'benefit', resource_id: linc.id,
      note: 'Ask Bridges about language assessment booking.', created_at: daysAgo(5),
    });
  }
  insert(driver, 'saved_resources', {
    id: uid('sr'), profile_id: 'usr_nusrat', resource_type: 'job', resource_id: 'job_data_analyst',
    note: 'Nonprofit analytics role — good bridge into Canadian labour market.', created_at: daysAgo(6),
  });
  insert(driver, 'saved_resources', {
    id: uid('sr'), profile_id: 'usr_nusrat', resource_type: 'housing', resource_id: 'house_1',
    note: 'Compare lease start with expected arrival.', created_at: daysAgo(3),
  });

  /* --------------------------------- community -------------------------------- */
  const services = [
    ['svc_settlement', 'Newcomer settlement advising', 'settlement', 'One-to-one settlement planning, document orientation and referrals to funded services.', 'English, Bangla', 'Toronto', 'CA'],
    ['svc_employment', 'Employment readiness clinic', 'employment', 'Resume review, interview practice and employer connections for newcomers.', 'English, Bangla, Arabic', 'Toronto', 'CA'],
    ['svc_housing', 'Housing search support', 'housing', 'Help understanding leases, tenant rights and connecting to housing waitlists.', 'English, Bangla', 'Toronto', 'CA'],
    ['svc_legal_clinic', 'Legal information clinic (not legal advice)', 'legal', 'General information sessions and referrals to licensed professionals for case-specific advice.', 'English', 'Toronto', 'CA'],
  ];
  for (const [id, name, cat, desc, langs, city, country] of services) {
    insert(driver, 'nonprofit_services', {
      id, org_id: 'org_bridges', name, category: cat, description: desc, languages: langs, city, country,
      contact_email: 'services@bridges-demo.example', is_demo: 1,
    });
  }
  for (const [id, pid, svc, status, note, by, approved, created] of [
    ['ref_1', 'usr_nusrat', 'svc_employment', 'accepted', 'Employment clinic intake completed; matched with advisor.', 'usr_ayesha', 'usr_priya', daysAgo(12)],
    ['ref_2', 'usr_nusrat', 'svc_housing', 'awaiting_approval', 'Requested housing search support ahead of arrival.', 'usr_ayesha', null, daysAgo(2)],
  ]) {
    insert(driver, 'referrals', {
      id, org_id: 'org_bridges', profile_id: pid, service_id: svc, status, note, created_by: by,
      approved_by: approved, created_at: created, updated_at: t0,
    });
  }
  const events = [
    ['evt_resume', 'Resume clinic for newcomers', 'Bring a draft resume for a 20-minute review with a volunteer advisor.', daysFromNow(4), 'Toronto', 'CA', 'in_person', 24, 18],
    ['evt_finance', 'Careers in Canadian finance: newcomer panel', 'A panel discussion about credential recognition and hiring expectations in finance roles.', daysFromNow(9), 'Toronto', 'CA', 'hybrid', 60, 41],
    ['evt_bangla', 'Bangla-speaking newcomer circle', 'Monthly peer support circle facilitated in Bangla.', daysFromNow(12), 'Toronto', 'CA', 'in_person', 20, 14],
    ['evt_online', 'Online: understanding your lease', 'A general information session about leases, deposits and tenant responsibilities.', daysFromNow(6), null, 'CA', 'online', 100, 63],
  ];
  for (const [id, title, desc, starts, city, country, format, cap, reg] of events) {
    insert(driver, 'community_events', {
      id, org_id: 'org_bridges', title, description: desc, starts_at: starts, city, country, format,
      capacity: cap, registered: reg, is_demo: 1, moderation_status: 'approved',
    });
  }

  /* ------------------------------------ AI ------------------------------------ */
  insert(driver, 'ai_conversations', {
    id: 'conv_nusrat_1', profile_id: 'usr_nusrat', title: 'Next steps for my Express Entry file',
    created_at: daysAgo(4), updated_at: daysAgo(1), cleared_at: null, retention: 'standard',
  });
  const msgs = [
    ['user', 'What should I do next?', null, null, daysAgo(4)],
    ['assistant', `Here is what matters most in your file this week.

**1. Unblock the credential assessment (highest impact)**
Your ECA case is waiting on an institution-sealed transcript. The provider will not accept a copy you send yourself. Contact the University of Dhaka registrar and ask them to send it directly.

**2. Refresh your proof of funds**
Your bank statement expires in 12 days. Request a new 6-month statement so the package stays current.

**3. Request the police certificate**
This is still missing from your Express Entry checklist and often has the longest lead time.

**What I did not decide for you:** I am not assessing your eligibility or predicting an outcome. Requirements and deadlines must be confirmed on the official IRCC page for your program.`, 'community_case_manager', JSON.stringify([{ title: 'Express Entry: how the application process is organised', source: 'IRCC', url: 'https://www.canada.ca/en/immigration-refugees-citizenship.html', verified_at: daysAgo(6) }]), daysAgo(4)],
    ['user', 'Which documents are missing?', null, null, daysAgo(3)],
    ['assistant', `Across your three cases, these required items are still missing:

• **ECA case** — official transcripts (institution-sealed), certified translation
• **Express Entry case** — ECA report (blocked by the above), police certificate
• **Spousal open work permit** — nothing missing; the package is ready for professional review

Two uploaded items need attention: your degree certificate has an extraction field awaiting your review, and the bank statement expires in 12 days.`, 'immigration_case', JSON.stringify([{ title: 'Educational Credential Assessment (ECA)', source: 'WES', url: 'https://www.wes.org/ca/', verified_at: daysAgo(6) }]), daysAgo(3)],
    ['user', 'Create a 30-day English plan', null, null, daysAgo(2)],
    ['assistant', `A 30-day plan built around your stated goal — workplace-ready interview English in finance.

**Days 1–10 — Foundation:** 15 min/day on "Introducing your role in one minute" and "Explaining a variance in results". Record yourself once and compare to the model answer.

**Days 11–20 — Interview structure:** Two interview-lab sessions per week using STAR answers for credit-risk examples. Focus on numbers: say the figure, then the meaning.

**Days 21–30 — Pressure practice:** Three timed mock interviews, one rental/healthcare scenario, and a review of your two weakest recordings.

I have added the first three practice items as tasks. Pronunciation scoring and audio feedback are not available in this build — practice is text-based.`, 'language', JSON.stringify([{ title: 'Language tests and language assessment: how to plan', source: 'IRCC', url: 'https://www.canada.ca/en/immigration-refugees-citizenship.html', verified_at: daysAgo(6) }]), daysAgo(2)],
    ['user', 'Summarize my progress', null, null, daysAgo(1)],
    ['assistant', `**Progress summary — Nusrat Jahan**

• Journey stage: Application & documentation (42% through your milestone set)
• Cases: 3 active. Express Entry in progress, ECA waiting on documents, work permit package ready for review.
• Documents: 9 uploaded, 2 flagged for attention, 2 required items missing.
• Career: 6 skills mapped, 4 applications tracked, 1 interview completed.
• Language: 4 of 8 planned lessons done; strongest scores in grammar (91) and workplace intros (88).
• Community: 1 referral accepted, 1 awaiting approval.

**Next best actions:** transcript request, fresh bank statement, police certificate.`, 'community_case_manager', JSON.stringify([{ title: 'Digonto journey data', source: 'Your records', url: '', verified_at: daysAgo(0) }]), daysAgo(1)],
  ];
  for (const [role, content, agent, sources, created] of msgs) {
    insert(driver, 'ai_messages', {
      id: uid('msg'), conversation_id: 'conv_nusrat_1', role, content, agent_slug: agent, sources_json: sources,
      context_json: JSON.stringify({ scope: 'profile:usr_nusrat', records: 5 }), confidence: role === 'assistant' ? 0.86 : null,
      approval_id: null, is_simulated: 1, created_at: created,
    });
  }

  const agents = [
    ['immigration_case', 'Immigration Case Agent', 'Case organisation, checklists, verified deadlines and general information.', 'Own cases, checklist state, document metadata, IRCC/USCIS/GOV.UK knowledge.', JSON.stringify(['cases.read.own', 'documents.read.metadata', 'knowledge.search', 'tasks.create']), 'Escalate case-specific legal questions to an authorized professional. Never determines eligibility.'],
    ['career', 'Career Agent', 'Job discovery, CV improvement, cover letters, interview practice and skills planning.', 'Career profile, employment history, skills, saved jobs, applications.', JSON.stringify(['career.read.own', 'jobs.read', 'applications.write.own', 'knowledge.search']), 'Never submits an application or contacts an employer without explicit approval.'],
    ['credential', 'Credential Agent', 'Explains evaluation and licensing processes and organises checklists.', 'Education records, credential evaluations, knowledge base.', JSON.stringify(['credentials.read.own', 'knowledge.search', 'tasks.create']), 'Never states an equivalency outcome. Refers to designated evaluators and regulators.'],
    ['language', 'Language Agent', 'ESL practice, grammar, translation, exercises and study planning.', 'Learning progress, language goals, saved scenarios.', JSON.stringify(['learning.read.own', 'learning.write.own', 'knowledge.search']), 'Text-only practice. No pronunciation scoring in this build.'],
    ['housing', 'Housing Agent', 'Rental terms, housing checklists and comparison of saved options.', 'Housing preferences, saved listings (synthetic), checklists.', JSON.stringify(['housing.read.own', 'housing.write.own', 'knowledge.search']), 'Never invents availability or prices. All listings labelled synthetic.'],
    ['benefits', 'Benefits Agent', 'Sourced program discovery and application preparation.', 'Saved resources, jurisdiction, benefit catalogue, knowledge base.', JSON.stringify(['benefits.read', 'saved.write.own', 'knowledge.search']), 'Never determines eligibility or amounts. Directs to official channels.'],
    ['community_case_manager', 'Community & Case Manager Agent', 'Coordinates specialist agents, goals, tasks and next steps.', 'Journey, goals, tasks, cases (summary), referrals, notifications.', JSON.stringify(['journey.read.own', 'tasks.write.own', 'agents.invoke', 'memory.read.own']), 'Requests human approval for any external or irreversible action.'],
  ];
  for (const [slug, name, role, scope, tools, escalation] of agents) {
    insert(driver, 'ai_agents', { id: uid('agent'), slug, name, role, scope, tools_json: tools, escalation, enabled: 1, version: '1.0.0' });
  }

  const execs = [
    ['community_case_manager', 'conv_nusrat_1', 'usr_nusrat', 'next_steps', ['intent:next_steps', 'permission:pass', 'context:journey,tasks,cases,documents', 'agents:immigration_case,community_case_manager', 'knowledge:2 sources', 'validate:pass', 'audit:written'], 'completed', 'Prioritised 3 next actions from case and document state.', 420, daysAgo(4)],
    ['immigration_case', 'conv_nusrat_1', 'usr_nusrat', 'missing_documents', ['intent:documents_missing', 'permission:pass', 'context:checklists,documents', 'knowledge:1 source', 'validate:pass'], 'completed', 'Listed 4 missing required items across 3 cases.', 310, daysAgo(3)],
    ['language', 'conv_nusrat_1', 'usr_nusrat', 'learning_plan', ['intent:learning_plan', 'permission:pass', 'context:learning_progress', 'knowledge:1 source', 'approval:not_required', 'action:tasks.create x3'], 'completed', 'Generated 30-day plan and created 3 practice tasks.', 280, daysAgo(2)],
    ['career', null, 'usr_nusrat', 'cv_improvement', ['intent:cv_improve', 'permission:pass', 'context:career_profile,skills,job', 'knowledge:1 source', 'approval:required', 'action:cv.update'], 'awaiting_approval', 'Proposed CV summary rewrite; awaiting user approval.', 350, daysAgo(1)],
  ];
  for (const [agent, conv, pid, intent, steps, status, summary, latency, created] of execs) {
    insert(driver, 'agent_executions', {
      id: uid('exec'), agent_slug: agent, conversation_id: conv, profile_id: pid, intent,
      steps_json: JSON.stringify(steps), status, output_summary: summary, latency_ms: latency,
      approval_id: status === 'awaiting_approval' ? 'apr_cv' : null, created_at: created,
    });
  }

  /* ---------------------------------- memory ---------------------------------- */
  const memories = [
    ['preference', 'preferred_language', 'English for documents; Bangla for explanations when stressed', 'onboarding', 0.95, daysAgo(60)],
    ['goal', 'primary_goal', 'Move to Canada with family and work in financial analysis', 'onboarding', 0.98, daysAgo(60)],
    ['preference', 'communication_style', 'Prefers short, prioritised action lists with the reason for each step', 'conversation', 0.8, daysAgo(20)],
    ['career_interest', 'target_roles', 'Financial Analyst, Data Analyst, FP&A Analyst', 'career_profile', 0.9, daysAgo(30)],
    ['learning_history', 'strongest_topics', 'Grammar tense drills, workplace introductions', 'learning_progress', 0.85, daysAgo(5)],
    ['case_context', 'blocking_item', 'ECA transcripts must be sent by the institution', 'case_note', 0.92, daysAgo(4)],
  ];
  for (const [type, key, value, source, conf, created] of memories) {
    insert(driver, 'memory_records', {
      id: uid('mem'), profile_id: 'usr_nusrat', org_id: null, type, key, value, source, confidence: conf,
      retention: 'standard', created_at: created, updated_at: created, deleted_at: null,
    });
  }

  /* --------------------------------- workflows -------------------------------- */
  const workflows = [
    ['wf_case_created', 'Case created → verified checklist → missing-document tasks', 'When a case is created, retrieve the verified checklist template, compare against uploaded documents, create tasks for gaps and notify the user.', 'case.created', JSON.stringify({ caseCategory: 'immigration' }), JSON.stringify([
      { key: 'retrieve_checklist', label: 'Retrieve verified checklist template', type: 'read', requiresApproval: false },
      { key: 'compare_documents', label: 'Compare checklist against uploaded documents', type: 'read', requiresApproval: false },
      { key: 'create_tasks', label: 'Create missing-document tasks', type: 'write', requiresApproval: false },
      { key: 'notify', label: 'Notify user', type: 'notify', requiresApproval: false },
    ]), 1, 0],
    ['wf_job_saved', 'Job saved → analyse → CV suggestions → approval → track', 'When a job is saved, analyse the description, compare with the CV, propose edits and require approval before tracking the application.', 'job.saved', null, JSON.stringify([
      { key: 'analyse_job', label: 'Analyse job description', type: 'read', requiresApproval: false },
      { key: 'compare_cv', label: 'Compare CV and skills', type: 'read', requiresApproval: false },
      { key: 'propose_edits', label: 'Propose CV edits', type: 'write', requiresApproval: true },
      { key: 'track', label: 'Track application after approval', type: 'write', requiresApproval: true },
    ]), 1, 1],
    ['wf_learning_goal', 'Learning goal → plan → schedule → track → adapt', 'When a learning goal is set, generate a plan, schedule practice, track progress and adapt the next block.', 'learning.goal_set', null, JSON.stringify([
      { key: 'build_plan', label: 'Build plan from goal and current level', type: 'read', requiresApproval: false },
      { key: 'schedule', label: 'Schedule practice sessions as tasks', type: 'write', requiresApproval: false },
      { key: 'track', label: 'Track completion and scores', type: 'read', requiresApproval: false },
      { key: 'adapt', label: 'Adapt next block', type: 'write', requiresApproval: false },
    ]), 1, 0],
    ['wf_deadline', 'Verified deadline approaching → reminder → acknowledgement → audit', 'When a verified deadline is within 14 days, send a reminder, require acknowledgement and record an audit event.', 'deadline.approaching', JSON.stringify({ days: 14 }), JSON.stringify([
      { key: 'verify_deadline', label: 'Confirm deadline is verified and sourced', type: 'read', requiresApproval: false },
      { key: 'remind', label: 'Send in-app reminder', type: 'notify', requiresApproval: false },
      { key: 'acknowledge', label: 'Request user acknowledgement', type: 'approval', requiresApproval: true },
      { key: 'audit', label: 'Write audit event', type: 'audit', requiresApproval: false },
    ]), 1, 1],
    ['wf_housing', 'Housing preferences → authorised listings → compare → next step', 'When preferences change, retrieve authorised listings, compare against budget and constraints, and propose a next step.', 'housing.preferences_changed', null, JSON.stringify([
      { key: 'retrieve', label: 'Retrieve authorised listings', type: 'read', requiresApproval: false },
      { key: 'compare', label: 'Compare against budget and accessibility', type: 'read', requiresApproval: false },
      { key: 'propose', label: 'Propose next step (viewing or inquiry)', type: 'write', requiresApproval: true },
    ]), 1, 1],
  ];
  for (const [slug, name, desc, trigger, cfg, steps, enabled, approval] of workflows) {
    insert(driver, 'workflows', {
      id: uid('wf'), slug, name, description: desc, trigger_type: trigger, trigger_config: cfg,
      steps_json: steps, enabled, requires_approval: approval, org_id: null, created_at: daysAgo(40),
    });
  }
  const wfIds = new Map<string, string>();
  for (const r of driver.all<{ id: string; slug: string }>(`SELECT id, slug FROM workflows`)) wfIds.set(r.slug, r.id);

  const wfExecs: Array<[string, string, string, number, string[], string, string]> = [
    ['wf_case_created', 'usr_nusrat', 'completed', 4, ['retrieve_checklist: 6 required items', 'compare_documents: 2 missing, 2 uploaded', 'create_tasks: 2 tasks', 'notify: 1 notification'], 'Case created from Express Entry template', daysAgo(45)],
    ['wf_deadline', 'usr_nusrat', 'awaiting_approval', 2, ['verify_deadline: passport expiry verified', 'remind: notification sent', 'acknowledge: waiting'], 'Passport expiry within threshold', daysAgo(3)],
    ['wf_housing', 'usr_nusrat', 'completed', 3, ['retrieve: 5 listings', 'compare: 2 within budget', 'propose: viewing suggestion'], 'Preferences updated', daysAgo(2)],
  ];
  for (const [slug, pid, status, step, steps, note, started] of wfExecs) {
    insert(driver, 'workflow_executions', {
      id: uid('wfx'), workflow_id: wfIds.get(slug)!, profile_id: pid, status, current_step: step,
      steps_json: JSON.stringify(steps), trigger_note: note, started_at: started,
      finished_at: status === 'completed' ? started : null, error: null, approval_id: null,
    });
  }

  /* --------------------------------- approvals -------------------------------- */
  const approvals = [
    ['apr_cv', 'usr_nusrat', 'cv.update', 'career_profile', 'usr_nusrat', 'Update CV summary with a Canadian-market version suggested by the Career agent.', JSON.stringify({ before: 'Six years in corporate banking credit analysis and portfolio reporting.', after: 'Financial analyst with 6 years in credit risk and portfolio reporting, building SQL and Power BI capability for Canadian finance teams.' }), 'medium', 'pending', 'career', null, null, daysAgo(1)],
    ['apr_ref', 'usr_nusrat', 'referral.send', 'referral', 'ref_2', 'Send housing support referral to Bridges Resettlement Network.', JSON.stringify({ service: 'Housing search support', consent: 'User requested support in onboarding' }), 'medium', 'pending', 'usr_ayesha', null, null, daysAgo(2)],
    ['apr_share', 'usr_nusrat', 'application.share', 'job_application', 'app_data', 'Share application profile and CV with Meridian Talent Partners for the Data Analyst role.', JSON.stringify({ employer: 'Bridges Resettlement Network via Meridian', fields: ['name', 'CV', 'skills'] }), 'high', 'approved', 'usr_nusrat', 'usr_nusrat', 'User consented during application.', daysAgo(6)],
  ];
  for (const [id, pid, action, targetType, targetId, summary, payload, risk, status, requestedBy, decidedBy, note, created] of approvals) {
    insert(driver, 'approval_requests', {
      id, profile_id: pid, org_id: null, action_type: action, target_type: targetType, target_id: targetId,
      summary, payload_json: payload, risk, status, requested_by: requestedBy, decided_by: decidedBy,
      decided_at: decidedBy ? created : null, decision_note: note, created_at: created,
    });
  }

  /* -------------------------------- notifications ------------------------------ */
  const notifs = [
    ['usr_nusrat', 'deadline', 'Bank statement expires in 12 days', 'Upload a fresh 6-month statement to keep your Express Entry package current.', '/app/documents', 'warning', daysAgo(1)],
    ['usr_nusrat', 'case', 'Work permit package ready for review', 'Northline Immigration Law marked your spousal open work permit package as ready for review.', '/app/cases/case_wp', 'info', daysAgo(2)],
    ['usr_nusrat', 'document', 'Extraction needs your review', 'One field on your degree certificate has low confidence and needs confirmation.', '/app/documents/doc_degree', 'warning', daysAgo(3)],
    ['usr_nusrat', 'ai', 'Career agent proposed a CV update', 'Approve or reject the suggested summary before it is applied.', '/app/career', 'info', daysAgo(1)],
    ['usr_nusrat', 'community', 'Referral awaiting approval', 'Your housing support referral is waiting for organization approval.', '/app/community', 'info', daysAgo(2)],
  ];
  for (const [pid, type, title, body, href, sev, created] of notifs) {
    insert(driver, 'notifications', {
      id: uid('ntf'), profile_id: pid, type, title, body, href, severity: sev, read_at: null, created_at: created,
    });
  }

  /* ---------------------------------- audit ----------------------------------- */
  const auditRows = [
    ['usr_nusrat', 'immigrant', null, 'auth.login', 'session', null, { method: 'demo' }, daysAgo(1)],
    ['usr_nusrat', 'immigrant', null, 'document.upload', 'document', 'doc_degree', { category: 'education', size: 688000 }, daysAgo(26)],
    ['usr_farhan', 'professional', 'org_northline', 'document.access', 'document', 'doc_degree', { reason: 'case_review' }, daysAgo(25)],
    ['usr_farhan', 'professional', 'org_northline', 'case.status_changed', 'case', 'case_eca', { from: 'IN_PROGRESS', to: 'WAITING_FOR_DOCUMENTS' }, daysAgo(4)],
    ['usr_nusrat', 'immigrant', null, 'ai.tool_use', 'agent', 'immigration_case', { tools: ['cases.read.own', 'knowledge.search'] }, daysAgo(3)],
    ['usr_nusrat', 'immigrant', null, 'approval.requested', 'approval', 'apr_cv', { action: 'cv.update', risk: 'medium' }, daysAgo(1)],
    ['usr_nusrat', 'immigrant', null, 'workflow.executed', 'workflow', 'wf_deadline', { status: 'awaiting_approval' }, daysAgo(3)],
    ['usr_admin', 'platform_admin', 'org_platform', 'admin.source_verified', 'knowledge_source', 'ircc', { verified_at: daysAgo(6) }, daysAgo(6)],
    ['usr_priya', 'org_admin', 'org_bridges', 'referral.created', 'referral', 'ref_2', { service: 'svc_housing' }, daysAgo(2)],
    ['usr_daniel', 'recruiter', 'org_meridian', 'application.view', 'job_application', 'app_data', { consent: true }, daysAgo(5)],
    ['usr_rafiq', 'immigrant', null, 'auth.login', 'session', null, { method: 'demo' }, daysAgo(2)],
    ['usr_nusrat', 'immigrant', null, 'export.requested', 'profile', 'usr_nusrat', { format: 'json' }, daysAgo(15)],
    ['usr_farhan', 'professional', 'org_northline', 'case.note_added', 'case', 'case_ee', { visibility: 'shared' }, daysAgo(6)],
    ['usr_nusrat', 'immigrant', null, 'memory.created', 'memory', 'mem_pref', { type: 'preference' }, daysAgo(20)],
    ['usr_admin', 'platform_admin', 'org_platform', 'admin.agent_registry_view', 'agent', null, { count: 7 }, daysAgo(5)],
    ['anonymous', 'anonymous', null, 'security.forbidden_access', 'case', 'case_rafiq', { reason: 'cross_tenant_attempt_blocked' }, daysAgo(7)],
  ];
  for (const [actor, role, org, action, etype, eid, meta, created] of auditRows) {
    insert(driver, 'audit_logs', {
      id: uid('aud'), actor_id: actor, actor_role: role, org_id: org, action, entity_type: etype, entity_id: eid,
      metadata_json: JSON.stringify(meta), ip: '203.0.113.42', user_agent: 'DigontoDemo/1.0', created_at: created,
    });
  }

  seedKnowledge(driver);
  return { seeded: true };
}
