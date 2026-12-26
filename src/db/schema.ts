import { relations } from 'drizzle-orm';
import {
  boolean,
  index,
  integer,
  numeric,
  pgTable,
  serial,
  text,
  timestamp,
} from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull(),
  displayName: text('display_name'),
  photoUrl: text('photo_url'),
  hasSeeded: boolean('has_seeded').notNull().default(false),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const companies = pgTable(
  'companies',
  {
    id: serial('id').primaryKey(),
    ownerId: integer('owner_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    name: text('name').notNull(),
    industry: text('industry').notNull(),
    website: text('website'),
    domain: text('domain'),
    employeeCount: integer('employee_count'),
    annualRevenue: numeric('annual_revenue', { precision: 14, scale: 2 }),
    city: text('city'),
    country: text('country'),
    accountTier: text('account_tier').notNull().default('Mid-Market'),
    notes: text('notes'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [index('companies_owner_idx').on(table.ownerId)],
);

export const contacts = pgTable(
  'contacts',
  {
    id: serial('id').primaryKey(),
    ownerId: integer('owner_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    companyId: integer('company_id').references(() => companies.id, {
      onDelete: 'set null',
    }),
    firstName: text('first_name').notNull(),
    lastName: text('last_name').notNull(),
    email: text('email').notNull(),
    phone: text('phone'),
    jobTitle: text('job_title').notNull(),
    isPrimary: boolean('is_primary').notNull().default(false),
    notes: text('notes'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    index('contacts_owner_idx').on(table.ownerId),
    index('contacts_company_idx').on(table.companyId),
  ],
);

export const deals = pgTable(
  'deals',
  {
    id: serial('id').primaryKey(),
    ownerId: integer('owner_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    companyId: integer('company_id')
      .references(() => companies.id, { onDelete: 'cascade' })
      .notNull(),
    primaryContactId: integer('primary_contact_id').references(() => contacts.id, {
      onDelete: 'set null',
    }),
    title: text('title').notNull(),
    amount: numeric('amount', { precision: 14, scale: 2 }).notNull(),
    stage: text('stage').notNull().default('Prospecting'),
    probability: integer('probability').notNull().default(20),
    expectedCloseDate: text('expected_close_date').notNull(), // YYYY-MM-DD
    dealType: text('deal_type').notNull().default('New Business'),
    source: text('source').notNull().default('Outbound'),
    nextStep: text('next_step'),
    notes: text('notes'),
    closedAt: timestamp('closed_at'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    index('deals_owner_idx').on(table.ownerId),
    index('deals_company_idx').on(table.companyId),
    index('deals_stage_idx').on(table.stage),
    index('deals_close_date_idx').on(table.expectedCloseDate),
  ],
);

export const dealActivities = pgTable(
  'deal_activities',
  {
    id: serial('id').primaryKey(),
    ownerId: integer('owner_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    dealId: integer('deal_id')
      .references(() => deals.id, { onDelete: 'cascade' })
      .notNull(),
    activityType: text('activity_type').notNull().default('Note'),
    summary: text('summary').notNull(),
    occurredAt: timestamp('occurred_at').defaultNow().notNull(),
  },
  (table) => [
    index('deal_activities_deal_idx').on(table.dealId),
    index('deal_activities_owner_idx').on(table.ownerId),
  ],
);

export const usersRelations = relations(users, ({ many }) => ({
  companies: many(companies),
  contacts: many(contacts),
  deals: many(deals),
  activities: many(dealActivities),
}));

export const companiesRelations = relations(companies, ({ one, many }) => ({
  owner: one(users, {
    fields: [companies.ownerId],
    references: [users.id],
  }),
  contacts: many(contacts),
  deals: many(deals),
}));

export const contactsRelations = relations(contacts, ({ one, many }) => ({
  owner: one(users, {
    fields: [contacts.ownerId],
    references: [users.id],
  }),
  company: one(companies, {
    fields: [contacts.companyId],
    references: [companies.id],
  }),
  deals: many(deals),
}));

export const dealsRelations = relations(deals, ({ one, many }) => ({
  owner: one(users, {
    fields: [deals.ownerId],
    references: [users.id],
  }),
  company: one(companies, {
    fields: [deals.companyId],
    references: [companies.id],
  }),
  primaryContact: one(contacts, {
    fields: [deals.primaryContactId],
    references: [contacts.id],
  }),
  activities: many(dealActivities),
}));

export const dealActivitiesRelations = relations(dealActivities, ({ one }) => ({
  owner: one(users, {
    fields: [dealActivities.ownerId],
    references: [users.id],
  }),
  deal: one(deals, {
    fields: [dealActivities.dealId],
    references: [deals.id],
  }),
}));
