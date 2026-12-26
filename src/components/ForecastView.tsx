import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Legend,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ArrowRight } from 'lucide-react';
import type { ForecastSummary } from '../shared/types.ts';
import { formatCompactCurrency, formatCurrency, getStageBarColor } from '../lib/format.ts';

interface ForecastViewProps {
  forecast: ForecastSummary;
  onSelectQuarterPipeline: (quarter: string) => void;
}

const TYPE_COLORS: Record<string, string> = {
  'New Business': '#1d4ed8',
  Expansion: '#0f766e',
  Renewal: '#64748b',
};

export function ForecastView({ forecast, onSelectQuarterPipeline }: ForecastViewProps) {
  const activeStages = forecast.byStage.filter((s) => s.dealCount > 0 || s.stage !== 'Closed Lost');

  return (
    <div className="space-y-6">
      {/* Top KPI summary strip */}
      <div className="bg-white border border-slate-200 rounded-xl grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-slate-200">
        <div className="px-5 py-4">
          <p className="text-xs font-medium text-slate-500">Projected Revenue</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
            {formatCurrency(forecast.projectedTotal)}
          </p>
          <p className="mt-1 text-xs text-slate-500">Closed won + weighted open</p>
        </div>
        <div className="px-5 py-4 border-l border-slate-200 lg:border-l-0">
          <p className="text-xs font-medium text-slate-500">Committed Won</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold text-emerald-700 tabular-nums">
            {formatCurrency(forecast.closedWonTotal)}
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            {forecast.closedWonCount} closed won
          </p>
        </div>
        <div className="px-5 py-4">
          <p className="text-xs font-medium text-slate-500">Weighted Open</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold text-blue-700 tabular-nums">
            {formatCurrency(forecast.weightedOpenPipeline)}
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            From {formatCompactCurrency(forecast.totalOpenPipeline)} open
          </p>
        </div>
        <div className="px-5 py-4 border-l border-slate-200 lg:border-l-0">
          <p className="text-xs font-medium text-slate-500">Average Deal Size</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
            {formatCurrency(forecast.avgDealSize)}
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            {forecast.winRate}% historical win rate
          </p>
        </div>
      </div>

      {forecast.quarters.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl px-6 py-16 text-center">
          <h3 className="font-display text-base font-semibold text-slate-900">
            No forecast data yet
          </h3>
          <p className="mt-1.5 text-sm text-slate-500">
            Add deals with expected close dates to generate quarterly revenue forecast charts.
          </p>
        </div>
      ) : (
        <>
          {/* Primary Quarterly Revenue Forecast Chart */}
          <section className="bg-white border border-slate-200 rounded-xl p-6">
            <div className="flex flex-wrap items-baseline justify-between gap-2 mb-5">
              <div>
                <h2 className="font-display text-base font-semibold text-slate-900">
                  Quarterly Revenue Forecast
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Unweighted pipeline stacked by confidence tier alongside probability-weighted
                  revenue line
                </p>
              </div>
              <span className="text-xs font-mono tabular-nums text-slate-500">
                USD · By Expected Close Date
              </span>
            </div>

            <div className="h-[340px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart
                  data={forecast.quarters}
                  margin={{ top: 10, right: 16, left: 4, bottom: 8 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                  <XAxis
                    dataKey="quarter"
                    tick={{ fill: '#475569', fontSize: 12 }}
                    axisLine={{ stroke: '#cbd5e1' }}
                    tickLine={false}
                  />
                  <YAxis
                    tickFormatter={(v: number) => formatCompactCurrency(v)}
                    tick={{ fill: '#475569', fontSize: 12 }}
                    axisLine={false}
                    tickLine={false}
                    width={64}
                  />
                  <Tooltip
                    formatter={(value: unknown, name: unknown) => [
                      formatCurrency(Number(value ?? 0)),
                      String(name ?? ''),
                    ]}
                    contentStyle={{
                      backgroundColor: '#ffffff',
                      border: '1px solid #e2e8f0',
                      borderRadius: '8px',
                      fontSize: '12px',
                      boxShadow: '0 4px 12px rgba(15, 23, 42, 0.08)',
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '12px' }} />
                  <Bar
                    dataKey="closedWon"
                    name="Closed Won"
                    stackId="a"
                    fill="#059669"
                    radius={[0, 0, 0, 0]}
                    maxBarSize={56}
                  />
                  <Bar
                    dataKey="commit"
                    name="Commit (70%+)"
                    stackId="a"
                    fill="#1d4ed8"
                    maxBarSize={56}
                  />
                  <Bar
                    dataKey="bestCase"
                    name="Best Case (40–69%)"
                    stackId="a"
                    fill="#60a5fa"
                    maxBarSize={56}
                  />
                  <Bar
                    dataKey="earlyPipeline"
                    name="Early Stage (<40%)"
                    stackId="a"
                    fill="#cbd5e1"
                    radius={[4, 4, 0, 0]}
                    maxBarSize={56}
                  />
                  <Line
                    type="monotone"
                    dataKey="weightedForecast"
                    name="Weighted Forecast"
                    stroke="#0f172a"
                    strokeWidth={2.5}
                    dot={{ r: 4, fill: '#0f172a', strokeWidth: 2, stroke: '#ffffff' }}
                    activeDot={{ r: 6 }}
                  />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </section>

          {/* Secondary charts: Stage breakdown + Revenue mix by deal type */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <section className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6">
              <div className="mb-4">
                <h2 className="font-display text-base font-semibold text-slate-900">
                  Pipeline Value by Stage
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Unweighted deal value distributed across pipeline stages
                </p>
              </div>
              <div className="h-[260px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={activeStages}
                    layout="vertical"
                    margin={{ top: 4, right: 24, left: 16, bottom: 4 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
                    <XAxis
                      type="number"
                      tickFormatter={(v: number) => formatCompactCurrency(v)}
                      tick={{ fill: '#475569', fontSize: 12 }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      type="category"
                      dataKey="stage"
                      tick={{ fill: '#334155', fontSize: 12 }}
                      axisLine={false}
                      tickLine={false}
                      width={100}
                    />
                    <Tooltip
                      formatter={(value: unknown) => [formatCurrency(Number(value ?? 0)), 'Value']}
                      contentStyle={{
                        backgroundColor: '#ffffff',
                        border: '1px solid #e2e8f0',
                        borderRadius: '8px',
                        fontSize: '12px',
                      }}
                    />
                    <Bar dataKey="totalAmount" radius={[0, 4, 4, 0]} maxBarSize={28}>
                      {activeStages.map((entry) => (
                        <Cell key={entry.stage} fill={getStageBarColor(entry.stage)} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </section>

            <section className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between">
              <div>
                <h2 className="font-display text-base font-semibold text-slate-900">
                  Revenue Mix by Deal Type
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Active and closed won revenue segmented by motion
                </p>
              </div>

              <div className="my-6 space-y-5">
                {(() => {
                  const totalMix = forecast.byType.reduce((acc, r) => acc + r.totalAmount, 0);
                  return forecast.byType.map((row) => {
                    const pct = totalMix > 0 ? Math.round((row.totalAmount / totalMix) * 100) : 0;
                    return (
                      <div key={row.dealType}>
                        <div className="flex items-baseline justify-between gap-2 text-sm">
                          <span className="font-medium text-slate-900">
                            {row.dealType}
                            <span className="text-xs font-normal text-slate-500 ml-2 tabular-nums">
                              {row.dealCount} {row.dealCount === 1 ? 'deal' : 'deals'}
                            </span>
                          </span>
                          <span className="font-mono tabular-nums text-slate-900">
                            {formatCurrency(row.totalAmount)}
                            <span className="text-xs text-slate-500 ml-1.5">{pct}%</span>
                          </span>
                        </div>
                        <div className="mt-2 h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                          <div
                            className="h-full rounded-full transition-all duration-300"
                            style={{
                              width: `${pct}%`,
                              backgroundColor: TYPE_COLORS[row.dealType] ?? '#475569',
                            }}
                          />
                        </div>
                      </div>
                    );
                  });
                })()}
              </div>

              <div className="pt-4 border-t border-slate-100 flex items-baseline justify-between text-xs text-slate-500">
                <span>Weighted across all open &amp; won deals</span>
                <span className="font-mono font-semibold text-slate-900 tabular-nums">
                  {formatCurrency(forecast.projectedTotal)}
                </span>
              </div>
            </section>
          </div>

          {/* Quarterly Forecast Ledger Table */}
          <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-baseline justify-between gap-2">
              <div>
                <h2 className="font-display text-base font-semibold text-slate-900">
                  Quarterly Forecast Breakdown
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Select a quarter row to inspect its underlying deals in the pipeline
                </p>
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                    <th className="py-3 px-5 whitespace-nowrap">Quarter</th>
                    <th className="py-3 px-4 text-right whitespace-nowrap">Deals</th>
                    <th className="py-3 px-4 text-right whitespace-nowrap">Closed Won</th>
                    <th className="py-3 px-4 text-right whitespace-nowrap">Commit (70%+)</th>
                    <th className="py-3 px-4 text-right whitespace-nowrap">Best Case</th>
                    <th className="py-3 px-4 text-right whitespace-nowrap">Unweighted Total</th>
                    <th className="py-3 px-4 text-right whitespace-nowrap">Weighted Forecast</th>
                    <th className="py-3 px-4 text-right whitespace-nowrap">Avg. Prob.</th>
                    <th className="py-3 px-4 w-10" aria-label="Open quarter" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {forecast.quarters.map((q) => (
                    <tr
                      key={q.quarter}
                      onClick={() => onSelectQuarterPipeline(q.quarter)}
                      className="hover:bg-slate-50 transition-colors cursor-pointer"
                    >
                      <td className="py-3 px-5 font-semibold text-slate-900 whitespace-nowrap">
                        {q.quarter}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-600">
                        {q.dealCount}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-emerald-700 whitespace-nowrap">
                        {formatCurrency(q.closedWon)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-blue-700 whitespace-nowrap">
                        {formatCurrency(q.commit)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                        {formatCurrency(q.bestCase)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-900 whitespace-nowrap">
                        {formatCurrency(q.totalUnweighted)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono font-semibold tabular-nums text-slate-900 whitespace-nowrap">
                        {formatCurrency(q.weightedForecast)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-600">
                        {q.avgProbability}%
                      </td>
                      <td className="py-3 px-4 text-right text-slate-400">
                        <ArrowRight className="w-3.5 h-3.5 inline" />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
