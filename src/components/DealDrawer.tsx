import { useEffect, useState, type FormEvent } from 'react';
import { Trash2, X } from 'lucide-react';
import {
  ACTIVITY_TYPES,
  DEAL_SOURCES,
  DEAL_STAGE_DEFAULT_PROBABILITY,
  DEAL_STAGES,
  DEAL_TYPES,
  type ActivityType,
  type CompanyRecord,
  type ContactRecord,
  type DealActivityRecord,
  type DealRecord,
  type DealSource,
  type DealStage,
  type DealType,
} from '../shared/types.ts';
import { formatCurrency, formatTimestamp, getStageTextClass } from '../lib/format.ts';
import { authFetch } from '../lib/firebase.ts';
import type { NewDealPayload } from './Modals.tsx';

interface DealDrawerProps {
  deal: DealRecord;
  companies: CompanyRecord[];
  contacts: ContactRecord[];
  onClose: () => void;
  onUpdate: (dealId: number, payload: Partial<NewDealPayload>) => Promise<void>;
  onDelete: (dealId: number) => Promise<void>;
  onOpenCompanyById: (companyId: number) => void;
}

export function DealDrawer({
  deal,
  companies,
  contacts,
  onClose,
  onUpdate,
  onDelete,
  onOpenCompanyById,
}: DealDrawerProps) {
  const [title, setTitle] = useState(deal.title);
  const [companyId, setCompanyId] = useState(deal.companyId);
  const [primaryContactId, setPrimaryContactId] = useState(
    deal.primaryContactId ? String(deal.primaryContactId) : '',
  );
  const [amount, setAmount] = useState(String(deal.amount));
  const [stage, setStage] = useState<DealStage>(deal.stage);
  const [probability, setProbability] = useState(deal.probability);
  const [expectedCloseDate, setExpectedCloseDate] = useState(deal.expectedCloseDate);
  const [dealType, setDealType] = useState<DealType>(deal.dealType);
  const [source, setSource] = useState<DealSource>(deal.source);
  const [nextStep, setNextStep] = useState(deal.nextStep ?? '');
  const [notes, setNotes] = useState(deal.notes ?? '');

  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [activities, setActivities] = useState<DealActivityRecord[]>([]);
  const [loadingActivities, setLoadingActivities] = useState(true);
  const [activityType, setActivityType] = useState<ActivityType>('Note');
  const [activitySummary, setActivitySummary] = useState('');
  const [postingActivity, setPostingActivity] = useState(false);

  useEffect(() => {
    setTitle(deal.title);
    setCompanyId(deal.companyId);
    setPrimaryContactId(deal.primaryContactId ? String(deal.primaryContactId) : '');
    setAmount(String(deal.amount));
    setStage(deal.stage);
    setProbability(deal.probability);
    setExpectedCloseDate(deal.expectedCloseDate);
    setDealType(deal.dealType);
    setSource(deal.source);
    setNextStep(deal.nextStep ?? '');
    setNotes(deal.notes ?? '');
    setConfirmDelete(false);
    setError(null);
  }, [deal]);

  useEffect(() => {
    let active = true;
    setLoadingActivities(true);
    authFetch(`/api/deals/${deal.id}/activities`)
      .then(async (res) => {
        if (!res.ok) throw new Error('Could not load activity log.');
        const data = (await res.json()) as { activities: DealActivityRecord[] };
        if (active) setActivities(data.activities);
      })
      .catch(() => {
        if (active) setActivities([]);
      })
      .finally(() => {
        if (active) setLoadingActivities(false);
      });
    return () => {
      active = false;
    };
  }, [deal.id, deal.updatedAt]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const companyContacts = contacts.filter((c) => c.companyId === companyId);
  const numericAmount = Number(amount);
  const previewWeighted =
    stage === 'Closed Won'
      ? Number.isFinite(numericAmount)
        ? numericAmount
        : 0
      : stage === 'Closed Lost'
        ? 0
        : Number.isFinite(numericAmount)
          ? Math.round((numericAmount * probability) / 100)
          : 0;

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!title.trim()) {
      setError('Deal title is required.');
      return;
    }
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      setError('Amount must be greater than zero.');
      return;
    }
    setSaving(true);
    try {
      await onUpdate(deal.id, {
        title: title.trim(),
        companyId,
        primaryContactId: primaryContactId ? Number(primaryContactId) : null,
        amount: numericAmount,
        stage,
        probability,
        expectedCloseDate,
        dealType,
        source,
        nextStep: nextStep.trim() || null,
        notes: notes.trim() || null,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save deal.');
    } finally {
      setSaving(false);
    }
  };

  const handleLogActivity = async (e: FormEvent) => {
    e.preventDefault();
    if (!activitySummary.trim()) return;
    setPostingActivity(true);
    try {
      const res = await authFetch(`/api/deals/${deal.id}/activities`, {
        method: 'POST',
        body: JSON.stringify({
          activityType,
          summary: activitySummary.trim(),
        }),
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(body.error ?? 'Failed to add activity.');
      }
      const data = (await res.json()) as { activities: DealActivityRecord[] };
      setActivities(data.activities);
      setActivitySummary('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to log activity.');
    } finally {
      setPostingActivity(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true">
      <div className="fixed inset-0 bg-slate-950/35" onClick={onClose} aria-hidden="true" />
      <div className="relative z-10 w-full max-w-xl bg-white h-full border-l border-slate-200 flex flex-col">
        <header className="px-6 py-4 border-b border-slate-200 flex items-start justify-between gap-4 shrink-0">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-xs text-slate-500">
              <button
                type="button"
                onClick={() => onOpenCompanyById(deal.companyId)}
                className="hover:text-blue-700 hover:underline cursor-pointer truncate"
              >
                {deal.companyName}
              </button>
              <span aria-hidden="true">·</span>
              <span className={`font-medium ${getStageTextClass(deal.stage)}`}>{deal.stage}</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">{deal.quarter}</span>
            </div>
            <h2 className="mt-1 font-display text-lg font-semibold text-slate-900 truncate">
              {deal.title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close deal details"
            className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-md cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </header>

        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-8">
          {/* Weighted metric strip */}
          <div className="grid grid-cols-3 border border-slate-200 rounded-lg divide-x divide-slate-200 bg-slate-50/50">
            <div className="px-4 py-3">
              <p className="text-[11px] font-medium text-slate-500">Amount</p>
              <p className="mt-0.5 font-mono text-sm font-semibold tabular-nums text-slate-900">
                {formatCurrency(Number.isFinite(numericAmount) ? numericAmount : 0)}
              </p>
            </div>
            <div className="px-4 py-3">
              <p className="text-[11px] font-medium text-slate-500">Weighted</p>
              <p className="mt-0.5 font-mono text-sm font-semibold tabular-nums text-blue-700">
                {formatCurrency(previewWeighted)}
              </p>
            </div>
            <div className="px-4 py-3">
              <p className="text-[11px] font-medium text-slate-500">Probability</p>
              <p className="mt-0.5 font-mono text-sm font-semibold tabular-nums text-slate-900">
                {probability}%
              </p>
            </div>
          </div>

          <form onSubmit={handleSave} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">Deal title</label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 bg-white text-slate-900 focus:border-blue-600 focus:outline-none"
                required
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">Company</label>
                <select
                  value={companyId}
                  onChange={(e) => {
                    setCompanyId(Number(e.target.value));
                    setPrimaryContactId('');
                  }}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 bg-white text-slate-900 focus:border-blue-600 focus:outline-none"
                >
                  {companies.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Primary contact
                </label>
                <select
                  value={primaryContactId}
                  onChange={(e) => setPrimaryContactId(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 bg-white text-slate-900 focus:border-blue-600 focus:outline-none"
                >
                  <option value="">Unassigned</option>
                  {companyContacts.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.firstName} {c.lastName}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Amount (USD)
                </label>
                <input
                  type="number"
                  min="1"
                  step="1"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums rounded-lg border border-slate-300 bg-white text-slate-900 focus:border-blue-600 focus:outline-none"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Expected close date
                </label>
                <input
                  type="date"
                  value={expectedCloseDate}
                  onChange={(e) => setExpectedCloseDate(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums rounded-lg border border-slate-300 bg-white text-slate-900 focus:border-blue-600 focus:outline-none"
                  required
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">Stage</label>
                <select
                  value={stage}
                  onChange={(e) => {
                    const next = e.target.value as DealStage;
                    setStage(next);
                    setProbability(DEAL_STAGE_DEFAULT_PROBABILITY[next]);
                  }}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 bg-white text-slate-900 focus:border-blue-600 focus:outline-none"
                >
                  {DEAL_STAGES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Probability (%)
                </label>
                <input
                  type="number"
                  min="0"
                  max="100"
                  value={probability}
                  onChange={(e) =>
                    setProbability(Math.max(0, Math.min(100, Number(e.target.value))))
                  }
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums rounded-lg border border-slate-300 bg-white text-slate-900 focus:border-blue-600 focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">Deal type</label>
                <select
                  value={dealType}
                  onChange={(e) => setDealType(e.target.value as DealType)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 bg-white text-slate-900 focus:border-blue-600 focus:outline-none"
                >
                  {DEAL_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">Source</label>
                <select
                  value={source}
                  onChange={(e) => setSource(e.target.value as DealSource)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 bg-white text-slate-900 focus:border-blue-600 focus:outline-none"
                >
                  {DEAL_SOURCES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">Next step</label>
              <input
                type="text"
                value={nextStep}
                onChange={(e) => setNextStep(e.target.value)}
                placeholder="Confirm legal sign-off timeline"
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 bg-white text-slate-900 focus:border-blue-600 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">Notes</label>
              <textarea
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                rows={3}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 bg-white text-slate-900 focus:border-blue-600 focus:outline-none resize-none"
              />
            </div>

            {error && (
              <p role="alert" className="text-sm text-rose-700">
                {error}
              </p>
            )}

            <div className="flex items-center justify-between pt-2">
              {confirmDelete ? (
                <div className="flex items-center gap-3 text-xs">
                  <button
                    type="button"
                    onClick={async () => {
                      await onDelete(deal.id);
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
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-rose-700 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Delete deal</span>
                </button>
              )}

              <button
                type="submit"
                disabled={saving}
                className="px-4 py-2 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 disabled:bg-blue-400 rounded-lg cursor-pointer"
              >
                {saving ? 'Saving…' : 'Save changes'}
              </button>
            </div>
          </form>

          {/* Activity timeline */}
          <section className="pt-6 border-t border-slate-200 space-y-4">
            <h3 className="font-display text-sm font-semibold text-slate-900">Activity Log</h3>
            <form onSubmit={handleLogActivity} className="space-y-2.5">
              <div className="flex items-center gap-2">
                <select
                  aria-label="Activity type"
                  value={activityType}
                  onChange={(e) => setActivityType(e.target.value as ActivityType)}
                  className="px-2.5 py-1.5 text-xs font-medium rounded-lg border border-slate-300 bg-white text-slate-700 focus:border-blue-600 focus:outline-none"
                >
                  {ACTIVITY_TYPES.filter((t) => t !== 'Stage Change').map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
                <span className="text-xs text-slate-400">Record a call, email, meeting, or note</span>
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={activitySummary}
                  onChange={(e) => setActivitySummary(e.target.value)}
                  placeholder="Summary of interaction or update…"
                  className="flex-1 px-3 py-2 text-sm rounded-lg border border-slate-300 bg-white text-slate-900 focus:border-blue-600 focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={postingActivity || !activitySummary.trim()}
                  className="px-3.5 py-2 text-xs font-semibold text-slate-900 bg-slate-100 hover:bg-slate-200 disabled:opacity-50 rounded-lg cursor-pointer whitespace-nowrap"
                >
                  {postingActivity ? 'Logging…' : 'Log'}
                </button>
              </div>
            </form>

            {loadingActivities ? (
              <div className="space-y-3 py-2">
                <div className="h-4 bg-slate-100 rounded w-3/4" />
                <div className="h-4 bg-slate-100 rounded w-1/2" />
              </div>
            ) : activities.length === 0 ? (
              <p className="text-xs text-slate-500 py-2">No activities logged yet.</p>
            ) : (
              <ol className="divide-y divide-slate-100">
                {activities.map((item) => (
                  <li key={item.id} className="py-3">
                    <div className="flex items-center gap-2 text-xs text-slate-500">
                      <span className="font-medium text-slate-700">{item.activityType}</span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">{formatTimestamp(item.occurredAt)}</span>
                    </div>
                    <p className="mt-1 text-sm text-slate-800">{item.summary}</p>
                  </li>
                ))}
              </ol>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
