import { useMemo, useState } from 'react';
import { ArrowUpDown, Columns3, List, Plus } from 'lucide-react';
import {
  DEAL_STAGES,
  DEAL_TYPES,
  parseQuarterKey,
  type DealRecord,
  type DealStage,
  type DealType,
} from '../shared/types.ts';
import {
  formatCompactCurrency,
  formatCurrency,
  formatShortDate,
  getStageTextClass,
} from '../lib/format.ts';

interface PipelineViewProps {
  deals: DealRecord[];
  searchQuery: string;
  selectedQuarter: string;
  onSelectQuarter: (q: string) => void;
  onOpenDeal: (deal: DealRecord) => void;
  onOpenCompanyById: (companyId: number) => void;
  onMoveDealStage: (dealId: number, nextStage: DealStage) => Promise<void>;
  onNewDeal: (defaultStage?: DealStage) => void;
}

type SortField = 'title' | 'companyName' | 'amount' | 'weightedAmount' | 'expectedCloseDate' | 'stage';

export function PipelineView({
  deals,
  searchQuery,
  selectedQuarter,
  onSelectQuarter,
  onOpenDeal,
  onOpenCompanyById,
  onMoveDealStage,
  onNewDeal,
}: PipelineViewProps) {
  const [viewMode, setViewMode] = useState<'board' | 'table'>('board');
  const [selectedType, setSelectedType] = useState<'All' | DealType>('All');
  const [sortField, setSortField] = useState<SortField>('expectedCloseDate');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');
  const [draggedDealId, setDraggedDealId] = useState<number | null>(null);
  const [dragOverStage, setDragOverStage] = useState<DealStage | null>(null);

  const quarters = useMemo(() => {
    const set = new Set<string>();
    for (const d of deals) {
      if (d.quarter && d.quarter !== 'Unscheduled') set.add(d.quarter);
    }
    return Array.from(set).sort((a, b) => parseQuarterKey(a) - parseQuarterKey(b));
  }, [deals]);

  const filteredDeals = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return deals.filter((deal) => {
      if (selectedQuarter !== 'All' && deal.quarter !== selectedQuarter) return false;
      if (selectedType !== 'All' && deal.dealType !== selectedType) return false;
      if (!q) return true;
      return (
        deal.title.toLowerCase().includes(q) ||
        deal.companyName.toLowerCase().includes(q) ||
        (deal.contactName ?? '').toLowerCase().includes(q) ||
        deal.stage.toLowerCase().includes(q)
      );
    });
  }, [deals, searchQuery, selectedQuarter, selectedType]);

  const summary = useMemo(() => {
    let openTotal = 0;
    let weightedOpen = 0;
    let closedWon = 0;
    let openCount = 0;
    let wonCount = 0;
    let lostCount = 0;
    for (const d of filteredDeals) {
      if (d.stage === 'Closed Won') {
        closedWon += d.amount;
        wonCount += 1;
      } else if (d.stage === 'Closed Lost') {
        lostCount += 1;
      } else {
        openTotal += d.amount;
        weightedOpen += d.weightedAmount;
        openCount += 1;
      }
    }
    const closedCount = wonCount + lostCount;
    const winRate = closedCount > 0 ? Math.round((wonCount / closedCount) * 100) : 0;
    return { openTotal, weightedOpen, closedWon, openCount, wonCount, lostCount, winRate };
  }, [filteredDeals]);

  const sortedDeals = useMemo(() => {
    const list = [...filteredDeals];
    list.sort((a, b) => {
      let cmp = 0;
      if (sortField === 'amount' || sortField === 'weightedAmount') {
        cmp = a[sortField] - b[sortField];
      } else if (sortField === 'stage') {
        cmp = DEAL_STAGES.indexOf(a.stage) - DEAL_STAGES.indexOf(b.stage);
      } else {
        cmp = a[sortField].localeCompare(b[sortField]);
      }
      return sortDir === 'asc' ? cmp : -cmp;
    });
    return list;
  }, [filteredDeals, sortField, sortDir]);

  const dealsByStage = useMemo(() => {
    const map = new Map<DealStage, DealRecord[]>();
    for (const stage of DEAL_STAGES) {
      map.set(stage, []);
    }
    for (const d of filteredDeals) {
      map.get(d.stage)?.push(d);
    }
    return map;
  }, [filteredDeals]);

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortDir(field === 'amount' || field === 'weightedAmount' ? 'desc' : 'asc');
    }
  };

  const handleDropOnStage = async (stage: DealStage) => {
    setDragOverStage(null);
    if (draggedDealId === null) return;
    const deal = deals.find((d) => d.id === draggedDealId);
    setDraggedDealId(null);
    if (!deal || deal.stage === stage) return;
    await onMoveDealStage(deal.id, stage);
  };

  return (
    <div className="space-y-6">
      {/* KPI summary strip — single clean white surface with vertical dividers */}
      <div className="bg-white border border-slate-200 rounded-xl grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-slate-200">
        <div className="px-5 py-4">
          <p className="text-xs font-medium text-slate-500">Open Pipeline</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
            {formatCurrency(summary.openTotal)}
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            {summary.openCount} active {summary.openCount === 1 ? 'deal' : 'deals'}
          </p>
        </div>
        <div className="px-5 py-4 border-l border-slate-200 lg:border-l-0">
          <p className="text-xs font-medium text-slate-500">Weighted Forecast</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold text-blue-700 tabular-nums">
            {formatCurrency(summary.weightedOpen)}
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            Probability-adjusted open deals
          </p>
        </div>
        <div className="px-5 py-4">
          <p className="text-xs font-medium text-slate-500">Closed Won</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold text-emerald-700 tabular-nums">
            {formatCurrency(summary.closedWon)}
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            {summary.wonCount} won {summary.wonCount === 1 ? 'deal' : 'deals'}
          </p>
        </div>
        <div className="px-5 py-4 border-l border-slate-200 lg:border-l-0">
          <p className="text-xs font-medium text-slate-500">Win Rate</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
            {summary.winRate}%
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            {summary.wonCount} won · {summary.lostCount} lost
          </p>
        </div>
      </div>

      {/* Filter toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          {/* Segmented view switch */}
          <div className="inline-flex items-center p-1 bg-slate-200/70 rounded-lg">
            <button
              type="button"
              onClick={() => setViewMode('board')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                viewMode === 'board'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Columns3 className="w-3.5 h-3.5" />
              <span>Board</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('table')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                viewMode === 'table'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <List className="w-3.5 h-3.5" />
              <span>Table</span>
            </button>
          </div>

          <select
            aria-label="Filter by close quarter"
            value={selectedQuarter}
            onChange={(e) => onSelectQuarter(e.target.value)}
            className="px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 bg-white text-slate-700 focus:border-blue-600 focus:outline-none cursor-pointer"
          >
            <option value="All">All quarters</option>
            {quarters.map((q) => (
              <option key={q} value={q}>
                {q}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by deal type"
            value={selectedType}
            onChange={(e) => setSelectedType(e.target.value as 'All' | DealType)}
            className="px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 bg-white text-slate-700 focus:border-blue-600 focus:outline-none cursor-pointer"
          >
            <option value="All">All deal types</option>
            {DEAL_TYPES.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>

          {(selectedQuarter !== 'All' || selectedType !== 'All' || searchQuery.trim()) && (
            <button
              type="button"
              onClick={() => {
                onSelectQuarter('All');
                setSelectedType('All');
              }}
              className="text-xs font-medium text-blue-700 hover:text-blue-800 cursor-pointer whitespace-nowrap"
            >
              Clear filters
            </button>
          )}
        </div>

        <p className="text-xs text-slate-500 tabular-nums">
          Showing {filteredDeals.length} of {deals.length} deals
        </p>
      </div>

      {/* Empty state */}
      {deals.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl px-6 py-16 text-center">
          <h3 className="font-display text-base font-semibold text-slate-900">
            No deals in your pipeline yet
          </h3>
          <p className="mt-1.5 text-sm text-slate-500 max-w-md mx-auto">
            Create your first deal linked to a company account to start tracking stages and
            quarterly revenue forecasts.
          </p>
          <button
            type="button"
            onClick={() => onNewDeal('Prospecting')}
            className="mt-5 inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-sm font-semibold cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Add first deal</span>
          </button>
        </div>
      ) : viewMode === 'board' ? (
        /* Kanban board */
        <div className="overflow-x-auto pipeline-scroll pb-4 -mx-1 px-1">
          <div className="grid grid-flow-col auto-cols-[276px] gap-4 items-start">
            {DEAL_STAGES.map((stage) => {
              const stageDeals = dealsByStage.get(stage) ?? [];
              const stageSum = stageDeals.reduce((acc, d) => acc + d.amount, 0);
              const isDropTarget = dragOverStage === stage;
              return (
                <section
                  key={stage}
                  onDragOver={(e) => {
                    e.preventDefault();
                    if (dragOverStage !== stage) setDragOverStage(stage);
                  }}
                  onDragLeave={() => {
                    if (dragOverStage === stage) setDragOverStage(null);
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    handleDropOnStage(stage);
                  }}
                  className={`rounded-xl border transition-colors min-h-[260px] flex flex-col ${
                    isDropTarget
                      ? 'bg-blue-50/70 border-blue-400'
                      : 'bg-slate-100/75 border-slate-200/80'
                  }`}
                >
                  <header className="px-3.5 py-3 border-b border-slate-200/80 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <h3 className={`text-sm font-semibold truncate ${getStageTextClass(stage)}`}>
                          {stage}
                        </h3>
                        <span className="text-xs font-mono tabular-nums text-slate-500">
                          {stageDeals.length}
                        </span>
                      </div>
                      <p className="text-xs font-mono tabular-nums text-slate-600 mt-0.5">
                        {formatCompactCurrency(stageSum)}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onNewDeal(stage)}
                      title={`Add deal in ${stage}`}
                      aria-label={`Add deal in ${stage}`}
                      className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-white rounded-md transition-colors cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </header>

                  <div className="p-2.5 space-y-2.5 flex-1">
                    {stageDeals.length === 0 ? (
                      <div className="px-3 py-8 text-center text-xs text-slate-400">
                        Drop a deal here
                      </div>
                    ) : (
                      stageDeals.map((deal) => (
                        <article
                          key={deal.id}
                          draggable
                          onDragStart={() => setDraggedDealId(deal.id)}
                          onDragEnd={() => {
                            setDraggedDealId(null);
                            setDragOverStage(null);
                          }}
                          onClick={() => onOpenDeal(deal)}
                          className={`bg-white border border-slate-200 rounded-lg p-3.5 hover:border-slate-300 transition-colors cursor-pointer ${
                            draggedDealId === deal.id ? 'opacity-50' : 'opacity-100'
                          }`}
                        >
                          <p className="text-xs font-medium text-slate-500 truncate">
                            {deal.companyName}
                          </p>
                          <h4 className="mt-1 text-sm font-semibold text-slate-900 leading-snug line-clamp-2">
                            {deal.title}
                          </h4>

                          <div className="mt-3 flex items-baseline justify-between gap-2">
                            <span className="font-mono text-sm font-semibold text-slate-900 tabular-nums">
                              {formatCurrency(deal.amount)}
                            </span>
                            <span className="text-xs font-mono tabular-nums text-slate-500">
                              {deal.probability}%
                            </span>
                          </div>

                          <div className="mt-2.5 pt-2.5 border-t border-slate-100 flex items-center justify-between gap-2 text-xs text-slate-500">
                            <span className="tabular-nums truncate">
                              {formatShortDate(deal.expectedCloseDate)}
                            </span>
                            <span className="truncate">{deal.quarter}</span>
                          </div>
                        </article>
                      ))
                    )}
                  </div>
                </section>
              );
            })}
          </div>
        </div>
      ) : (
        /* High-density table view */
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                  <th className="py-3 px-4 whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => handleSort('title')}
                      className="inline-flex items-center gap-1 hover:text-slate-900 cursor-pointer"
                    >
                      <span>Deal</span>
                      <ArrowUpDown className="w-3 h-3" />
                    </button>
                  </th>
                  <th className="py-3 px-4 whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => handleSort('companyName')}
                      className="inline-flex items-center gap-1 hover:text-slate-900 cursor-pointer"
                    >
                      <span>Company</span>
                      <ArrowUpDown className="w-3 h-3" />
                    </button>
                  </th>
                  <th className="py-3 px-4 whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => handleSort('stage')}
                      className="inline-flex items-center gap-1 hover:text-slate-900 cursor-pointer"
                    >
                      <span>Stage</span>
                      <ArrowUpDown className="w-3 h-3" />
                    </button>
                  </th>
                  <th className="py-3 px-4 whitespace-nowrap text-right">
                    <button
                      type="button"
                      onClick={() => handleSort('amount')}
                      className="inline-flex items-center gap-1 hover:text-slate-900 cursor-pointer"
                    >
                      <span>Amount</span>
                      <ArrowUpDown className="w-3 h-3" />
                    </button>
                  </th>
                  <th className="py-3 px-4 whitespace-nowrap text-right">Prob.</th>
                  <th className="py-3 px-4 whitespace-nowrap text-right">
                    <button
                      type="button"
                      onClick={() => handleSort('weightedAmount')}
                      className="inline-flex items-center gap-1 hover:text-slate-900 cursor-pointer"
                    >
                      <span>Weighted</span>
                      <ArrowUpDown className="w-3 h-3" />
                    </button>
                  </th>
                  <th className="py-3 px-4 whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => handleSort('expectedCloseDate')}
                      className="inline-flex items-center gap-1 hover:text-slate-900 cursor-pointer"
                    >
                      <span>Close Date</span>
                      <ArrowUpDown className="w-3 h-3" />
                    </button>
                  </th>
                  <th className="py-3 px-4 whitespace-nowrap">Type</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {sortedDeals.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-10 px-4 text-center text-sm text-slate-500">
                      No deals match the current filters.
                    </td>
                  </tr>
                ) : (
                  sortedDeals.map((deal) => (
                    <tr
                      key={deal.id}
                      onClick={() => onOpenDeal(deal)}
                      className="hover:bg-slate-50/80 transition-colors cursor-pointer"
                    >
                      <td className="py-3 px-4 font-medium text-slate-900 max-w-[260px] truncate">
                        {deal.title}
                      </td>
                      <td className="py-3 px-4 text-slate-600 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onOpenCompanyById(deal.companyId);
                          }}
                          className="hover:text-blue-700 hover:underline cursor-pointer"
                        >
                          {deal.companyName}
                        </button>
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <select
                          aria-label={`Change stage for ${deal.title}`}
                          value={deal.stage}
                          onClick={(e) => e.stopPropagation()}
                          onChange={(e) => {
                            e.stopPropagation();
                            onMoveDealStage(deal.id, e.target.value as DealStage);
                          }}
                          className={`text-xs font-medium bg-transparent border border-transparent hover:border-slate-200 rounded px-1.5 py-1 focus:border-blue-600 focus:outline-none cursor-pointer ${getStageTextClass(deal.stage)}`}
                        >
                          {DEAL_STAGES.map((s) => (
                            <option key={s} value={s} className="text-slate-900">
                              {s}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-900 whitespace-nowrap">
                        {formatCurrency(deal.amount)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-600 whitespace-nowrap">
                        {deal.probability}%
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                        {formatCurrency(deal.weightedAmount)}
                      </td>
                      <td className="py-3 px-4 text-slate-600 tabular-nums whitespace-nowrap">
                        {formatShortDate(deal.expectedCloseDate)}
                        <span className="text-slate-400"> · {deal.quarter}</span>
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-600 whitespace-nowrap">
                        {deal.dealType}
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
