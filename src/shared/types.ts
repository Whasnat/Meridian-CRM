export const DEAL_STAGES = [
  'Prospecting',
  'Qualification',
  'Proposal',
  'Negotiation',
  'Closed Won',
  'Closed Lost',
] as const;

export type DealStage = (typeof DEAL_STAGES)[number];

export const OPEN_DEAL_STAGES = [
  'Prospecting',
  'Qualification',
  'Proposal',
  'Negotiation',
] as const;

export const DEAL_STAGE_DEFAULT_PROBABILITY: Record<DealStage, number> = {
  Prospecting: 20,
  Qualification: 40,
  Proposal: 60,
  Negotiation: 80,
  'Closed Won': 100,
  'Closed Lost': 0,
};

export const ACCOUNT_TIERS = ['Enterprise', 'Mid-Market', 'Growth'] as const;
export type AccountTier = (typeof ACCOUNT_TIERS)[number];

export const DEAL_TYPES = ['New Business', 'Expansion', 'Renewal'] as const;
export type DealType = (typeof DEAL_TYPES)[number];

export const DEAL_SOURCES = ['Inbound', 'Outbound', 'Partner', 'Referral'] as const;
export type DealSource = (typeof DEAL_SOURCES)[number];

export const ACTIVITY_TYPES = ['Note', 'Call', 'Email', 'Meeting', 'Stage Change'] as const;
export type ActivityType = (typeof ACTIVITY_TYPES)[number];

export const INDUSTRIES = [
  'Enterprise Software',
  'Financial Services',
  'Healthcare Tech',
  'Manufacturing',
  'Logistics & Supply Chain',
  'Energy & Utilities',
  'Retail & Commerce',
  'Cybersecurity',
  'Telecommunications',
  'Professional Services',
] as const;

export interface WorkspaceUser {
  id: number;
  uid: string;
  email: string;
  displayName: string | null;
  photoUrl: string | null;
  hasSeeded: boolean;
}

export interface CompanyRecord {
  id: number;
  name: string;
  industry: string;
  website: string | null;
  domain: string | null;
  employeeCount: number | null;
  annualRevenue: number | null;
  city: string | null;
  country: string | null;
  accountTier: AccountTier;
  notes: string | null;
  contactCount: number;
  openDealCount: number;
  totalPipeline: number;
  wonRevenue: number;
  createdAt: string;
  updatedAt: string;
}

export interface ContactRecord {
  id: number;
  companyId: number | null;
  companyName: string | null;
  firstName: string;
  lastName: string;
  email: string;
  phone: string | null;
  jobTitle: string;
  isPrimary: boolean;
  notes: string | null;
  dealCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface DealRecord {
  id: number;
  companyId: number;
  companyName: string;
  companyTier: AccountTier;
  primaryContactId: number | null;
  contactName: string | null;
  contactEmail: string | null;
  title: string;
  amount: number;
  weightedAmount: number;
  stage: DealStage;
  probability: number;
  expectedCloseDate: string; // YYYY-MM-DD
  quarter: string; // e.g., "Q1 2027"
  dealType: DealType;
  source: DealSource;
  nextStep: string | null;
  notes: string | null;
  closedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface DealActivityRecord {
  id: number;
  dealId: number;
  activityType: ActivityType;
  summary: string;
  occurredAt: string;
}

export interface QuarterlyForecastRow {
  quarter: string; // e.g. "Q4 2026"
  year: number;
  q: number;
  dealCount: number;
  openDealCount: number;
  closedWon: number;
  commit: number; // open, probability >= 70
  bestCase: number; // open, probability 40..69
  earlyPipeline: number; // open, probability < 40
  closedLost: number;
  totalUnweighted: number; // open + closedWon
  weightedForecast: number; // sum(amount * probability/100) for open + closedWon
  avgProbability: number;
}

export interface StageBreakdownRow {
  stage: DealStage;
  dealCount: number;
  totalAmount: number;
  weightedAmount: number;
}

export interface TypeBreakdownRow {
  dealType: DealType;
  dealCount: number;
  totalAmount: number;
  weightedAmount: number;
}

export interface ForecastSummary {
  totalOpenPipeline: number;
  weightedOpenPipeline: number;
  closedWonTotal: number;
  closedLostTotal: number;
  projectedTotal: number; // closedWon + weightedOpen
  openDealCount: number;
  closedWonCount: number;
  closedLostCount: number;
  winRate: number; // 0-100
  avgDealSize: number;
  quarters: QuarterlyForecastRow[];
  byStage: StageBreakdownRow[];
  byType: TypeBreakdownRow[];
}

export interface CrmBootstrapResponse {
  user: WorkspaceUser;
  companies: CompanyRecord[];
  contacts: ContactRecord[];
  deals: DealRecord[];
  forecast: ForecastSummary;
}

export function getQuarterFromDate(dateStr: string): string {
  const parts = dateStr.split('-');
  const year = Number(parts[0]);
  const month = Number(parts[1]);
  if (!Number.isFinite(year) || !Number.isFinite(month) || month < 1 || month > 12) {
    return 'Unscheduled';
  }
  const q = Math.ceil(month / 3);
  return `Q${q} ${year}`;
}

export function parseQuarterKey(quarter: string): number {
  const match = /^Q([1-4])\s+(\d{4})$/.exec(quarter);
  if (!match) return 999999;
  return Number(match[2]) * 10 + Number(match[1]);
}
