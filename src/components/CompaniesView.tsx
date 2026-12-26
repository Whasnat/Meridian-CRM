import { useMemo, useState } from 'react';
import { ArrowUpDown, Plus } from 'lucide-react';
import { ACCOUNT_TIERS, type AccountTier, type CompanyRecord } from '../shared/types.ts';
import { formatCurrency } from '../lib/format.ts';

interface CompaniesViewProps {
  companies: CompanyRecord[];
  searchQuery: string;
  onSelectCompany: (company: CompanyRecord) => void;
  onNewCompany: () => void;
}

type SortKey = 'name' | 'industry' | 'contactCount' | 'openDealCount' | 'totalPipeline' | 'wonRevenue';

export function CompaniesView({
  companies,
  searchQuery,
  onSelectCompany,
  onNewCompany,
}: CompaniesViewProps) {
  const [tierFilter, setTierFilter] = useState<'All' | AccountTier>('All');
  const [sortKey, setSortKey] = useState<SortKey>('totalPipeline');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = companies.filter((c) => {
      if (tierFilter !== 'All' && c.accountTier !== tierFilter) return false;
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        c.industry.toLowerCase().includes(q) ||
        (c.city ?? '').toLowerCase().includes(q) ||
        (c.country ?? '').toLowerCase().includes(q)
      );
    });
    list.sort((a, b) => {
      const av = a[sortKey];
      const bv = b[sortKey];
      const cmp =
        typeof av === 'number' && typeof bv === 'number'
          ? av - bv
          : String(av).localeCompare(String(bv));
      return sortDir === 'asc' ? cmp : -cmp;
    });
    return list;
  }, [companies, searchQuery, tierFilter, sortKey, sortDir]);

  const totals = useMemo(() => {
    let pipeline = 0;
    let won = 0;
    let contacts = 0;
    for (const c of filtered) {
      pipeline += c.totalPipeline;
      won += c.wonRevenue;
      contacts += c.contactCount;
    }
    return { pipeline, won, contacts };
  }, [filtered]);

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDir(key === 'name' || key === 'industry' ? 'asc' : 'desc');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex items-center p-1 bg-slate-200/70 rounded-lg">
          {(['All', ...ACCOUNT_TIERS] as const).map((tier) => (
            <button
              key={tier}
              type="button"
              onClick={() => setTierFilter(tier)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                tierFilter === tier
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tier}
            </button>
          ))}
        </div>

        <p className="text-xs text-slate-500 tabular-nums">
          {filtered.length} {filtered.length === 1 ? 'account' : 'accounts'} · {totals.contacts}{' '}
          contacts · {formatCurrency(totals.pipeline)} open · {formatCurrency(totals.won)} won
        </p>
      </div>

      {companies.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl px-6 py-16 text-center">
          <h3 className="font-display text-base font-semibold text-slate-900">
            No companies yet
          </h3>
          <p className="mt-1.5 text-sm text-slate-500">
            Create an account to attach contacts and pipeline opportunities.
          </p>
          <button
            type="button"
            onClick={onNewCompany}
            className="mt-5 inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-sm font-semibold cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Add first company</span>
          </button>
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                  <th className="py-3 px-5 whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => toggleSort('name')}
                      className="inline-flex items-center gap-1 hover:text-slate-900 cursor-pointer"
                    >
                      <span>Company</span>
                      <ArrowUpDown className="w-3 h-3" />
                    </button>
                  </th>
                  <th className="py-3 px-4 whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => toggleSort('industry')}
                      className="inline-flex items-center gap-1 hover:text-slate-900 cursor-pointer"
                    >
                      <span>Industry</span>
                      <ArrowUpDown className="w-3 h-3" />
                    </button>
                  </th>
                  <th className="py-3 px-4 whitespace-nowrap">Tier</th>
                  <th className="py-3 px-4 whitespace-nowrap">Location</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => toggleSort('contactCount')}
                      className="inline-flex items-center gap-1 hover:text-slate-900 cursor-pointer"
                    >
                      <span>Contacts</span>
                      <ArrowUpDown className="w-3 h-3" />
                    </button>
                  </th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => toggleSort('openDealCount')}
                      className="inline-flex items-center gap-1 hover:text-slate-900 cursor-pointer"
                    >
                      <span>Open Deals</span>
                      <ArrowUpDown className="w-3 h-3" />
                    </button>
                  </th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => toggleSort('totalPipeline')}
                      className="inline-flex items-center gap-1 hover:text-slate-900 cursor-pointer"
                    >
                      <span>Open Pipeline</span>
                      <ArrowUpDown className="w-3 h-3" />
                    </button>
                  </th>
                  <th className="py-3 px-5 text-right whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => toggleSort('wonRevenue')}
                      className="inline-flex items-center gap-1 hover:text-slate-900 cursor-pointer"
                    >
                      <span>Won Revenue</span>
                      <ArrowUpDown className="w-3 h-3" />
                    </button>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filtered.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-10 px-4 text-center text-sm text-slate-500">
                      No companies match your search or tier filter.
                    </td>
                  </tr>
                ) : (
                  filtered.map((company) => (
                    <tr
                      key={company.id}
                      onClick={() => onSelectCompany(company)}
                      className="hover:bg-slate-50 transition-colors cursor-pointer"
                    >
                      <td className="py-3 px-5 font-semibold text-slate-900 whitespace-nowrap">
                        {company.name}
                      </td>
                      <td className="py-3 px-4 text-slate-600 whitespace-nowrap">
                        {company.industry}
                      </td>
                      <td className="py-3 px-4 text-xs font-medium text-slate-700 whitespace-nowrap">
                        {company.accountTier}
                      </td>
                      <td className="py-3 px-4 text-slate-600 whitespace-nowrap">
                        {[company.city, company.country].filter(Boolean).join(', ') || '—'}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700">
                        {company.contactCount}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700">
                        {company.openDealCount}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-900 whitespace-nowrap">
                        {formatCurrency(company.totalPipeline)}
                      </td>
                      <td className="py-3 px-5 text-right font-mono tabular-nums text-emerald-700 whitespace-nowrap">
                        {formatCurrency(company.wonRevenue)}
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
