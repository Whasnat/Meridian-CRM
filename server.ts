import 'dotenv/config';
import express, { type Response } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { z } from 'zod';
import { requireAuth, type AuthRequest } from './src/middleware/auth.ts';
import {
  addActivityForDeal,
  computeForecastSummary,
  createCompany,
  createContact,
  createDeal,
  deleteCompany,
  deleteContact,
  deleteDeal,
  getActivitiesForDeal,
  getBootstrapForUser,
  getCompaniesForUser,
  getContactsForUser,
  getDealsForUser,
  getOrCreateUser,
  seedSampleWorkspaceForUser,
  updateCompany,
  updateContact,
  updateDeal,
  verifyCompanyOwnership,
  verifyContactOwnership,
} from './src/db/crm.ts';
import {
  ACCOUNT_TIERS,
  ACTIVITY_TYPES,
  DEAL_SOURCES,
  DEAL_STAGES,
  DEAL_TYPES,
} from './src/shared/types.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env['PORT'] ?? 3000);
const isProduction = process.env['NODE_ENV'] === 'production';

function parseIdParam(raw: string): number | null {
  if (!/^\d+$/.test(raw)) return null;
  const n = Number(raw);
  return Number.isSafeInteger(n) && n > 0 ? n : null;
}

function normalizeWebsiteUrl(raw: string | null | undefined): string | null {
  if (!raw || !raw.trim()) return null;
  const trimmed = raw.trim();
  const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

const optionalUrlSchema = z
  .string()
  .max(300)
  .optional()
  .nullable()
  .refine(
    (val) => {
      if (!val || !val.trim()) return true;
      return normalizeWebsiteUrl(val) !== null;
    },
    { message: 'Website must be a valid http or https URL.' },
  );

const companyCreateSchema = z.object({
  name: z.string().trim().min(1, 'Company name is required.').max(140),
  industry: z.string().trim().min(1, 'Industry is required.').max(100),
  website: optionalUrlSchema,
  domain: z.string().trim().max(120).optional().nullable(),
  employeeCount: z.number().int().min(1).max(10_000_000).optional().nullable(),
  annualRevenue: z.number().min(0).max(1_000_000_000_000).optional().nullable(),
  city: z.string().trim().max(100).optional().nullable(),
  country: z.string().trim().max(100).optional().nullable(),
  accountTier: z.enum(ACCOUNT_TIERS).default('Mid-Market'),
  notes: z.string().trim().max(2000).optional().nullable(),
});

const companyUpdateSchema = companyCreateSchema.partial();

const contactCreateSchema = z.object({
  companyId: z.number().int().positive().optional().nullable(),
  firstName: z.string().trim().min(1, 'First name is required.').max(80),
  lastName: z.string().trim().min(1, 'Last name is required.').max(80),
  email: z.string().trim().email('Valid email address is required.').max(160),
  phone: z.string().trim().max(40).optional().nullable(),
  jobTitle: z.string().trim().min(1, 'Job title is required.').max(120),
  isPrimary: z.boolean().optional().default(false),
  notes: z.string().trim().max(2000).optional().nullable(),
});

const contactUpdateSchema = contactCreateSchema.partial();

const dateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Expected close date must use YYYY-MM-DD format.')
  .refine((val) => {
    const [y, m, d] = val.split('-').map(Number);
    const dt = new Date(Date.UTC(y, m - 1, d));
    return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
  }, 'Expected close date must be a valid calendar date.');

const dealCreateSchema = z.object({
  companyId: z.number().int().positive('Please select a company.'),
  primaryContactId: z.number().int().positive().optional().nullable(),
  title: z.string().trim().min(1, 'Deal title is required.').max(160),
  amount: z.number().finite().positive('Deal amount must be greater than zero.').max(1_000_000_000),
  stage: z.enum(DEAL_STAGES).default('Prospecting'),
  probability: z.number().int().min(0).max(100),
  expectedCloseDate: dateSchema,
  dealType: z.enum(DEAL_TYPES).default('New Business'),
  source: z.enum(DEAL_SOURCES).default('Outbound'),
  nextStep: z.string().trim().max(300).optional().nullable(),
  notes: z.string().trim().max(2000).optional().nullable(),
});

const dealUpdateSchema = dealCreateSchema.partial();

const activityCreateSchema = z.object({
  activityType: z.enum(ACTIVITY_TYPES).default('Note'),
  summary: z.string().trim().min(1, 'Activity summary is required.').max(1000),
});

async function resolveWorkspaceUser(req: AuthRequest) {
  const uid = req.user!.uid;
  const email = req.user!.email ?? '';
  const displayName = typeof req.user!.name === 'string' ? req.user!.name : null;
  const photoUrl = typeof req.user!.picture === 'string' ? req.user!.picture : null;
  return getOrCreateUser(uid, email, displayName, photoUrl);
}

function sendError(res: Response, status: number, message: string) {
  res.status(status).json({ error: message });
}

function handleRouteError(res: Response, context: string, error: unknown) {
  console.error(`Route error (${context}):`, error);
  sendError(res, 500, 'An unexpected server error occurred. Please try again.');
}

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '1mb' }));

  // Minimal health check (no DB probe on startup/health)
  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  // Bootstrap full CRM state (runs one-time workspace seed for new users)
  app.get('/api/bootstrap', requireAuth, async (req: AuthRequest, res) => {
    try {
      const user = await resolveWorkspaceUser(req);
      const data = await getBootstrapForUser(user);
      res.json(data);
    } catch (error) {
      handleRouteError(res, 'GET /api/bootstrap', error);
    }
  });

  // Manual sample workspace reload (useful if user wants to load sample data again)
  app.post('/api/workspace/seed', requireAuth, async (req: AuthRequest, res) => {
    try {
      const user = await resolveWorkspaceUser(req);
      await seedSampleWorkspaceForUser(user.id, true);
      const data = await getBootstrapForUser({ ...user, hasSeeded: true });
      res.json(data);
    } catch (error) {
      handleRouteError(res, 'POST /api/workspace/seed', error);
    }
  });

  // Forecast endpoint
  app.get('/api/forecast', requireAuth, async (req: AuthRequest, res) => {
    try {
      const user = await resolveWorkspaceUser(req);
      const dealsList = await getDealsForUser(user.id);
      res.json(computeForecastSummary(dealsList));
    } catch (error) {
      handleRouteError(res, 'GET /api/forecast', error);
    }
  });

  // Companies CRUD
  app.get('/api/companies', requireAuth, async (req: AuthRequest, res) => {
    try {
      const user = await resolveWorkspaceUser(req);
      const rows = await getCompaniesForUser(user.id);
      res.json({ companies: rows });
    } catch (error) {
      handleRouteError(res, 'GET /api/companies', error);
    }
  });

  app.post('/api/companies', requireAuth, async (req: AuthRequest, res) => {
    try {
      const parsed = companyCreateSchema.safeParse(req.body);
      if (!parsed.success) {
        sendError(res, 400, parsed.error.issues[0]?.message ?? 'Invalid company details.');
        return;
      }
      const user = await resolveWorkspaceUser(req);
      const website = normalizeWebsiteUrl(parsed.data.website);
      const domain =
        parsed.data.domain?.trim() ||
        (website ? new URL(website).hostname.replace(/^www\./, '') : null);
      const created = await createCompany(user.id, {
        ...parsed.data,
        website,
        domain,
      });
      const companies = await getCompaniesForUser(user.id);
      res.status(201).json({ id: created.id, companies });
    } catch (error) {
      handleRouteError(res, 'POST /api/companies', error);
    }
  });

  app.patch('/api/companies/:id', requireAuth, async (req: AuthRequest, res) => {
    try {
      const id = parseIdParam(req.params.id);
      if (!id) {
        sendError(res, 400, 'Invalid company ID.');
        return;
      }
      const parsed = companyUpdateSchema.safeParse(req.body);
      if (!parsed.success) {
        sendError(res, 400, parsed.error.issues[0]?.message ?? 'Invalid company details.');
        return;
      }
      const user = await resolveWorkspaceUser(req);
      const payload = { ...parsed.data };
      if (parsed.data.website !== undefined) {
        payload.website = normalizeWebsiteUrl(parsed.data.website);
      }
      const updated = await updateCompany(user.id, id, payload);
      if (!updated) {
        sendError(res, 404, 'Company not found.');
        return;
      }
      const [companies, deals] = await Promise.all([
        getCompaniesForUser(user.id),
        getDealsForUser(user.id),
      ]);
      res.json({ companies, deals, forecast: computeForecastSummary(deals) });
    } catch (error) {
      handleRouteError(res, 'PATCH /api/companies/:id', error);
    }
  });

  app.delete('/api/companies/:id', requireAuth, async (req: AuthRequest, res) => {
    try {
      const id = parseIdParam(req.params.id);
      if (!id) {
        sendError(res, 400, 'Invalid company ID.');
        return;
      }
      const user = await resolveWorkspaceUser(req);
      const deleted = await deleteCompany(user.id, id);
      if (!deleted) {
        sendError(res, 404, 'Company not found.');
        return;
      }
      const [companies, contacts, deals] = await Promise.all([
        getCompaniesForUser(user.id),
        getContactsForUser(user.id),
        getDealsForUser(user.id),
      ]);
      res.json({ companies, contacts, deals, forecast: computeForecastSummary(deals) });
    } catch (error) {
      handleRouteError(res, 'DELETE /api/companies/:id', error);
    }
  });

  // Contacts CRUD
  app.get('/api/contacts', requireAuth, async (req: AuthRequest, res) => {
    try {
      const user = await resolveWorkspaceUser(req);
      const rows = await getContactsForUser(user.id);
      res.json({ contacts: rows });
    } catch (error) {
      handleRouteError(res, 'GET /api/contacts', error);
    }
  });

  app.post('/api/contacts', requireAuth, async (req: AuthRequest, res) => {
    try {
      const parsed = contactCreateSchema.safeParse(req.body);
      if (!parsed.success) {
        sendError(res, 400, parsed.error.issues[0]?.message ?? 'Invalid contact details.');
        return;
      }
      const user = await resolveWorkspaceUser(req);
      if (parsed.data.companyId) {
        const ownsCompany = await verifyCompanyOwnership(user.id, parsed.data.companyId);
        if (!ownsCompany) {
          sendError(res, 400, 'Selected company was not found.');
          return;
        }
      }
      const created = await createContact(user.id, parsed.data);
      const [contacts, companies] = await Promise.all([
        getContactsForUser(user.id),
        getCompaniesForUser(user.id),
      ]);
      res.status(201).json({ id: created.id, contacts, companies });
    } catch (error) {
      handleRouteError(res, 'POST /api/contacts', error);
    }
  });

  app.patch('/api/contacts/:id', requireAuth, async (req: AuthRequest, res) => {
    try {
      const id = parseIdParam(req.params.id);
      if (!id) {
        sendError(res, 400, 'Invalid contact ID.');
        return;
      }
      const parsed = contactUpdateSchema.safeParse(req.body);
      if (!parsed.success) {
        sendError(res, 400, parsed.error.issues[0]?.message ?? 'Invalid contact details.');
        return;
      }
      const user = await resolveWorkspaceUser(req);
      if (parsed.data.companyId) {
        const ownsCompany = await verifyCompanyOwnership(user.id, parsed.data.companyId);
        if (!ownsCompany) {
          sendError(res, 400, 'Selected company was not found.');
          return;
        }
      }
      const updated = await updateContact(user.id, id, parsed.data);
      if (!updated) {
        sendError(res, 404, 'Contact not found.');
        return;
      }
      const [contacts, companies, deals] = await Promise.all([
        getContactsForUser(user.id),
        getCompaniesForUser(user.id),
        getDealsForUser(user.id),
      ]);
      res.json({ contacts, companies, deals });
    } catch (error) {
      handleRouteError(res, 'PATCH /api/contacts/:id', error);
    }
  });

  app.delete('/api/contacts/:id', requireAuth, async (req: AuthRequest, res) => {
    try {
      const id = parseIdParam(req.params.id);
      if (!id) {
        sendError(res, 400, 'Invalid contact ID.');
        return;
      }
      const user = await resolveWorkspaceUser(req);
      const deleted = await deleteContact(user.id, id);
      if (!deleted) {
        sendError(res, 404, 'Contact not found.');
        return;
      }
      const [contacts, companies, deals] = await Promise.all([
        getContactsForUser(user.id),
        getCompaniesForUser(user.id),
        getDealsForUser(user.id),
      ]);
      res.json({ contacts, companies, deals });
    } catch (error) {
      handleRouteError(res, 'DELETE /api/contacts/:id', error);
    }
  });

  // Deals CRUD
  app.get('/api/deals', requireAuth, async (req: AuthRequest, res) => {
    try {
      const user = await resolveWorkspaceUser(req);
      const deals = await getDealsForUser(user.id);
      res.json({ deals, forecast: computeForecastSummary(deals) });
    } catch (error) {
      handleRouteError(res, 'GET /api/deals', error);
    }
  });

  app.post('/api/deals', requireAuth, async (req: AuthRequest, res) => {
    try {
      const parsed = dealCreateSchema.safeParse(req.body);
      if (!parsed.success) {
        sendError(res, 400, parsed.error.issues[0]?.message ?? 'Invalid deal details.');
        return;
      }
      const user = await resolveWorkspaceUser(req);
      const ownsCompany = await verifyCompanyOwnership(user.id, parsed.data.companyId);
      if (!ownsCompany) {
        sendError(res, 400, 'Selected company was not found.');
        return;
      }
      if (parsed.data.primaryContactId) {
        const ownsContact = await verifyContactOwnership(user.id, parsed.data.primaryContactId);
        if (!ownsContact) {
          sendError(res, 400, 'Selected contact was not found.');
          return;
        }
      }
      const created = await createDeal(user.id, parsed.data);
      const [deals, companies, contacts] = await Promise.all([
        getDealsForUser(user.id),
        getCompaniesForUser(user.id),
        getContactsForUser(user.id),
      ]);
      res.status(201).json({
        id: created.id,
        deals,
        companies,
        contacts,
        forecast: computeForecastSummary(deals),
      });
    } catch (error) {
      handleRouteError(res, 'POST /api/deals', error);
    }
  });

  app.patch('/api/deals/:id', requireAuth, async (req: AuthRequest, res) => {
    try {
      const id = parseIdParam(req.params.id);
      if (!id) {
        sendError(res, 400, 'Invalid deal ID.');
        return;
      }
      const parsed = dealUpdateSchema.safeParse(req.body);
      if (!parsed.success) {
        sendError(res, 400, parsed.error.issues[0]?.message ?? 'Invalid deal details.');
        return;
      }
      const user = await resolveWorkspaceUser(req);
      if (parsed.data.companyId !== undefined) {
        const ownsCompany = await verifyCompanyOwnership(user.id, parsed.data.companyId);
        if (!ownsCompany) {
          sendError(res, 400, 'Selected company was not found.');
          return;
        }
      }
      if (parsed.data.primaryContactId) {
        const ownsContact = await verifyContactOwnership(user.id, parsed.data.primaryContactId);
        if (!ownsContact) {
          sendError(res, 400, 'Selected contact was not found.');
          return;
        }
      }
      const updated = await updateDeal(user.id, id, parsed.data);
      if (!updated) {
        sendError(res, 404, 'Deal not found.');
        return;
      }
      const [deals, companies, contacts] = await Promise.all([
        getDealsForUser(user.id),
        getCompaniesForUser(user.id),
        getContactsForUser(user.id),
      ]);
      res.json({
        deals,
        companies,
        contacts,
        forecast: computeForecastSummary(deals),
      });
    } catch (error) {
      handleRouteError(res, 'PATCH /api/deals/:id', error);
    }
  });

  app.delete('/api/deals/:id', requireAuth, async (req: AuthRequest, res) => {
    try {
      const id = parseIdParam(req.params.id);
      if (!id) {
        sendError(res, 400, 'Invalid deal ID.');
        return;
      }
      const user = await resolveWorkspaceUser(req);
      const deleted = await deleteDeal(user.id, id);
      if (!deleted) {
        sendError(res, 404, 'Deal not found.');
        return;
      }
      const [deals, companies, contacts] = await Promise.all([
        getDealsForUser(user.id),
        getCompaniesForUser(user.id),
        getContactsForUser(user.id),
      ]);
      res.json({
        deals,
        companies,
        contacts,
        forecast: computeForecastSummary(deals),
      });
    } catch (error) {
      handleRouteError(res, 'DELETE /api/deals/:id', error);
    }
  });

  // Deal Activities
  app.get('/api/deals/:id/activities', requireAuth, async (req: AuthRequest, res) => {
    try {
      const id = parseIdParam(req.params.id);
      if (!id) {
        sendError(res, 400, 'Invalid deal ID.');
        return;
      }
      const user = await resolveWorkspaceUser(req);
      const activities = await getActivitiesForDeal(user.id, id);
      if (activities === null) {
        sendError(res, 404, 'Deal not found.');
        return;
      }
      res.json({ activities });
    } catch (error) {
      handleRouteError(res, 'GET /api/deals/:id/activities', error);
    }
  });

  app.post('/api/deals/:id/activities', requireAuth, async (req: AuthRequest, res) => {
    try {
      const id = parseIdParam(req.params.id);
      if (!id) {
        sendError(res, 400, 'Invalid deal ID.');
        return;
      }
      const parsed = activityCreateSchema.safeParse(req.body);
      if (!parsed.success) {
        sendError(res, 400, parsed.error.issues[0]?.message ?? 'Invalid activity details.');
        return;
      }
      const user = await resolveWorkspaceUser(req);
      const activity = await addActivityForDeal(
        user.id,
        id,
        parsed.data.activityType,
        parsed.data.summary,
      );
      if (!activity) {
        sendError(res, 404, 'Deal not found.');
        return;
      }
      const activities = await getActivitiesForDeal(user.id, id);
      res.status(201).json({ activity, activities: activities ?? [] });
    } catch (error) {
      handleRouteError(res, 'POST /api/deals/:id/activities', error);
    }
  });

  // Unknown API route handler
  app.use('/api', (_req, res) => {
    sendError(res, 404, 'API endpoint not found.');
  });

  // Mount Vite middleware in dev or serve built SPA in production
  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Meridian CRM server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((error) => {
  console.error('Failed to start Meridian CRM server:', error);
  process.exit(1);
});
