import {
  LayoutDashboard, Route as RouteIcon, FolderOpen, FileText, Briefcase, GraduationCap, Languages,
  Home, HandCoins, Users, Bot, BookOpen, Workflow, Settings, ShieldCheck, Presentation, Rocket,
  Network, Database, Lock, Gavel, ScrollText, FileCode2, BookMarked, ClipboardList, Building2, UserCog,
} from 'lucide-react';

export interface NavItem {
  to: string;
  label: string;
  labelBn?: string;
  icon: any;
  end?: boolean;
  roles?: string[];
}

export const APP_NAV: Array<{ group: string; groupBn: string; items: NavItem[] }> = [
  {
    group: 'Workspace',
    groupBn: 'কর্মক্ষেত্র',
    items: [
      { to: '/app', label: 'Overview', labelBn: 'সারসংক্ষেপ', icon: LayoutDashboard, end: true },
      { to: '/app/journey', label: 'Journey', labelBn: 'যাত্রা', icon: RouteIcon },
      { to: '/app/cases', label: 'Cases', labelBn: 'মামলা', icon: FolderOpen },
      { to: '/app/documents', label: 'Documents', labelBn: 'ডকুমেন্ট', icon: FileText },
    ],
  },
  {
    group: 'Growth',
    groupBn: 'অগ্রগতি',
    items: [
      { to: '/app/career', label: 'Career', labelBn: 'কর্মজীবন', icon: Briefcase },
      { to: '/app/credentials', label: 'Credentials', labelBn: 'শিক্ষাগত যোগ্যতা', icon: GraduationCap },
      { to: '/app/language', label: 'Language', labelBn: 'ভাষা', icon: Languages },
    ],
  },
  {
    group: 'Settlement',
    groupBn: 'বসতি',
    items: [
      { to: '/app/housing', label: 'Housing', labelBn: 'আবাসন', icon: Home },
      { to: '/app/benefits', label: 'Benefits', labelBn: 'সুবিধা', icon: HandCoins },
      { to: '/app/community', label: 'Community', labelBn: 'কমিউনিটি', icon: Users },
    ],
  },
  {
    group: 'Intelligence',
    groupBn: 'বুদ্ধিমত্তা',
    items: [
      { to: '/app/agents', label: 'Agents', labelBn: 'এজেন্ট', icon: Bot },
      { to: '/app/knowledge', label: 'Knowledge', labelBn: 'জ্ঞানভান্ডার', icon: BookOpen },
      { to: '/app/automations', label: 'Automations', labelBn: 'অটোমেশন', icon: Workflow },
    ],
  },
  {
    group: 'Control',
    groupBn: 'নিয়ন্ত্রণ',
    items: [
      { to: '/app/portal', label: 'Portal', labelBn: 'পোর্টাল', icon: Building2, roles: ['professional', 'case_worker', 'recruiter', 'org_admin'] },
      { to: '/app/approvals', label: 'Approvals', labelBn: 'অনুমোদন', icon: ClipboardList },
      { to: '/app/admin', label: 'Admin console', labelBn: 'প্রশাসন', icon: UserCog, roles: ['platform_admin', 'org_admin'] },
      { to: '/app/settings', label: 'Settings', labelBn: 'সেটিংস', icon: Settings },
    ],
  },
];

export const PUBLIC_ROUTES = [
  { to: '/', label: 'Landing', icon: Rocket, group: 'Experience', desc: 'Product landing page' },
  { to: '/app', label: 'Application', icon: LayoutDashboard, group: 'Experience', desc: 'Main workspace (demo sign-in available)' },
  { to: '/demo-user', label: 'Demo user', icon: Users, group: 'Experience', desc: 'Guided synthetic immigrant journey' },
  { to: '/demo-admin', label: 'Demo admin', icon: ShieldCheck, group: 'Experience', desc: 'Synthetic admin workflows' },
  { to: '/presentation', label: 'Presentation', icon: Presentation, group: 'Narrative', desc: 'Guided 3-minute product walkthrough' },
  { to: '/pitchdeck', label: 'Pitch deck', icon: Rocket, group: 'Narrative', desc: '12-slide investor-style deck' },
  { to: '/architecture', label: 'Architecture', icon: Network, group: 'Technical', desc: 'System, data and agent architecture' },
  { to: '/data', label: 'Data model', icon: Database, group: 'Technical', desc: 'Schema, dictionary and data flows' },
  { to: '/security', label: 'Security', icon: Lock, group: 'Trust', desc: 'Threat model, RBAC and responsible AI' },
  { to: '/admin', label: 'Governance', icon: Gavel, group: 'Trust', desc: 'Public-safe governance overview' },
  { to: '/audit', label: 'Audit trail', icon: ScrollText, group: 'Trust', desc: 'Searchable synthetic audit log' },
  { to: '/prompt', label: 'Master prompt', icon: FileCode2, group: 'Delivery', desc: 'The exact build brief' },
  { to: '/docs', label: 'Documentation', icon: BookMarked, group: 'Delivery', desc: 'Product, technical and limitations docs' },
];

export const DEMO_STEPS = [
  { path: '/app', label: 'Overview', note: 'Journey stage, next actions, document gaps and deadlines at a glance.' },
  { path: '/app/journey', label: 'Journey', note: 'Six configurable stages, milestones and goals.' },
  { path: '/app/cases', label: 'Cases', note: 'Three connected cases with readiness scoring.' },
  { path: '/app/documents', label: 'Documents', note: 'Missing documents, expiry risk and extraction review.' },
  { path: '/app/credentials', label: 'Credentials', note: 'ECA checklist — no equivalency claims.' },
  { path: '/app/career', label: 'Career', note: 'CV improvement gated behind approval.' },
  { path: '/app/language', label: 'Language', note: '30-day plan grounded in real progress.' },
  { path: '/app/housing', label: 'Housing', note: 'Synthetic listings, clearly labelled.' },
  { path: '/app/benefits', label: 'Benefits', note: 'Sourced criteria, no eligibility decisions.' },
  { path: '/app/community', label: 'Community', note: 'Referral request with organization approval.' },
  { path: '/app/agents', label: 'Agents', note: 'Seven specialist agents and execution traces.' },
  { path: '/app/automations', label: 'Automations', note: 'Workflows with approval gates.' },
];
