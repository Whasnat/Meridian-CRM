import { and, desc, eq, asc } from 'drizzle-orm';
import { db } from './index.ts';
import { companies, contacts, dealActivities, deals, users } from './schema.ts';
import {
  DEAL_STAGES,
  DEAL_TYPES,
  getQuarterFromDate,
  parseQuarterKey,
  type AccountTier,
  type ActivityType,
  type CompanyRecord,
  type ContactRecord,
  type CrmBootstrapResponse,
  type DealActivityRecord,
  type DealRecord,
  type DealSource,
  type DealStage,
  type DealType,
  type ForecastSummary,
  type QuarterlyForecastRow,
  type StageBreakdownRow,
  type TypeBreakdownRow,
  type WorkspaceUser,
} from '../shared/types.ts';

function toNumber(val: string | number | null | undefined): number {
  if (val === null || val === undefined) return 0;
  const parsed = typeof val === 'number' ? val : Number(val);
  return Number.isFinite(parsed) ? parsed : 0;
}

function toIsoString(val: Date | string | null | undefined): string {
  if (!val) return new Date().toISOString();
  return val instanceof Date ? val.toISOString() : new Date(val).toISOString();
}

function handleDbError(context: string, error: unknown): never {
  console.error(`Database error (${context}):`, error);
  throw new Error('Database operation failed. Please try again.', { cause: error });
}

export async function getOrCreateUser(
  uid: string,
  email: string,
  displayName?: string | null,
  photoUrl?: string | null,
): Promise<WorkspaceUser> {
  try {
    const existingRows = await db.select().from(users).where(eq(users.uid, uid)).limit(1);
    if (existingRows.length > 0) {
      const [updated] = await db
        .update(users)
        .set({
          email,
          displayName: displayName ?? existingRows[0].displayName,
          photoUrl: photoUrl ?? existingRows[0].photoUrl,
          updatedAt: new Date(),
        })
        .where(eq(users.id, existingRows[0].id))
        .returning();
      return {
        id: updated.id,
        uid: updated.uid,
        email: updated.email,
        displayName: updated.displayName,
        photoUrl: updated.photoUrl,
        hasSeeded: updated.hasSeeded,
      };
    }

    const [inserted] = await db
      .insert(users)
      .values({
        uid,
        email,
        displayName: displayName ?? null,
        photoUrl: photoUrl ?? null,
        hasSeeded: false,
      })
      .onConflictDoUpdate({
        target: users.uid,
        set: {
          email,
          displayName: displayName ?? null,
          photoUrl: photoUrl ?? null,
          updatedAt: new Date(),
        },
      })
      .returning();

    return {
      id: inserted.id,
      uid: inserted.uid,
      email: inserted.email,
      displayName: inserted.displayName,
      photoUrl: inserted.photoUrl,
      hasSeeded: inserted.hasSeeded,
    };
  } catch (error) {
    handleDbError('getOrCreateUser', error);
  }
}

export async function seedSampleWorkspaceForUser(userId: number, force = false): Promise<boolean> {
  try {
    return await db.transaction(async (tx) => {
      const [userRow] = await tx.select().from(users).where(eq(users.id, userId)).limit(1);
      if (!userRow) return false;

      if (!force && userRow.hasSeeded) {
        return false;
      }

      const existingCompanies = await tx
        .select({ id: companies.id })
        .from(companies)
        .where(eq(companies.ownerId, userId))
        .limit(1);

      if (!force && existingCompanies.length > 0) {
        await tx
          .update(users)
          .set({ hasSeeded: true, updatedAt: new Date() })
          .where(eq(users.id, userId));
        return false;
      }

      // Mark seeded first inside transaction so concurrent bootstrap requests cannot double-seed
      await tx
        .update(users)
        .set({ hasSeeded: true, updatedAt: new Date() })
        .where(eq(users.id, userId));

      const seededCompanies = await tx
        .insert(companies)
        .values([
          {
            ownerId: userId,
            name: 'Northstar Logistics',
            industry: 'Logistics & Supply Chain',
            website: 'https://northstarlogistics.example.com',
            domain: 'northstarlogistics.example.com',
            employeeCount: 1450,
            annualRevenue: '240000000.00',
            city: 'Chicago',
            country: 'United States',
            accountTier: 'Enterprise',
            notes: 'Consolidating regional freight telemetry onto a single analytics platform across 14 hubs.',
          },
          {
            ownerId: userId,
            name: 'Halcyon Financial Group',
            industry: 'Financial Services',
            website: 'https://halcyonfg.example.com',
            domain: 'halcyonfg.example.com',
            employeeCount: 820,
            annualRevenue: '185000000.00',
            city: 'Toronto',
            country: 'Canada',
            accountTier: 'Enterprise',
            notes: 'Strict SOC 2 compliance review completed. CFO sponsor engaged for multi-year contract.',
          },
          {
            ownerId: userId,
            name: 'Kestrel BioSystems',
            industry: 'Healthcare Tech',
            website: 'https://kestrelbio.example.com',
            domain: 'kestrelbio.example.com',
            employeeCount: 340,
            annualRevenue: '62000000.00',
            city: 'Boston',
            country: 'United States',
            accountTier: 'Mid-Market',
            notes: 'Expanding lab operations team; looking to replace legacy spreadsheet forecasting.',
          },
          {
            ownerId: userId,
            name: 'Vanguard Industrial Robotics',
            industry: 'Manufacturing',
            website: 'https://vanguardrobotics.example.com',
            domain: 'vanguardrobotics.example.com',
            employeeCount: 2100,
            annualRevenue: '410000000.00',
            city: 'Munich',
            country: 'Germany',
            accountTier: 'Enterprise',
            notes: 'Active EU expansion; technical architecture workshop completed with VP Engineering.',
          },
          {
            ownerId: userId,
            name: 'Harborview Retail Partners',
            industry: 'Retail & Commerce',
            website: 'https://harborviewretail.example.com',
            domain: 'harborviewretail.example.com',
            employeeCount: 510,
            annualRevenue: '94000000.00',
            city: 'Seattle',
            country: 'United States',
            accountTier: 'Mid-Market',
            notes: 'Strong Q1 renewal candidate with cross-sell potential for store analytics seats.',
          },
          {
            ownerId: userId,
            name: 'Redwood Grid Energy',
            industry: 'Energy & Utilities',
            website: 'https://redwoodgrid.example.com',
            domain: 'redwoodgrid.example.com',
            employeeCount: 680,
            annualRevenue: '150000000.00',
            city: 'Denver',
            country: 'United States',
            accountTier: 'Mid-Market',
            notes: 'Evaluating phased rollout starting with Western territory dispatch teams.',
          },
          {
            ownerId: userId,
            name: 'Cinder Cloud Security',
            industry: 'Cybersecurity',
            website: 'https://cindersecurity.example.com',
            domain: 'cindersecurity.example.com',
            employeeCount: 190,
            annualRevenue: '38000000.00',
            city: 'Austin',
            country: 'United States',
            accountTier: 'Growth',
            notes: 'Fast-moving growth team; signed pilot earlier this year.',
          },
          {
            ownerId: userId,
            name: 'Alder & Co Advisory',
            industry: 'Professional Services',
            website: 'https://alderadvisory.example.com',
            domain: 'alderadvisory.example.com',
            employeeCount: 120,
            annualRevenue: '22000000.00',
            city: 'London',
            country: 'United Kingdom',
            accountTier: 'Growth',
            notes: 'Partner channel referral interested in pipeline visibility for consulting engagements.',
          },
        ])
        .returning();

      const companyByName = new Map(seededCompanies.map((c) => [c.name, c.id]));

      const seededContacts = await tx
        .insert(contacts)
        .values([
          {
            ownerId: userId,
            companyId: companyByName.get('Northstar Logistics')!,
            firstName: 'Elena',
            lastName: 'Morales',
            email: 'e.morales@northstarlogistics.example.com',
            phone: '+1 (312) 555-0148',
            jobTitle: 'VP of Operations',
            isPrimary: true,
            notes: 'Primary champion; prefers concise ROI briefs ahead of steering committee calls.',
          },
          {
            ownerId: userId,
            companyId: companyByName.get('Northstar Logistics')!,
            firstName: 'Marcus',
            lastName: 'Chen',
            email: 'm.chen@northstarlogistics.example.com',
            phone: '+1 (312) 555-0192',
            jobTitle: 'Director of IT Architecture',
            isPrimary: false,
            notes: 'Owns SSO integration and PostgreSQL warehouse sync requirements.',
          },
          {
            ownerId: userId,
            companyId: companyByName.get('Halcyon Financial Group')!,
            firstName: 'Claire',
            lastName: 'Beaumont',
            email: 'c.beaumont@halcyonfg.example.com',
            phone: '+1 (416) 555-0123',
            jobTitle: 'Chief Financial Officer',
            isPrimary: true,
            notes: 'Approving final multi-year commercial terms.',
          },
          {
            ownerId: userId,
            companyId: companyByName.get('Halcyon Financial Group')!,
            firstName: 'Devon',
            lastName: 'Patel',
            email: 'd.patel@halcyonfg.example.com',
            phone: '+1 (416) 555-0167',
            jobTitle: 'Head of Procurement',
            isPrimary: false,
            notes: 'Reviewing SLA redlines with legal team.',
          },
          {
            ownerId: userId,
            companyId: companyByName.get('Kestrel BioSystems')!,
            firstName: 'Dr. Hannah',
            lastName: 'Lindqvist',
            email: 'h.lindqvist@kestrelbio.example.com',
            phone: '+1 (617) 555-0184',
            jobTitle: 'VP of Commercial Strategy',
            isPrimary: true,
            notes: 'Focused on quarterly booking predictability for board reporting.',
          },
          {
            ownerId: userId,
            companyId: companyByName.get('Vanguard Industrial Robotics')!,
            firstName: 'Lukas',
            lastName: 'Weber',
            email: 'l.weber@vanguardrobotics.example.com',
            phone: '+49 89 5550 1320',
            jobTitle: 'SVP Global Sales',
            isPrimary: true,
            notes: 'Sponsoring EMEA pipeline standardization initiative.',
          },
          {
            ownerId: userId,
            companyId: companyByName.get('Harborview Retail Partners')!,
            firstName: 'Priya',
            lastName: 'Nair',
            email: 'p.nair@harborviewretail.example.com',
            phone: '+1 (206) 555-0135',
            jobTitle: 'Director of Revenue Operations',
            isPrimary: true,
            notes: 'Existing power user; expanding seat count for 3 new regional managers.',
          },
          {
            ownerId: userId,
            companyId: companyByName.get('Redwood Grid Energy')!,
            firstName: 'Garrett',
            lastName: 'Holloway',
            email: 'g.holloway@redwoodgrid.example.com',
            phone: '+1 (303) 555-0171',
            jobTitle: 'Chief Operating Officer',
            isPrimary: true,
            notes: 'Requested reference call with a logistics or manufacturing account.',
          },
          {
            ownerId: userId,
            companyId: companyByName.get('Cinder Cloud Security')!,
            firstName: 'Tessa',
            lastName: 'Okafor',
            email: 't.okafor@cindersecurity.example.com',
            phone: '+1 (512) 555-0156',
            jobTitle: 'Head of Sales',
            isPrimary: true,
            notes: 'Wants automated quarterly forecast snapshots for investor updates.',
          },
          {
            ownerId: userId,
            companyId: companyByName.get('Alder & Co Advisory')!,
            firstName: 'Oliver',
            lastName: 'Grant',
            email: 'o.grant@alderadvisory.example.com',
            phone: '+44 20 7946 0118',
            jobTitle: 'Managing Partner',
            isPrimary: true,
            notes: 'Comparing lightweight CRM options ahead of spring hiring cycle.',
          },
        ])
        .returning();

      const contactByEmail = new Map(seededContacts.map((c) => [c.email, c.id]));

      const now = new Date();
      const seededDeals = await tx
        .insert(deals)
        .values([
          {
            ownerId: userId,
            companyId: companyByName.get('Halcyon Financial Group')!,
            primaryContactId: contactByEmail.get('c.beaumont@halcyonfg.example.com')!,
            title: 'Enterprise Revenue Platform — Annual',
            amount: '185000.00',
            stage: 'Closed Won',
            probability: 100,
            expectedCloseDate: '2026-11-18',
            dealType: 'New Business',
            source: 'Inbound',
            nextStep: 'Kickoff onboarding workshop with finance ops',
            notes: 'Signed 24-month enterprise agreement with 120 licensed seats.',
            closedAt: new Date(now.getTime() - 38 * 86400000),
          },
          {
            ownerId: userId,
            companyId: companyByName.get('Cinder Cloud Security')!,
            primaryContactId: contactByEmail.get('t.okafor@cindersecurity.example.com')!,
            title: 'Core Sales Pipeline Upgrade',
            amount: '64000.00',
            stage: 'Closed Won',
            probability: 100,
            expectedCloseDate: '2026-12-09',
            dealType: 'Expansion',
            source: 'Outbound',
            nextStep: 'Provision forecasting module for AE team',
            notes: 'Converted cleanly from Q3 pilot.',
            closedAt: new Date(now.getTime() - 17 * 86400000),
          },
          {
            ownerId: userId,
            companyId: companyByName.get('Northstar Logistics')!,
            primaryContactId: contactByEmail.get('e.morales@northstarlogistics.example.com')!,
            title: 'Multi-Hub Fleet Analytics CRM',
            amount: '220000.00',
            stage: 'Negotiation',
            probability: 80,
            expectedCloseDate: '2026-12-30',
            dealType: 'New Business',
            source: 'Outbound',
            nextStep: 'Finalize redline clause 4.2 on data retention',
            notes: 'Procurement agreed on unit pricing; waiting on final signature from CFO.',
          },
          {
            ownerId: userId,
            companyId: companyByName.get('Vanguard Industrial Robotics')!,
            primaryContactId: contactByEmail.get('l.weber@vanguardrobotics.example.com')!,
            title: 'EMEA Enterprise Deployment',
            amount: '310000.00',
            stage: 'Negotiation',
            probability: 75,
            expectedCloseDate: '2027-02-19',
            dealType: 'New Business',
            source: 'Partner',
            nextStep: 'Deliver regional compliance addendum and updated order form',
            notes: 'Executive alignment confirmed across Munich and Zurich sales pods.',
          },
          {
            ownerId: userId,
            companyId: companyByName.get('Harborview Retail Partners')!,
            primaryContactId: contactByEmail.get('p.nair@harborviewretail.example.com')!,
            title: 'FY27 Annual Renewal & Seat Expansion',
            amount: '98000.00',
            stage: 'Proposal',
            probability: 65,
            expectedCloseDate: '2027-01-29',
            dealType: 'Renewal',
            source: 'Inbound',
            nextStep: 'Present tiered pricing for 45 additional store leads',
            notes: 'Baseline $72k renewal plus $26k expansion seats.',
          },
          {
            ownerId: userId,
            companyId: companyByName.get('Kestrel BioSystems')!,
            primaryContactId: contactByEmail.get('h.lindqvist@kestrelbio.example.com')!,
            title: 'Commercial Forecasting Suite',
            amount: '132000.00',
            stage: 'Proposal',
            probability: 55,
            expectedCloseDate: '2027-03-16',
            dealType: 'New Business',
            source: 'Referral',
            nextStep: 'Review custom implementation timeline with VP Commercial Strategy',
            notes: 'Strong technical fit; competing against one incumbent spreadsheet tool.',
          },
          {
            ownerId: userId,
            companyId: companyByName.get('Redwood Grid Energy')!,
            primaryContactId: contactByEmail.get('g.holloway@redwoodgrid.example.com')!,
            title: 'Western Region Pipeline Consolidation',
            amount: '165000.00',
            stage: 'Qualification',
            probability: 40,
            expectedCloseDate: '2027-04-28',
            dealType: 'New Business',
            source: 'Outbound',
            nextStep: 'Schedule customer reference call with Northstar Logistics',
            notes: 'COO endorsed problem statement; validating Q2 capital budget.',
          },
          {
            ownerId: userId,
            companyId: companyByName.get('Alder & Co Advisory')!,
            primaryContactId: contactByEmail.get('o.grant@alderadvisory.example.com')!,
            title: 'Advisory Partner Workspace (35 Seats)',
            amount: '54000.00',
            stage: 'Qualification',
            probability: 40,
            expectedCloseDate: '2027-05-14',
            dealType: 'New Business',
            source: 'Partner',
            nextStep: 'Run live demo for managing partners in London',
            notes: 'Focused on clean client relationship tracking and revenue rollups.',
          },
          {
            ownerId: userId,
            companyId: companyByName.get('Northstar Logistics')!,
            primaryContactId: contactByEmail.get('m.chen@northstarlogistics.example.com')!,
            title: 'Warehouse BI Connector Add-On',
            amount: '88000.00',
            stage: 'Prospecting',
            probability: 20,
            expectedCloseDate: '2027-06-22',
            dealType: 'Expansion',
            source: 'Inbound',
            nextStep: 'Confirm Phase 2 schema requirements post-onboarding',
            notes: 'Follow-on expansion opportunity tied to core CRM rollout.',
          },
          {
            ownerId: userId,
            companyId: companyByName.get('Halcyon Financial Group')!,
            primaryContactId: contactByEmail.get('d.patel@halcyonfg.example.com')!,
            title: 'APAC Advisory Desk Expansion',
            amount: '142000.00',
            stage: 'Proposal',
            probability: 60,
            expectedCloseDate: '2027-08-12',
            dealType: 'Expansion',
            source: 'Inbound',
            nextStep: 'Align pricing with Singapore entity billing currency',
            notes: 'Expansion across 60 new relationship managers.',
          },
          {
            ownerId: userId,
            companyId: companyByName.get('Kestrel BioSystems')!,
            primaryContactId: contactByEmail.get('h.lindqvist@kestrelbio.example.com')!,
            title: 'Diagnostics Division Rollout',
            amount: '115000.00',
            stage: 'Prospecting',
            probability: 25,
            expectedCloseDate: '2027-09-24',
            dealType: 'Expansion',
            source: 'Referral',
            nextStep: 'Map stakeholders in EU diagnostics group',
            notes: 'Early scoping call scheduled for late Q1.',
          },
          {
            ownerId: userId,
            companyId: companyByName.get('Vanguard Industrial Robotics')!,
            primaryContactId: contactByEmail.get('l.weber@vanguardrobotics.example.com')!,
            title: 'North America Plant Renewal',
            amount: '175000.00',
            stage: 'Negotiation',
            probability: 85,
            expectedCloseDate: '2027-10-15',
            dealType: 'Renewal',
            source: 'Inbound',
            nextStep: 'Confirm multi-year volume discount schedule',
            notes: 'High-retention anchor renewal for Q4 2027.',
          },
          {
            ownerId: userId,
            companyId: companyByName.get('Redwood Grid Energy')!,
            primaryContactId: contactByEmail.get('g.holloway@redwoodgrid.example.com')!,
            title: 'Legacy ERP Bridge Pilot',
            amount: '48000.00',
            stage: 'Closed Lost',
            probability: 0,
            expectedCloseDate: '2026-11-28',
            dealType: 'New Business',
            source: 'Outbound',
            nextStep: 'Re-engage after ERP migration wraps in Q2 2027',
            notes: 'Paused due to internal engineering freeze on legacy connector.',
            closedAt: new Date(now.getTime() - 28 * 86400000),
          },
          {
            ownerId: userId,
            companyId: companyByName.get('Harborview Retail Partners')!,
            primaryContactId: contactByEmail.get('p.nair@harborviewretail.example.com')!,
            title: 'Executive Forecasting Dashboard',
            amount: '76000.00',
            stage: 'Closed Won',
            probability: 100,
            expectedCloseDate: '2027-01-12',
            dealType: 'Expansion',
            source: 'Inbound',
            nextStep: 'Launch quarterly board pack templates',
            notes: 'Pre-committed Q1 expansion addendum.',
            closedAt: new Date(now.getTime() - 4 * 86400000),
          },
        ])
        .returning();

      const dealByTitle = new Map(seededDeals.map((d) => [d.title, d.id]));

      await tx.insert(dealActivities).values([
        {
          ownerId: userId,
          dealId: dealByTitle.get('Multi-Hub Fleet Analytics CRM')!,
          activityType: 'Meeting',
          summary: 'Completed legal & security review with Elena Morales and IT Architecture lead.',
          occurredAt: new Date(now.getTime() - 2 * 86400000),
        },
        {
          ownerId: userId,
          dealId: dealByTitle.get('Multi-Hub Fleet Analytics CRM')!,
          activityType: 'Stage Change',
          summary: 'Moved deal from Proposal to Negotiation (80% probability).',
          occurredAt: new Date(now.getTime() - 5 * 86400000),
        },
        {
          ownerId: userId,
          dealId: dealByTitle.get('EMEA Enterprise Deployment')!,
          activityType: 'Call',
          summary: 'Reviewed phased rollout schedule with Lukas Weber across Munich and Zurich.',
          occurredAt: new Date(now.getTime() - 3 * 86400000),
        },
        {
          ownerId: userId,
          dealId: dealByTitle.get('Commercial Forecasting Suite')!,
          activityType: 'Email',
          summary: 'Sent formal proposal and implementation milestone calendar to Dr. Lindqvist.',
          occurredAt: new Date(now.getTime() - 4 * 86400000),
        },
        {
          ownerId: userId,
          dealId: dealByTitle.get('Enterprise Revenue Platform — Annual')!,
          activityType: 'Stage Change',
          summary: 'Countersigned order form received. Closed Won for $185,000.',
          occurredAt: new Date(now.getTime() - 38 * 86400000),
        },
        {
          ownerId: userId,
          dealId: dealByTitle.get('FY27 Annual Renewal & Seat Expansion')!,
          activityType: 'Note',
          summary: 'Customer requested bundled pricing for 45 store operations leads before Q1 budget lock.',
          occurredAt: new Date(now.getTime() - 1 * 86400000),
        },
      ]);

      return true;
    });
  } catch (error) {
    handleDbError('seedSampleWorkspaceForUser', error);
  }
}

export function computeForecastSummary(dealsList: DealRecord[]): ForecastSummary {
  let totalOpenPipeline = 0;
  let weightedOpenPipeline = 0;
  let closedWonTotal = 0;
  let closedLostTotal = 0;
  let openDealCount = 0;
  let closedWonCount = 0;
  let closedLostCount = 0;

  const quarterMap = new Map<string, QuarterlyForecastRow>();
  const stageMap = new Map<DealStage, StageBreakdownRow>();
  const typeMap = new Map<DealType, TypeBreakdownRow>();

  for (const stage of DEAL_STAGES) {
    stageMap.set(stage, { stage, dealCount: 0, totalAmount: 0, weightedAmount: 0 });
  }
  for (const dealType of DEAL_TYPES) {
    typeMap.set(dealType, { dealType, dealCount: 0, totalAmount: 0, weightedAmount: 0 });
  }

  for (const deal of dealsList) {
    const amount = deal.amount;
    const weighted = deal.weightedAmount;
    const qKey = deal.quarter;

    const stageRow = stageMap.get(deal.stage);
    if (stageRow) {
      stageRow.dealCount += 1;
      stageRow.totalAmount += amount;
      stageRow.weightedAmount += weighted;
    }

    if (deal.stage !== 'Closed Lost') {
      const typeRow = typeMap.get(deal.dealType);
      if (typeRow) {
        typeRow.dealCount += 1;
        typeRow.totalAmount += amount;
        typeRow.weightedAmount += deal.stage === 'Closed Won' ? amount : weighted;
      }
    }

    if (!quarterMap.has(qKey)) {
      const match = /^Q([1-4])\s+(\d{4})$/.exec(qKey);
      quarterMap.set(qKey, {
        quarter: qKey,
        year: match ? Number(match[2]) : 2027,
        q: match ? Number(match[1]) : 1,
        dealCount: 0,
        openDealCount: 0,
        closedWon: 0,
        commit: 0,
        bestCase: 0,
        earlyPipeline: 0,
        closedLost: 0,
        totalUnweighted: 0,
        weightedForecast: 0,
        avgProbability: 0,
      });
    }
    const qRow = quarterMap.get(qKey)!;
    qRow.dealCount += 1;

    if (deal.stage === 'Closed Won') {
      closedWonCount += 1;
      closedWonTotal += amount;
      qRow.closedWon += amount;
      qRow.totalUnweighted += amount;
      qRow.weightedForecast += amount;
    } else if (deal.stage === 'Closed Lost') {
      closedLostCount += 1;
      closedLostTotal += amount;
      qRow.closedLost += amount;
    } else {
      openDealCount += 1;
      totalOpenPipeline += amount;
      weightedOpenPipeline += weighted;
      qRow.openDealCount += 1;
      qRow.totalUnweighted += amount;
      qRow.weightedForecast += weighted;
      if (deal.probability >= 70) {
        qRow.commit += amount;
      } else if (deal.probability >= 40) {
        qRow.bestCase += amount;
      } else {
        qRow.earlyPipeline += amount;
      }
    }
  }

  const quarters = Array.from(quarterMap.values())
    .sort((a, b) => parseQuarterKey(a.quarter) - parseQuarterKey(b.quarter))
    .map((qRow) => ({
      ...qRow,
      avgProbability:
        qRow.totalUnweighted > 0
          ? Math.round((qRow.weightedForecast / qRow.totalUnweighted) * 100)
          : 0,
    }));

  const closedTotal = closedWonCount + closedLostCount;
  const winRate = closedTotal > 0 ? Math.round((closedWonCount / closedTotal) * 100) : 0;
  const avgDealSize =
    openDealCount + closedWonCount > 0
      ? (totalOpenPipeline + closedWonTotal) / (openDealCount + closedWonCount)
      : 0;

  return {
    totalOpenPipeline,
    weightedOpenPipeline,
    closedWonTotal,
    closedLostTotal,
    projectedTotal: closedWonTotal + weightedOpenPipeline,
    openDealCount,
    closedWonCount,
    closedLostCount,
    winRate,
    avgDealSize,
    quarters,
    byStage: DEAL_STAGES.map((stage) => stageMap.get(stage)!),
    byType: DEAL_TYPES.map((t) => typeMap.get(t)!),
  };
}

export async function getCompaniesForUser(userId: number): Promise<CompanyRecord[]> {
  try {
    const [companyRows, contactRows, dealRows] = await Promise.all([
      db
        .select()
        .from(companies)
        .where(eq(companies.ownerId, userId))
        .orderBy(asc(companies.name)),
      db
        .select({ id: contacts.id, companyId: contacts.companyId })
        .from(contacts)
        .where(eq(contacts.ownerId, userId)),
      db
        .select({
          companyId: deals.companyId,
          amount: deals.amount,
          stage: deals.stage,
        })
        .from(deals)
        .where(eq(deals.ownerId, userId)),
    ]);

    const contactCounts = new Map<number, number>();
    for (const c of contactRows) {
      if (c.companyId !== null) {
        contactCounts.set(c.companyId, (contactCounts.get(c.companyId) ?? 0) + 1);
      }
    }

    const openCounts = new Map<number, number>();
    const pipelineTotals = new Map<number, number>();
    const wonTotals = new Map<number, number>();

    for (const d of dealRows) {
      const amt = toNumber(d.amount);
      if (d.stage === 'Closed Won') {
        wonTotals.set(d.companyId, (wonTotals.get(d.companyId) ?? 0) + amt);
      } else if (d.stage !== 'Closed Lost') {
        openCounts.set(d.companyId, (openCounts.get(d.companyId) ?? 0) + 1);
        pipelineTotals.set(d.companyId, (pipelineTotals.get(d.companyId) ?? 0) + amt);
      }
    }

    return companyRows.map((row) => ({
      id: row.id,
      name: row.name,
      industry: row.industry,
      website: row.website,
      domain: row.domain,
      employeeCount: row.employeeCount,
      annualRevenue: row.annualRevenue !== null ? toNumber(row.annualRevenue) : null,
      city: row.city,
      country: row.country,
      accountTier: row.accountTier as AccountTier,
      notes: row.notes,
      contactCount: contactCounts.get(row.id) ?? 0,
      openDealCount: openCounts.get(row.id) ?? 0,
      totalPipeline: pipelineTotals.get(row.id) ?? 0,
      wonRevenue: wonTotals.get(row.id) ?? 0,
      createdAt: toIsoString(row.createdAt),
      updatedAt: toIsoString(row.updatedAt),
    }));
  } catch (error) {
    handleDbError('getCompaniesForUser', error);
  }
}

export async function getContactsForUser(userId: number): Promise<ContactRecord[]> {
  try {
    const [rows, dealRows] = await Promise.all([
      db
        .select({
          id: contacts.id,
          companyId: contacts.companyId,
          companyName: companies.name,
          firstName: contacts.firstName,
          lastName: contacts.lastName,
          email: contacts.email,
          phone: contacts.phone,
          jobTitle: contacts.jobTitle,
          isPrimary: contacts.isPrimary,
          notes: contacts.notes,
          createdAt: contacts.createdAt,
          updatedAt: contacts.updatedAt,
        })
        .from(contacts)
        .leftJoin(companies, eq(contacts.companyId, companies.id))
        .where(eq(contacts.ownerId, userId))
        .orderBy(asc(contacts.lastName), asc(contacts.firstName)),
      db
        .select({ primaryContactId: deals.primaryContactId })
        .from(deals)
        .where(eq(deals.ownerId, userId)),
    ]);

    const dealCounts = new Map<number, number>();
    for (const d of dealRows) {
      if (d.primaryContactId !== null) {
        dealCounts.set(d.primaryContactId, (dealCounts.get(d.primaryContactId) ?? 0) + 1);
      }
    }

    return rows.map((row) => ({
      id: row.id,
      companyId: row.companyId,
      companyName: row.companyName ?? null,
      firstName: row.firstName,
      lastName: row.lastName,
      email: row.email,
      phone: row.phone,
      jobTitle: row.jobTitle,
      isPrimary: row.isPrimary,
      notes: row.notes,
      dealCount: dealCounts.get(row.id) ?? 0,
      createdAt: toIsoString(row.createdAt),
      updatedAt: toIsoString(row.updatedAt),
    }));
  } catch (error) {
    handleDbError('getContactsForUser', error);
  }
}

export async function getDealsForUser(userId: number): Promise<DealRecord[]> {
  try {
    const rows = await db
      .select({
        id: deals.id,
        companyId: deals.companyId,
        companyName: companies.name,
        companyTier: companies.accountTier,
        primaryContactId: deals.primaryContactId,
        contactFirstName: contacts.firstName,
        contactLastName: contacts.lastName,
        contactEmail: contacts.email,
        title: deals.title,
        amount: deals.amount,
        stage: deals.stage,
        probability: deals.probability,
        expectedCloseDate: deals.expectedCloseDate,
        dealType: deals.dealType,
        source: deals.source,
        nextStep: deals.nextStep,
        notes: deals.notes,
        closedAt: deals.closedAt,
        createdAt: deals.createdAt,
        updatedAt: deals.updatedAt,
      })
      .from(deals)
      .innerJoin(companies, eq(deals.companyId, companies.id))
      .leftJoin(contacts, eq(deals.primaryContactId, contacts.id))
      .where(eq(deals.ownerId, userId))
      .orderBy(asc(deals.expectedCloseDate), desc(deals.amount));

    return rows.map((row) => {
      const amount = toNumber(row.amount);
      const stage = row.stage as DealStage;
      const probability = row.probability;
      const weightedAmount =
        stage === 'Closed Won'
          ? amount
          : stage === 'Closed Lost'
            ? 0
            : Math.round((amount * probability) / 100);
      const contactName =
        row.contactFirstName || row.contactLastName
          ? `${row.contactFirstName ?? ''} ${row.contactLastName ?? ''}`.trim()
          : null;

      return {
        id: row.id,
        companyId: row.companyId,
        companyName: row.companyName,
        companyTier: row.companyTier as AccountTier,
        primaryContactId: row.primaryContactId,
        contactName,
        contactEmail: row.contactEmail ?? null,
        title: row.title,
        amount,
        weightedAmount,
        stage,
        probability,
        expectedCloseDate: row.expectedCloseDate,
        quarter: getQuarterFromDate(row.expectedCloseDate),
        dealType: row.dealType as DealType,
        source: row.source as DealSource,
        nextStep: row.nextStep,
        notes: row.notes,
        closedAt: row.closedAt ? toIsoString(row.closedAt) : null,
        createdAt: toIsoString(row.createdAt),
        updatedAt: toIsoString(row.updatedAt),
      };
    });
  } catch (error) {
    handleDbError('getDealsForUser', error);
  }
}

export async function getBootstrapForUser(user: WorkspaceUser): Promise<CrmBootstrapResponse> {
  if (!user.hasSeeded) {
    await seedSampleWorkspaceForUser(user.id, false);
  }
  const [companiesList, contactsList, dealsList] = await Promise.all([
    getCompaniesForUser(user.id),
    getContactsForUser(user.id),
    getDealsForUser(user.id),
  ]);
  const forecast = computeForecastSummary(dealsList);
  return {
    user: { ...user, hasSeeded: true },
    companies: companiesList,
    contacts: contactsList,
    deals: dealsList,
    forecast,
  };
}

export interface CompanyInput {
  name: string;
  industry: string;
  website?: string | null;
  domain?: string | null;
  employeeCount?: number | null;
  annualRevenue?: number | null;
  city?: string | null;
  country?: string | null;
  accountTier: AccountTier;
  notes?: string | null;
}

export async function createCompany(userId: number, input: CompanyInput) {
  try {
    const [row] = await db
      .insert(companies)
      .values({
        ownerId: userId,
        name: input.name,
        industry: input.industry,
        website: input.website || null,
        domain: input.domain || null,
        employeeCount: input.employeeCount ?? null,
        annualRevenue:
          input.annualRevenue !== null && input.annualRevenue !== undefined
            ? input.annualRevenue.toFixed(2)
            : null,
        city: input.city || null,
        country: input.country || null,
        accountTier: input.accountTier,
        notes: input.notes || null,
      })
      .returning();
    return row;
  } catch (error) {
    handleDbError('createCompany', error);
  }
}

export async function updateCompany(
  userId: number,
  companyId: number,
  input: Partial<CompanyInput>,
) {
  try {
    const updateData: Record<string, unknown> = { updatedAt: new Date() };
    if (input.name !== undefined) updateData.name = input.name;
    if (input.industry !== undefined) updateData.industry = input.industry;
    if (input.website !== undefined) updateData.website = input.website || null;
    if (input.domain !== undefined) updateData.domain = input.domain || null;
    if (input.employeeCount !== undefined) updateData.employeeCount = input.employeeCount ?? null;
    if (input.annualRevenue !== undefined) {
      updateData.annualRevenue =
        input.annualRevenue !== null ? input.annualRevenue.toFixed(2) : null;
    }
    if (input.city !== undefined) updateData.city = input.city || null;
    if (input.country !== undefined) updateData.country = input.country || null;
    if (input.accountTier !== undefined) updateData.accountTier = input.accountTier;
    if (input.notes !== undefined) updateData.notes = input.notes || null;

    const [row] = await db
      .update(companies)
      .set(updateData)
      .where(and(eq(companies.id, companyId), eq(companies.ownerId, userId)))
      .returning();
    return row ?? null;
  } catch (error) {
    handleDbError('updateCompany', error);
  }
}

export async function deleteCompany(userId: number, companyId: number): Promise<boolean> {
  try {
    const deleted = await db
      .delete(companies)
      .where(and(eq(companies.id, companyId), eq(companies.ownerId, userId)))
      .returning({ id: companies.id });
    return deleted.length > 0;
  } catch (error) {
    handleDbError('deleteCompany', error);
  }
}

export interface ContactInput {
  companyId?: number | null;
  firstName: string;
  lastName: string;
  email: string;
  phone?: string | null;
  jobTitle: string;
  isPrimary?: boolean;
  notes?: string | null;
}

export async function verifyCompanyOwnership(userId: number, companyId: number): Promise<boolean> {
  try {
    const rows = await db
      .select({ id: companies.id })
      .from(companies)
      .where(and(eq(companies.id, companyId), eq(companies.ownerId, userId)))
      .limit(1);
    return rows.length > 0;
  } catch (error) {
    handleDbError('verifyCompanyOwnership', error);
  }
}

export async function verifyContactOwnership(userId: number, contactId: number): Promise<boolean> {
  try {
    const rows = await db
      .select({ id: contacts.id })
      .from(contacts)
      .where(and(eq(contacts.id, contactId), eq(contacts.ownerId, userId)))
      .limit(1);
    return rows.length > 0;
  } catch (error) {
    handleDbError('verifyContactOwnership', error);
  }
}

export async function createContact(userId: number, input: ContactInput) {
  try {
    const [row] = await db
      .insert(contacts)
      .values({
        ownerId: userId,
        companyId: input.companyId ?? null,
        firstName: input.firstName,
        lastName: input.lastName,
        email: input.email,
        phone: input.phone || null,
        jobTitle: input.jobTitle,
        isPrimary: input.isPrimary ?? false,
        notes: input.notes || null,
      })
      .returning();
    return row;
  } catch (error) {
    handleDbError('createContact', error);
  }
}

export async function updateContact(
  userId: number,
  contactId: number,
  input: Partial<ContactInput>,
) {
  try {
    const updateData: Record<string, unknown> = { updatedAt: new Date() };
    if (input.companyId !== undefined) updateData.companyId = input.companyId ?? null;
    if (input.firstName !== undefined) updateData.firstName = input.firstName;
    if (input.lastName !== undefined) updateData.lastName = input.lastName;
    if (input.email !== undefined) updateData.email = input.email;
    if (input.phone !== undefined) updateData.phone = input.phone || null;
    if (input.jobTitle !== undefined) updateData.jobTitle = input.jobTitle;
    if (input.isPrimary !== undefined) updateData.isPrimary = input.isPrimary;
    if (input.notes !== undefined) updateData.notes = input.notes || null;

    const [row] = await db
      .update(contacts)
      .set(updateData)
      .where(and(eq(contacts.id, contactId), eq(contacts.ownerId, userId)))
      .returning();
    return row ?? null;
  } catch (error) {
    handleDbError('updateContact', error);
  }
}

export async function deleteContact(userId: number, contactId: number): Promise<boolean> {
  try {
    const deleted = await db
      .delete(contacts)
      .where(and(eq(contacts.id, contactId), eq(contacts.ownerId, userId)))
      .returning({ id: contacts.id });
    return deleted.length > 0;
  } catch (error) {
    handleDbError('deleteContact', error);
  }
}

export interface DealInput {
  companyId: number;
  primaryContactId?: number | null;
  title: string;
  amount: number;
  stage: DealStage;
  probability: number;
  expectedCloseDate: string;
  dealType: DealType;
  source: DealSource;
  nextStep?: string | null;
  notes?: string | null;
}

export async function createDeal(userId: number, input: DealInput) {
  try {
    return await db.transaction(async (tx) => {
      const isClosed = input.stage === 'Closed Won' || input.stage === 'Closed Lost';
      const [row] = await tx
        .insert(deals)
        .values({
          ownerId: userId,
          companyId: input.companyId,
          primaryContactId: input.primaryContactId ?? null,
          title: input.title,
          amount: input.amount.toFixed(2),
          stage: input.stage,
          probability: input.probability,
          expectedCloseDate: input.expectedCloseDate,
          dealType: input.dealType,
          source: input.source,
          nextStep: input.nextStep || null,
          notes: input.notes || null,
          closedAt: isClosed ? new Date() : null,
        })
        .returning();

      await tx.insert(dealActivities).values({
        ownerId: userId,
        dealId: row.id,
        activityType: 'Stage Change',
        summary: `Deal created in ${input.stage} (${input.probability}% probability).`,
      });

      return row;
    });
  } catch (error) {
    handleDbError('createDeal', error);
  }
}

export async function updateDeal(
  userId: number,
  dealId: number,
  input: Partial<DealInput>,
) {
  try {
    return await db.transaction(async (tx) => {
      const [existing] = await tx
        .select()
        .from(deals)
        .where(and(eq(deals.id, dealId), eq(deals.ownerId, userId)))
        .limit(1);

      if (!existing) return null;

      const updateData: Record<string, unknown> = { updatedAt: new Date() };
      if (input.companyId !== undefined) updateData.companyId = input.companyId;
      if (input.primaryContactId !== undefined) {
        updateData.primaryContactId = input.primaryContactId ?? null;
      }
      if (input.title !== undefined) updateData.title = input.title;
      if (input.amount !== undefined) updateData.amount = input.amount.toFixed(2);
      if (input.stage !== undefined) {
        updateData.stage = input.stage;
        if (input.stage === 'Closed Won' || input.stage === 'Closed Lost') {
          if (existing.stage !== input.stage) {
            updateData.closedAt = new Date();
          }
        } else {
          updateData.closedAt = null;
        }
      }
      if (input.probability !== undefined) updateData.probability = input.probability;
      if (input.expectedCloseDate !== undefined) {
        updateData.expectedCloseDate = input.expectedCloseDate;
      }
      if (input.dealType !== undefined) updateData.dealType = input.dealType;
      if (input.source !== undefined) updateData.source = input.source;
      if (input.nextStep !== undefined) updateData.nextStep = input.nextStep || null;
      if (input.notes !== undefined) updateData.notes = input.notes || null;

      const [updated] = await tx
        .update(deals)
        .set(updateData)
        .where(and(eq(deals.id, dealId), eq(deals.ownerId, userId)))
        .returning();

      if (input.stage !== undefined && input.stage !== existing.stage) {
        const probDisplay = input.probability ?? existing.probability;
        await tx.insert(dealActivities).values({
          ownerId: userId,
          dealId,
          activityType: 'Stage Change',
          summary: `Moved deal from ${existing.stage} to ${input.stage} (${probDisplay}% probability).`,
        });
      }

      return updated;
    });
  } catch (error) {
    handleDbError('updateDeal', error);
  }
}

export async function deleteDeal(userId: number, dealId: number): Promise<boolean> {
  try {
    const deleted = await db
      .delete(deals)
      .where(and(eq(deals.id, dealId), eq(deals.ownerId, userId)))
      .returning({ id: deals.id });
    return deleted.length > 0;
  } catch (error) {
    handleDbError('deleteDeal', error);
  }
}

export async function getActivitiesForDeal(
  userId: number,
  dealId: number,
): Promise<DealActivityRecord[] | null> {
  try {
    const [dealExists] = await db
      .select({ id: deals.id })
      .from(deals)
      .where(and(eq(deals.id, dealId), eq(deals.ownerId, userId)))
      .limit(1);
    if (!dealExists) return null;

    const rows = await db
      .select()
      .from(dealActivities)
      .where(and(eq(dealActivities.dealId, dealId), eq(dealActivities.ownerId, userId)))
      .orderBy(desc(dealActivities.occurredAt));

    return rows.map((row) => ({
      id: row.id,
      dealId: row.dealId,
      activityType: row.activityType as ActivityType,
      summary: row.summary,
      occurredAt: toIsoString(row.occurredAt),
    }));
  } catch (error) {
    handleDbError('getActivitiesForDeal', error);
  }
}

export async function addActivityForDeal(
  userId: number,
  dealId: number,
  activityType: ActivityType,
  summary: string,
): Promise<DealActivityRecord | null> {
  try {
    const [dealExists] = await db
      .select({ id: deals.id })
      .from(deals)
      .where(and(eq(deals.id, dealId), eq(deals.ownerId, userId)))
      .limit(1);
    if (!dealExists) return null;

    const [row] = await db
      .insert(dealActivities)
      .values({
        ownerId: userId,
        dealId,
        activityType,
        summary,
      })
      .returning();

    return {
      id: row.id,
      dealId: row.dealId,
      activityType: row.activityType as ActivityType,
      summary: row.summary,
      occurredAt: toIsoString(row.occurredAt),
    };
  } catch (error) {
    handleDbError('addActivityForDeal', error);
  }
}
