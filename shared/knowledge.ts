import type { SqlDriver } from './db';
import { uid, nowIso, daysAgo } from './db';

/**
 * Curated knowledge base. Entries are general public information with a source URL,
 * jurisdiction and verification date. They are DEMO references: the app always shows the
 * source + date and instructs the user to confirm on the official page. Digonto never
 * presents these as legal advice or as a determination of eligibility.
 */

export interface SourceSeed {
  slug: string;
  name: string;
  publisher: string;
  jurisdiction: string;
  url: string;
  type: 'government' | 'institution' | 'nonprofit' | 'standard';
  notes: string;
}

export const SOURCES: SourceSeed[] = [
  {
    slug: 'ircc',
    name: 'Immigration, Refugees and Citizenship Canada (IRCC)',
    publisher: 'Government of Canada',
    jurisdiction: 'CA',
    url: 'https://www.canada.ca/en/immigration-refugees-citizenship.html',
    type: 'government',
    notes: 'Primary official source for Canadian immigration programs, forms and processing information.',
  },
  {
    slug: 'job-bank-ca',
    name: 'Job Bank',
    publisher: 'Government of Canada',
    jurisdiction: 'CA',
    url: 'https://www.jobbank.gc.ca/',
    type: 'government',
    notes: 'Official Canadian job board and labour market information.',
  },
  {
    slug: 'wes',
    name: 'World Education Services (WES)',
    publisher: 'WES',
    jurisdiction: 'CA',
    url: 'https://www.wes.org/ca/',
    type: 'institution',
    notes: 'Designated credential assessment provider for Canada. Digonto does not issue equivalency decisions.',
  },
  {
    slug: 'cicic',
    name: 'CICIC — Canadian Information Centre for International Credentials',
    publisher: 'CICIC',
    jurisdiction: 'CA',
    url: 'https://www.cicic.ca/',
    type: 'institution',
    notes: 'Directory of Canadian credential assessment and recognition bodies.',
  },
  {
    slug: 'cra',
    name: 'Canada Revenue Agency — Social Insurance Number',
    publisher: 'Government of Canada',
    jurisdiction: 'CA',
    url: 'https://www.canada.ca/en/employment-social-development/services/sin.html',
    type: 'government',
    notes: 'Official information for obtaining a Social Insurance Number.',
  },
  {
    slug: 'cmhc',
    name: 'Canada Mortgage and Housing Corporation (CMHC)',
    publisher: 'Government of Canada',
    jurisdiction: 'CA',
    url: 'https://www.cmhc-schl.gc.ca/',
    type: 'government',
    notes: 'Housing information, rental guidance and affordability programs.',
  },
  {
    slug: 'gov-uk-visas',
    name: 'GOV.UK — Visas and immigration',
    publisher: 'UK Government',
    jurisdiction: 'UK',
    url: 'https://www.gov.uk/browse/visas-immigration',
    type: 'government',
    notes: 'Official UK visa routes, fees and requirements.',
  },
  {
    slug: 'ecctis',
    name: 'Ecctis (formerly UK NARIC)',
    publisher: 'Ecctis',
    jurisdiction: 'UK',
    url: 'https://www.ecctis.com/',
    type: 'institution',
    notes: 'UK qualifications recognition service. Digonto does not produce comparability statements.',
  },
  {
    slug: 'gov-uk-benefits',
    name: 'GOV.UK — Benefits',
    publisher: 'UK Government',
    jurisdiction: 'UK',
    url: 'https://www.gov.uk/browse/benefits',
    type: 'government',
    notes: 'Official UK benefits guidance and eligibility tools.',
  },
  {
    slug: 'uscis',
    name: 'U.S. Citizenship and Immigration Services (USCIS)',
    publisher: 'U.S. Department of Homeland Security',
    jurisdiction: 'US',
    url: 'https://www.uscis.gov/',
    type: 'government',
    notes: 'Official US immigration forms, fees and case status tools.',
  },
  {
    slug: 'usajobs',
    name: 'USAJOBS',
    publisher: 'U.S. Office of Personnel Management',
    jurisdiction: 'US',
    url: 'https://www.usajobs.gov/',
    type: 'government',
    notes: 'Official US federal job listings.',
  },
  {
    slug: 'snap',
    name: 'SNAP — Supplemental Nutrition Assistance Program',
    publisher: 'USDA Food and Nutrition Service',
    jurisdiction: 'US',
    url: 'https://www.fns.usda.gov/snap/recipient/eligibility',
    type: 'government',
    notes: 'Official SNAP eligibility information. Eligibility decisions are made by the state agency.',
  },
  {
    slug: 'hud',
    name: 'U.S. Department of Housing and Urban Development (HUD)',
    publisher: 'HUD',
    jurisdiction: 'US',
    url: 'https://www.hud.gov/topics/rental_assistance',
    type: 'government',
    notes: 'Official US rental assistance information.',
  },
  {
    slug: 'ilo-fair-recruitment',
    name: 'ILO — General principles and operational guidelines for fair recruitment',
    publisher: 'International Labour Organization',
    jurisdiction: 'GLOBAL',
    url: 'https://www.ilo.org/',
    type: 'standard',
    notes: 'International standards on fair recruitment and migrant worker protection.',
  },
];

export interface DocSeed {
  slug: string;
  source: string;
  title: string;
  jurisdiction: string;
  category: string;
  body: string;
  tags: string;
}

export const DOCS: DocSeed[] = [
  {
    slug: 'express-entry-overview',
    source: 'ircc',
    title: 'Express Entry: how the application process is organised',
    jurisdiction: 'CA',
    category: 'immigration',
    tags: 'express entry permanent residence profile crs invitation',
    body: `Express Entry is an online system used by IRCC to manage applications for certain economic immigration programs, including the Canadian Experience Class, the Federal Skilled Worker Program and the Federal Skilled Trades Program.

A typical sequence is: (1) confirm which program you may qualify for using IRCC's official eligibility tools; (2) create an online profile; (3) if invited, receive an Invitation to Apply (ITA); (4) submit a complete application with supporting documents inside the deadline stated in the invitation; (5) provide biometrics and medical information if requested; (6) respond to any requests for additional documents.

Important: IRCC publishes program requirements, document checklists and processing times on its own pages, and these change. Digonto shows general organisation of the process only. It does not determine eligibility, calculate a Comprehensive Ranking System score as an official result, or predict an invitation. Always confirm requirements on the official IRCC page for your program and stream.

Documents commonly requested include identity and travel documents, police certificates, medical examination results, proof of funds, language test results and educational credential assessments. Exact requirements depend on the program and personal circumstances.`,
  },
  {
    slug: 'eca-process',
    source: 'wes',
    title: 'Educational Credential Assessment (ECA): what it is and how it is requested',
    jurisdiction: 'CA',
    category: 'credentials',
    tags: 'eca credential assessment education equivalency wes documents',
    body: `An Educational Credential Assessment (ECA) is a report from a designated organisation that compares a foreign educational credential to a Canadian credential. IRCC uses ECAs for some immigration programs, and some regulators or employers ask for one.

General steps: choose a designated assessment provider that is accepted for your purpose; create an account with the provider; request that your awarding institution send transcripts or documents directly in the format the provider requires; pay the provider's fee; wait for the report.

Digonto does not perform credential evaluation and cannot state an equivalency outcome. Only the designated provider issues the report. Providers publish their own document requirements, fees, timelines and validity periods, and these differ by provider. Confirm on the provider's official website and with any professional regulator that needs the assessment.

Common reasons an assessment is delayed: transcripts sent by the applicant instead of the institution, missing translations, name mismatches between documents, and incomplete secondary school records where required.`,
  },
  {
    slug: 'eca-designated-bodies',
    source: 'cicic',
    title: 'Finding a recognised credential assessment or recognition body',
    jurisdiction: 'CA',
    category: 'credentials',
    tags: 'credential recognition regulator licensing professional body',
    body: `Different purposes require different bodies. Immigration assessments are issued by providers designated for immigration. Professional licensing is handled by provincial or territorial regulators, which publish their own registration requirements.

A practical approach: identify the regulator for your occupation in the province or territory where you intend to work; read the registration or licensure page; list every document the regulator requires; check whether a credential assessment, language test, supervised practice, bridging program or examination is required; and confirm timelines and fees directly with the regulator.

Digonto can help you organise this checklist and keep track of what you have collected. It cannot confirm that a regulator will recognise a qualification, and it does not submit applications to regulators.`,
  },
  {
    slug: 'sin-application',
    source: 'cra',
    title: 'Social Insurance Number: why it matters for work in Canada',
    jurisdiction: 'CA',
    category: 'employment',
    tags: 'sin social insurance number work payroll bank',
    body: `A Social Insurance Number (SIN) is a nine-digit number required to work in Canada and to access some government programs. Employers use it for payroll and tax reporting.

The application is handled through the official Service Canada channel. You generally need proof of identity and immigration status, and the document requirements depend on your situation. Applications can be made in person at a Service Canada office or through the official online or mail process where available.

Protect your SIN: share it only with employers, financial institutions and government agencies that legitimately need it. Digonto never asks you to store your full SIN in the product; if a document contains it, keep the file private and mark it as sensitive.`,
  },
  {
    slug: 'job-bank-search',
    source: 'job-bank-ca',
    title: 'Using official job boards effectively during settlement',
    jurisdiction: 'CA',
    category: 'employment',
    tags: 'job search job bank official listings recruitment',
    body: `Official job boards such as Job Bank publish listings from employers and provide labour market information by region and occupation.

Practical search habits: search by the job title used locally rather than your home-country title; filter by location and language requirement; read the full posting for licensing or certification requirements; check whether the employer is listed as a legitimate business; and keep a record of where and when you applied.

Digonto's job listings are synthetic demo records and are labelled as such. They are not live vacancies and are not affiliated with any employer. For real opportunities use official boards and employer career pages, and never pay a fee to obtain a job offer.`,
  },
  {
    slug: 'rental-basics-ca',
    source: 'cmhc',
    title: 'Renting in Canada: what a lease usually contains',
    jurisdiction: 'CA',
    category: 'housing',
    tags: 'rent lease tenancy deposit landlord tenant rights',
    body: `A residential lease is a contract between a tenant and a landlord. It commonly states the parties, the address and unit, the rent amount and payment schedule, the start and end date, utilities included, and rules such as pets, guests and maintenance responsibilities.

Provincial and territorial residential tenancy laws govern deposits, rent increases, notice periods, repairs and eviction procedures, and they differ across the country. Before signing: read the whole agreement, confirm the total monthly cost including utilities and parking, ask for a receipt for any deposit, inspect the unit and record existing damage, and confirm who to contact for repairs.

Digonto's housing listings are synthetic demo records. Availability, prices and landlords are not real. Always verify a listing, visit the unit and never send money before viewing and confirming the landlord's identity through official channels.`,
  },
  {
    slug: 'settlement-services',
    source: 'ircc',
    title: 'Settlement services for newcomers',
    jurisdiction: 'CA',
    category: 'community',
    tags: 'settlement services newcomer language training employment help',
    body: `Settlement services help newcomers with information and orientation, language assessment and training, employment-related support, and community connections. Services are often delivered by community organisations funded through government programs.

Access usually starts with an assessment appointment at a local settlement agency. Bring identification and immigration documents. Services are commonly free for eligible newcomers, but eligibility rules and available programs depend on your status and location.

Digonto's community directory contains clearly labelled demo organisations. Real service providers can be found through official government settlement service directories.`,
  },
  {
    slug: 'language-assessment',
    source: 'ircc',
    title: 'Language tests and language assessment: how to plan',
    jurisdiction: 'CA',
    category: 'language',
    tags: 'ielts celpip language test clb english french assessment',
    body: `Many immigration streams and some employers ask for results from a designated language test. Tests differ in format, scoring and validity period, and immigration programs specify which tests and scores they accept.

Planning steps: confirm which test your program accepts; check the score or benchmark level required; book early because test dates can fill; prepare with practice material that matches the test format; and keep your original results in a safe place.

Language training is separate from testing. Community language classes and workplace language programs build fluency over time. Digonto's language module is practice and planning support; it is not an official test and does not issue a benchmark level.`,
  },
  {
    slug: 'skilled-worker-uk',
    source: 'gov-uk-visas',
    title: 'UK Skilled Worker route: structure of the process',
    jurisdiction: 'UK',
    category: 'immigration',
    tags: 'skilled worker visa certificate of sponsorship uk immigration',
    body: `The Skilled Worker route generally requires a job offer from an approved sponsor, a Certificate of Sponsorship from that employer, an eligible occupation, and meeting salary and English language requirements as set out by the Home Office.

The sequence is usually: secure a sponsoring job offer; receive the Certificate of Sponsorship; apply online and pay the application fee and immigration health surcharge where applicable; provide biometrics; and receive a decision.

Requirements, salary thresholds, fees and dependant rules change and are published by GOV.UK. Digonto provides general orientation and a document checklist template only. It does not assess eligibility or guarantee an outcome.`,
  },
  {
    slug: 'uk-qualification-recognition',
    source: 'ecctis',
    title: 'UK qualification recognition: when a comparability statement helps',
    jurisdiction: 'UK',
    category: 'credentials',
    tags: 'naric ecctis comparability statement uk qualification',
    body: `Some UK employers, universities and professional bodies ask for a statement comparing a non-UK qualification to UK levels. Ecctis (formerly UK NARIC) provides these services, and some regulated professions require recognition through their own regulator instead.

Check the specific requirement first: many employers accept original certificates and transcripts, while regulated professions publish their own recognition route. Digonto does not issue comparability statements and cannot state how a qualification will be recognised.`,
  },
  {
    slug: 'uscis-case-status',
    source: 'uscis',
    title: 'Checking a US immigration case and responding to requests',
    jurisdiction: 'US',
    category: 'immigration',
    tags: 'uscis receipt number case status rfe biometrics',
    body: `USCIS issues a receipt number for most filings. You can check case status through the official USCIS case status tool and read notices sent by mail or, where enabled, online.

If USCIS issues a Request for Evidence (RFE) or a Notice of Intent to Deny, the notice states what is required and the deadline. Respond through the channel and format the notice specifies, keep copies of everything submitted, and consider consulting a licensed attorney or accredited representative for case-specific questions.

Processing times and form fees are published by USCIS and change. Digonto provides general orientation only and never predicts an approval.`,
  },
  {
    slug: 'us-credential-evaluation',
    source: 'wes',
    title: 'Credential evaluation in the United States',
    jurisdiction: 'US',
    category: 'credentials',
    tags: 'credential evaluation usa nacés wes transcripts',
    body: `US employers, universities and licensing boards may ask for a credential evaluation from a member of a recognised association of evaluation services. The required type of evaluation (document-by-document, course-by-course, or an evaluation for a specific purpose) depends on who is asking.

Ask the requesting institution which evaluation type and which provider it accepts before paying for a report. Providers publish their own document and translation requirements. Digonto organises the checklist and tracks status but does not issue evaluations or guarantee recognition.`,
  },
  {
    slug: 'snap-eligibility-general',
    source: 'snap',
    title: 'SNAP: how eligibility is actually decided',
    jurisdiction: 'US',
    category: 'benefits',
    tags: 'snap food assistance eligibility state agency income',
    body: `SNAP is a federal nutrition assistance program administered by state agencies. Eligibility depends on factors such as household composition, income, resources, residency and immigration status categories, and some rules differ by state.

The official path is to use the USDA or state agency screening tool, then apply through the state agency. Only the state agency can determine eligibility and benefit amounts. Digonto never determines eligibility and never states an award amount; it helps you prepare questions and gather documents such as identification, income records and household information.`,
  },
  {
    slug: 'rental-assistance-us',
    source: 'hud',
    title: 'US rental assistance: how to look for help',
    jurisdiction: 'US',
    category: 'housing',
    tags: 'hud rental assistance section 8 public housing waitlist',
    body: `Rental assistance programs in the United States are administered by local public housing agencies (PHAs) and other local providers. Programs include public housing, housing choice vouchers and locally funded assistance. Availability depends on local waiting lists, which open and close.

To look for help: find your local PHA through HUD's official directory; check whether waiting lists are open; prepare identification, income and household documentation; and apply only through the official agency. Never pay a fee to join a waiting list.

Digonto's housing records are synthetic demo data and do not represent real availability.`,
  },
  {
    slug: 'fair-recruitment',
    source: 'ilo-fair-recruitment',
    title: 'Recognising fair recruitment and avoiding exploitation',
    jurisdiction: 'GLOBAL',
    category: 'employment',
    tags: 'fair recruitment fees exploitation scam employer',
    body: `International labour standards on fair recruitment state that workers should not be charged recruitment fees that shift the cost of hiring onto them, should receive accurate information about the job before moving, and should keep their own identity documents.

Warning signs include requests for payment to secure a job, pressure to sign documents you cannot read, requests to hand over your passport, and offers that arrive without a verifiable employer or contract.

If you are concerned about a specific offer, contact a relevant labour authority or a reputable support organisation in the destination country. Digonto can help you organise questions to ask and keep records, but it cannot verify an employer.`,
  },
];

export function seedKnowledge(driver: SqlDriver) {
  const verifiedAt = daysAgo(6);
  for (const s of SOURCES) {
    driver.run(
      `INSERT OR IGNORE INTO knowledge_sources (id, slug, name, publisher, jurisdiction, url, type, verified_at, status, notes)
       VALUES (?,?,?,?,?,?,?,?,?,?)`,
      [uid('src'), s.slug, s.name, s.publisher, s.jurisdiction, s.url, s.type, verifiedAt, 'active', s.notes],
    );
  }
  const sourceIdBySlug = new Map<string, string>();
  for (const row of driver.all<{ id: string; slug: string }>(`SELECT id, slug FROM knowledge_sources`)) {
    sourceIdBySlug.set(row.slug, row.id);
  }
  for (const d of DOCS) {
    const sourceId = sourceIdBySlug.get(d.source);
    if (!sourceId) continue;
    const id = uid('kdoc');
    driver.run(
      `INSERT OR IGNORE INTO knowledge_documents (id, source_id, slug, title, jurisdiction, category, body, tags, published_at, verified_at, is_official)
       VALUES (?,?,?,?,?,?,?,?,?,?,1)`,
      [id, sourceId, d.slug, d.title, d.jurisdiction, d.category, d.body, d.tags, verifiedAt, verifiedAt],
    );
    driver.run(`INSERT INTO knowledge_fts (doc_id, title, body, tags) VALUES (?,?,?,?)`, [
      id,
      d.title,
      d.body,
      d.tags,
    ]);
  }
}

export interface KnowledgeHit {
  id: string;
  slug: string;
  title: string;
  jurisdiction: string;
  category: string;
  excerpt: string;
  source_name: string;
  source_url: string;
  verified_at: string | null;
  is_official: number;
}

export function searchKnowledge(
  driver: SqlDriver,
  query: string,
  opts: { jurisdiction?: string; category?: string; limit?: number } = {},
): KnowledgeHit[] {
  const limit = opts.limit ?? 5;
  const clean = (query || '').replace(/[^\p{L}\p{N}\s]/gu, ' ').replace(/\s+/g, ' ').trim();
  let rows: any[] = [];
  if (clean) {
    const ftsQuery = clean
      .split(/\s+/)
      .filter((t) => t.length > 2)
      .map((t) => `"${t}"*`)
      .slice(0, 8)
      .join(' OR ');
    if (ftsQuery) {
      try {
        rows = driver.all(
          `SELECT k.*, s.name AS source_name, s.url AS source_url
           FROM knowledge_fts f
           JOIN knowledge_documents k ON k.id = f.doc_id
           JOIN knowledge_sources s ON s.id = k.source_id
           WHERE knowledge_fts MATCH ?
           ORDER BY bm25(knowledge_fts) ASC LIMIT 40`,
          [ftsQuery],
        );
      } catch {
        rows = [];
      }
    }
  }
  if (rows.length === 0) {
    const like = `%${clean.toLowerCase()}%`;
    rows = driver.all(
      `SELECT k.*, s.name AS source_name, s.url AS source_url
       FROM knowledge_documents k JOIN knowledge_sources s ON s.id = k.source_id
       WHERE lower(k.title) LIKE ? OR lower(k.body) LIKE ? OR lower(k.tags) LIKE ?
       ORDER BY k.verified_at DESC LIMIT 40`,
      [like, like, like],
    );
  }
  const filtered = rows.filter(
    (r) =>
      (!opts.jurisdiction || r.jurisdiction === opts.jurisdiction || r.jurisdiction === 'GLOBAL') &&
      (!opts.category || r.category === opts.category),
  );
  return filtered.slice(0, limit).map((r) => ({
    id: r.id,
    slug: r.slug,
    title: r.title,
    jurisdiction: r.jurisdiction,
    category: r.category,
    excerpt: buildExcerpt(r.body, clean),
    source_name: r.source_name,
    source_url: r.source_url,
    verified_at: r.verified_at,
    is_official: r.is_official,
  }));
}

export function buildExcerpt(body: string, query: string, len = 320): string {
  const terms = query.toLowerCase().split(/\s+/).filter((t) => t.length > 3);
  const lower = body.toLowerCase();
  let idx = -1;
  for (const t of terms) {
    idx = lower.indexOf(t);
    if (idx >= 0) break;
  }
  if (idx < 0) return body.slice(0, len) + (body.length > len ? '…' : '');
  const start = Math.max(0, idx - 120);
  const slice = body.slice(start, start + len);
  return (start > 0 ? '…' : '') + slice + (start + len < body.length ? '…' : '');
}

export function knowledgeSeedTimestamp() {
  return nowIso();
}
