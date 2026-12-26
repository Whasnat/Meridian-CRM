import { useEffect, useState } from 'react';
import { ExternalLink, Pencil, Plus, Trash2, X } from 'lucide-react';
import type { CompanyRecord, ContactRecord, DealRecord } from '../shared/types.ts';
import {
  formatCurrency,
  formatShortDate,
  getStageTextClass,
  isValidHttpUrl,
} from '../lib/format.ts';

interface CompanyDrawerProps {
  company: CompanyRecord;
  contacts: ContactRecord[];
  deals: DealRecord[];
  onClose: () => void;
  onEditCompany: (company: CompanyRecord) => void;
  onDeleteCompany: (companyId: number) => Promise<void>;
  onAddContact: (companyId: number) => void;
  onAddDeal: (companyId: number) => void;
  onOpenDeal: (deal: DealRecord) => void;
}

export function CompanyDrawer({
  company,
  contacts,
  deals,
  onClose,
  onEditCompany,
  onDeleteCompany,
  onAddContact,
  onAddDeal,
  onOpenDeal,
}: CompanyDrawerProps) {
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    setConfirmDelete(false);
  }, [company.id]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const linkedContacts = contacts.filter((c) => c.companyId === company.id);
  const linkedDeals = deals.filter((d) => d.companyId === company.id);
  const safeWebsite = isValidHttpUrl(company.website) ? company.website! : null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true">
      <div className="fixed inset-0 bg-slate-950/35" onClick={onClose} aria-hidden="true" />
      <div className="relative z-10 w-full max-w-xl bg-white h-full border-l border-slate-200 flex flex-col">
        <header className="px-6 py-4 border-b border-slate-200 flex items-start justify-between gap-4 shrink-0">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-xs text-slate-500">
              <span>{company.industry}</span>
              <span aria-hidden="true">·</span>
              <span>{company.accountTier}</span>
            </div>
            <h2 className="mt-1 font-display text-lg font-semibold text-slate-900 truncate">
              {company.name}
            </h2>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => onEditCompany(company)}
              aria-label="Edit company"
              className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-md cursor-pointer"
            >
              <Pencil className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close company details"
              className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-md cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </header>

        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-7">
          {/* Account summary strip */}
          <div className="grid grid-cols-3 border border-slate-200 rounded-lg divide-x divide-slate-200 bg-slate-50/50">
            <div className="px-4 py-3">
              <p className="text-[11px] font-medium text-slate-500">Open Pipeline</p>
              <p className="mt-0.5 font-mono text-sm font-semibold tabular-nums text-slate-900">
                {formatCurrency(company.totalPipeline)}
              </p>
            </div>
            <div className="px-4 py-3">
              <p className="text-[11px] font-medium text-slate-500">Won Revenue</p>
              <p className="mt-0.5 font-mono text-sm font-semibold tabular-nums text-emerald-700">
                {formatCurrency(company.wonRevenue)}
              </p>
            </div>
            <div className="px-4 py-3">
              <p className="text-[11px] font-medium text-slate-500">Contacts</p>
              <p className="mt-0.5 font-mono text-sm font-semibold tabular-nums text-slate-900">
                {linkedContacts.length}
              </p>
            </div>
          </div>

          {/* Account metadata */}
          <dl className="grid grid-cols-2 gap-y-4 gap-x-6 text-sm border-b border-slate-200 pb-6">
            <div>
              <dt className="text-xs text-slate-500">Location</dt>
              <dd className="mt-0.5 text-slate-900">
                {[company.city, company.country].filter(Boolean).join(', ') || '—'}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Website</dt>
              <dd className="mt-0.5">
                {safeWebsite ? (
                  <a
                    href={safeWebsite}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-blue-700 hover:underline truncate max-w-full"
                  >
                    <span className="truncate">{company.domain || safeWebsite}</span>
                    <ExternalLink className="w-3 h-3 shrink-0" />
                  </a>
                ) : (
                  <span className="text-slate-400">—</span>
                )}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Employees</dt>
              <dd className="mt-0.5 font-mono tabular-nums text-slate-900">
                {company.employeeCount ? company.employeeCount.toLocaleString() : '—'}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Annual Revenue</dt>
              <dd className="mt-0.5 font-mono tabular-nums text-slate-900">
                {company.annualRevenue ? formatCurrency(company.annualRevenue) : '—'}
              </dd>
            </div>
            {company.notes && (
              <div className="col-span-2">
                <dt className="text-xs text-slate-500">Notes</dt>
                <dd className="mt-0.5 text-slate-700 leading-relaxed">{company.notes}</dd>
              </div>
            )}
          </dl>

          {/* Linked deals */}
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-sm font-semibold text-slate-900">
                Deals ({linkedDeals.length})
              </h3>
              <button
                type="button"
                onClick={() => onAddDeal(company.id)}
                className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 hover:text-blue-800 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add deal</span>
              </button>
            </div>

            {linkedDeals.length === 0 ? (
              <p className="text-xs text-slate-500 py-2">No deals linked to this account.</p>
            ) : (
              <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg">
                {linkedDeals.map((deal) => (
                  <button
                    key={deal.id}
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenDeal(deal);
                    }}
                    className="w-full px-4 py-3 text-left hover:bg-slate-50 transition-colors flex items-center justify-between gap-4 cursor-pointer"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-900 truncate">{deal.title}</p>
                      <p className="text-xs text-slate-500 mt-0.5">
                        <span className={getStageTextClass(deal.stage)}>{deal.stage}</span>
                        <span aria-hidden="true"> · </span>
                        <span className="tabular-nums">
                          {formatShortDate(deal.expectedCloseDate)}
                        </span>
                      </p>
                    </div>
                    <span className="font-mono text-sm font-semibold tabular-nums text-slate-900 whitespace-nowrap">
                      {formatCurrency(deal.amount)}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </section>

          {/* Linked contacts */}
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-sm font-semibold text-slate-900">
                Contacts ({linkedContacts.length})
              </h3>
              <button
                type="button"
                onClick={() => onAddContact(company.id)}
                className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 hover:text-blue-800 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add contact</span>
              </button>
            </div>

            {linkedContacts.length === 0 ? (
              <p className="text-xs text-slate-500 py-2">No contacts linked to this account.</p>
            ) : (
              <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg">
                {linkedContacts.map((c) => (
                  <div key={c.id} className="px-4 py-3 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-900 truncate">
                        {c.firstName} {c.lastName}
                        {c.isPrimary && (
                          <span className="text-xs font-normal text-blue-700 ml-2">Primary</span>
                        )}
                      </p>
                      <p className="text-xs text-slate-500 truncate mt-0.5">{c.jobTitle}</p>
                    </div>
                    <a
                      href={`mailto:${c.email}`}
                      className="text-xs text-slate-600 hover:text-blue-700 hover:underline truncate max-w-[180px]"
                    >
                      {c.email}
                    </a>
                  </div>
                ))}
              </div>
            )}
          </section>

          <div className="pt-4 border-t border-slate-200">
            {confirmDelete ? (
              <div className="flex items-center justify-between gap-3 text-xs">
                <span className="text-slate-600">
                  Delete {company.name} and its {linkedDeals.length} linked{' '}
                  {linkedDeals.length === 1 ? 'deal' : 'deals'}?
                </span>
                <div className="flex items-center gap-3 shrink-0">
                  <button
                    type="button"
                    onClick={async () => {
                      await onDeleteCompany(company.id);
                      onClose();
                    }}
                    className="font-semibold text-rose-700 hover:underline cursor-pointer"
                  >
                    Confirm delete
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(false)}
                    className="text-slate-500 hover:text-slate-900 cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-rose-700 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Delete company</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
