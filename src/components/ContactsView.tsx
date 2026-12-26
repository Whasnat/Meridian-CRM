import { useMemo, useState } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import type { CompanyRecord, ContactRecord } from '../shared/types.ts';
import { getInitials } from '../lib/format.ts';

interface ContactsViewProps {
  contacts: ContactRecord[];
  companies: CompanyRecord[];
  searchQuery: string;
  onEditContact: (contact: ContactRecord) => void;
  onDeleteContact: (contactId: number) => Promise<void>;
  onOpenCompanyById: (companyId: number) => void;
  onNewContact: () => void;
}

export function ContactsView({
  contacts,
  companies,
  searchQuery,
  onEditContact,
  onDeleteContact,
  onOpenCompanyById,
  onNewContact,
}: ContactsViewProps) {
  const [companyFilter, setCompanyFilter] = useState<string>('All');
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return contacts.filter((c) => {
      if (companyFilter !== 'All') {
        if (companyFilter === 'Unassigned' && c.companyId !== null) return false;
        if (companyFilter !== 'Unassigned' && String(c.companyId) !== companyFilter) return false;
      }
      if (!q) return true;
      const fullName = `${c.firstName} ${c.lastName}`.toLowerCase();
      return (
        fullName.includes(q) ||
        c.email.toLowerCase().includes(q) ||
        c.jobTitle.toLowerCase().includes(q) ||
        (c.companyName ?? '').toLowerCase().includes(q)
      );
    });
  }, [contacts, searchQuery, companyFilter]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <select
          aria-label="Filter contacts by company"
          value={companyFilter}
          onChange={(e) => setCompanyFilter(e.target.value)}
          className="px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 bg-white text-slate-700 focus:border-blue-600 focus:outline-none cursor-pointer"
        >
          <option value="All">All companies</option>
          <option value="Unassigned">Unassigned</option>
          {companies.map((c) => (
            <option key={c.id} value={String(c.id)}>
              {c.name}
            </option>
          ))}
        </select>

        <p className="text-xs text-slate-500 tabular-nums">
          Showing {filtered.length} of {contacts.length} contacts
        </p>
      </div>

      {contacts.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl px-6 py-16 text-center">
          <h3 className="font-display text-base font-semibold text-slate-900">
            No contacts yet
          </h3>
          <p className="mt-1.5 text-sm text-slate-500">
            Add buyers and executive sponsors linked to your company accounts.
          </p>
          <button
            type="button"
            onClick={onNewContact}
            className="mt-5 inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-sm font-semibold cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Add first contact</span>
          </button>
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                  <th className="py-3 px-5 whitespace-nowrap">Name</th>
                  <th className="py-3 px-4 whitespace-nowrap">Job Title</th>
                  <th className="py-3 px-4 whitespace-nowrap">Company</th>
                  <th className="py-3 px-4 whitespace-nowrap">Email</th>
                  <th className="py-3 px-4 whitespace-nowrap">Phone</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">Deals</th>
                  <th className="py-3 px-5 text-right whitespace-nowrap">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filtered.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-10 px-4 text-center text-sm text-slate-500">
                      No contacts match your current filters.
                    </td>
                  </tr>
                ) : (
                  filtered.map((contact) => (
                    <tr key={contact.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-3 px-5 whitespace-nowrap">
                        <div className="flex items-center gap-3">
                          <div className="w-7 h-7 rounded-full bg-slate-100 border border-slate-200 text-slate-700 text-[11px] font-semibold flex items-center justify-center shrink-0">
                            {getInitials(contact.firstName, contact.lastName)}
                          </div>
                          <div>
                            <span className="font-medium text-slate-900">
                              {contact.firstName} {contact.lastName}
                            </span>
                            {contact.isPrimary && (
                              <span className="text-xs text-blue-700 ml-2">Primary</span>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-4 text-slate-600 whitespace-nowrap">
                        {contact.jobTitle}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        {contact.companyId && contact.companyName ? (
                          <button
                            type="button"
                            onClick={() => onOpenCompanyById(contact.companyId!)}
                            className="text-slate-700 hover:text-blue-700 hover:underline cursor-pointer"
                          >
                            {contact.companyName}
                          </button>
                        ) : (
                          <span className="text-slate-400">Unassigned</span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-slate-600 whitespace-nowrap">
                        <a
                          href={`mailto:${contact.email}`}
                          className="hover:text-blue-700 hover:underline"
                        >
                          {contact.email}
                        </a>
                      </td>
                      <td className="py-3 px-4 text-slate-600 font-mono text-xs tabular-nums whitespace-nowrap">
                        {contact.phone || '—'}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700">
                        {contact.dealCount}
                      </td>
                      <td className="py-3 px-5 text-right whitespace-nowrap">
                        {confirmDeleteId === contact.id ? (
                          <span className="inline-flex items-center gap-2 text-xs">
                            <button
                              type="button"
                              onClick={async () => {
                                await onDeleteContact(contact.id);
                                setConfirmDeleteId(null);
                              }}
                              className="font-semibold text-rose-700 hover:underline cursor-pointer"
                            >
                              Delete
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="text-slate-500 hover:text-slate-900 cursor-pointer"
                            >
                              Cancel
                            </button>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => onEditContact(contact)}
                              aria-label={`Edit ${contact.firstName} ${contact.lastName}`}
                              className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-md cursor-pointer"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(contact.id)}
                              aria-label={`Delete ${contact.firstName} ${contact.lastName}`}
                              className="p-1.5 text-slate-500 hover:text-rose-700 hover:bg-rose-50 rounded-md cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </span>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
