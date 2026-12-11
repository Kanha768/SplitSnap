import React, {useEffect, useMemo, useRef, useState} from 'react';
import {FolderOpen, Search, Trash2, X} from 'lucide-react';
import {CurrencyCode, SavedSplitBill} from '../types';
import {formatMoney} from '../utils/currency';

interface ExpenseDashboardProps {
  history: SavedSplitBill[];
  preferredCurrency: CurrencyCode;
  onOpenBill: (bill: SavedSplitBill) => void;
  onDeleteBill: (billId: string) => void;
  onClearHistory: () => void;
  onGoToScanner: () => void;
}

export const ExpenseDashboard: React.FC<ExpenseDashboardProps> = ({
  history,
  preferredCurrency,
  onOpenBill,
  onDeleteBill,
  onClearHistory,
  onGoToScanner,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);
  const donutCanvasRef = useRef<HTMLCanvasElement>(null);

  const now = new Date();
  const currentMonth = now.getMonth();
  const currentYear = now.getFullYear();

  const stats = useMemo(() => {
    let monthPersonalTotal = 0;
    let monthGroupTotal = 0;
    let allPersonalTotal = 0;
    let allGroupTotal = 0;

    for (const bill of history) {
      const d = new Date(bill.dateISO);
      const isThisMonth =
        d.getMonth() === currentMonth && d.getFullYear() === currentYear;

      const othersShare = Math.max(0, bill.grandTotal - bill.yourShare);
      if (isThisMonth) {
        monthPersonalTotal += bill.yourShare;
        monthGroupTotal += othersShare;
      }
      allPersonalTotal += bill.yourShare;
      allGroupTotal += othersShare;
    }

    const monthTotal = monthPersonalTotal + monthGroupTotal;
    return {
      monthPersonalTotal,
      monthGroupTotal,
      monthTotal,
      allPersonalTotal,
      allGroupTotal,
      totalBills: history.length,
    };
  }, [history, currentMonth, currentYear]);

  const filteredHistory = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return history;
    return history.filter((bill) => {
      if (bill.merchantName.toLowerCase().includes(q)) return true;
      if (bill.friends.some((f) => f.name.toLowerCase().includes(q))) return true;
      if (bill.items.some((it) => it.name.toLowerCase().includes(q))) return true;
      return false;
    });
  }, [history, searchQuery]);

  // Draw lightweight Canvas Donut Chart for Personal vs Group spending
  useEffect(() => {
    const canvas = donutCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    const size = 160;
    canvas.width = size * dpr;
    canvas.height = size * dpr;
    canvas.style.width = `${size}px`;
    canvas.style.height = `${size}px`;
    ctx.scale(dpr, dpr);

    ctx.clearRect(0, 0, size, size);

    const cx = size / 2;
    const cy = size / 2;
    const radius = 58;
    const lineWidth = 22;

    const personal = stats.allPersonalTotal;
    const group = stats.allGroupTotal;
    const total = personal + group;

    ctx.lineCap = 'butt';
    ctx.lineWidth = lineWidth;

    if (total <= 0) {
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.strokeStyle = '#E2E8F0';
      ctx.stroke();
      return;
    }

    const personalAngle = (personal / total) * Math.PI * 2;
    const startAngle = -Math.PI / 2;

    // Personal slice (Emerald)
    if (personal > 0) {
      ctx.beginPath();
      ctx.arc(cx, cy, radius, startAngle, startAngle + personalAngle);
      ctx.strokeStyle = '#059669';
      ctx.stroke();
    }

    // Group others slice (Slate/Sky)
    if (group > 0) {
      ctx.beginPath();
      ctx.arc(cx, cy, radius, startAngle + personalAngle, startAngle + Math.PI * 2);
      ctx.strokeStyle = '#0284C7';
      ctx.stroke();
    }
  }, [stats.allPersonalTotal, stats.allGroupTotal]);

  const personalPct =
    stats.allPersonalTotal + stats.allGroupTotal > 0
      ? Math.round(
          (stats.allPersonalTotal / (stats.allPersonalTotal + stats.allGroupTotal)) * 100
        )
      : 0;
  const groupPct =
    stats.allPersonalTotal + stats.allGroupTotal > 0 ? 100 - personalPct : 0;

  return (
    <div className="space-y-6">
      {/* Top 3 Metric Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Your Spend This Month
          </p>
          <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
            {formatMoney(stats.monthPersonalTotal, preferredCurrency)}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Personal share across monthly bills
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Total Volume This Month
          </p>
          <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
            {formatMoney(stats.monthTotal, preferredCurrency)}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Combined personal & group receipts
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Total Bills Split
          </p>
          <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
            {stats.totalBills}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Saved locally in browser storage
          </p>
        </div>
      </div>

      {/* Personal vs Group Breakdown Chart Card */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Personal vs. Group Spending
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              All-time proportion between your own share and friends&apos; shares
            </p>
          </div>
        </div>

        <div className="mt-5 flex flex-col items-center gap-6 sm:flex-row">
          <div className="relative flex shrink-0 items-center justify-center">
            <canvas
              ref={donutCanvasRef}
              aria-label="Personal vs Group spending donut chart"
            />
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
              <span className="font-mono text-lg font-bold tabular-nums text-slate-900 dark:text-white">
                {personalPct}%
              </span>
              <span className="text-[11px] text-slate-500 dark:text-slate-400">
                Your Share
              </span>
            </div>
          </div>

          <div className="w-full flex-1 space-y-4">
            {/* Pure CSS Horizontal Proportion Bar */}
            <div>
              <div className="flex h-3 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                <div
                  className="bg-emerald-600 transition-all duration-300"
                  style={{width: `${personalPct}%`}}
                />
                <div
                  className="bg-sky-600 transition-all duration-300"
                  style={{width: `${groupPct}%`}}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="flex items-center justify-between rounded-xl border border-slate-200 px-3.5 py-2.5 dark:border-slate-800">
                <div className="flex items-center gap-2">
                  <span className="h-3 w-3 rounded-sm bg-emerald-600" aria-hidden="true" />
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Your Personal Share ({personalPct}%)
                  </span>
                </div>
                <span className="font-mono text-xs font-bold tabular-nums text-slate-900 dark:text-white">
                  {formatMoney(stats.allPersonalTotal, preferredCurrency)}
                </span>
              </div>

              <div className="flex items-center justify-between rounded-xl border border-slate-200 px-3.5 py-2.5 dark:border-slate-800">
                <div className="flex items-center gap-2">
                  <span className="h-3 w-3 rounded-sm bg-sky-600" aria-hidden="true" />
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Friends&apos; Group Share ({groupPct}%)
                  </span>
                </div>
                <span className="font-mono text-xs font-bold tabular-nums text-slate-900 dark:text-white">
                  {formatMoney(stats.allGroupTotal, preferredCurrency)}
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Searchable History List */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900 sm:p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <h2 className="text-base font-bold text-slate-900 dark:text-white">
            Saved Split History
          </h2>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 sm:w-64 sm:flex-initial">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search place, friend, or item..."
                className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pr-3 pl-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
            </div>

            {history.length > 0 && (
              <button
                type="button"
                onClick={() => setConfirmClearOpen(true)}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-800 transition-colors hover:bg-rose-100 whitespace-nowrap dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-200 dark:hover:bg-rose-900/50"
              >
                <Trash2 className="h-4 w-4" />
                <span>Clear History</span>
              </button>
            )}
          </div>
        </div>

        {filteredHistory.length === 0 ? (
          <div className="mt-6 rounded-xl border border-dashed border-slate-200 py-10 text-center dark:border-slate-800">
            <p className="text-sm font-medium text-slate-600 dark:text-slate-400">
              {history.length === 0
                ? 'No saved bills yet. Split a receipt and save or share it to track your expenses.'
                : 'No bills match your search query.'}
            </p>
            {history.length === 0 && (
              <button
                type="button"
                onClick={onGoToScanner}
                className="mt-4 inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-emerald-700 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-800 dark:bg-emerald-600 dark:text-slate-950"
              >
                <span>Scan Your First Receipt</span>
              </button>
            )}
          </div>
        ) : (
          <ul className="mt-4 divide-y divide-slate-200 dark:divide-slate-800">
            {filteredHistory.map((bill) => {
              const dateLabel = new Date(bill.dateISO).toLocaleDateString(undefined, {
                month: 'short',
                day: 'numeric',
                year: 'numeric',
              });
              const friendNames = bill.friends.map((f) => f.name).join(', ');

              return (
                <li
                  key={bill.id}
                  className="flex flex-col justify-between gap-3 py-4 sm:flex-row sm:items-center"
                >
                  <div className="min-w-0">
                    <h3 className="truncate text-sm font-bold text-slate-900 dark:text-white">
                      {bill.merchantName}
                    </h3>
                    <p className="mt-0.5 truncate text-xs text-slate-500 dark:text-slate-400">
                      {dateLabel} · {bill.items.length} items · {friendNames}
                    </p>
                  </div>

                  <div className="flex items-center justify-between gap-3 sm:justify-end">
                    <div className="text-left sm:text-right">
                      <span className="block font-mono text-sm font-bold tabular-nums text-slate-900 dark:text-white">
                        {formatMoney(bill.grandTotal, bill.currency)}
                      </span>
                      <span className="block font-mono text-xs tabular-nums text-emerald-700 dark:text-emerald-400">
                        You: {formatMoney(bill.yourShare, bill.currency)}
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => onOpenBill(bill)}
                        aria-label={`Load ${bill.merchantName}`}
                        className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                      >
                        <FolderOpen className="h-3.5 w-3.5" />
                        <span>Open</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => onDeleteBill(bill.id)}
                        aria-label={`Delete ${bill.merchantName}`}
                        className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-rose-50 hover:text-rose-700 dark:hover:bg-rose-950/50 dark:hover:text-rose-400"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* Clear History Confirmation Modal */}
      {confirmClearOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="clear-history-title"
        >
          <div className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-start justify-between gap-4">
              <h3
                id="clear-history-title"
                className="text-lg font-bold text-slate-900 dark:text-white"
              >
                Clear All Expense History?
              </h3>
              <button
                type="button"
                onClick={() => setConfirmClearOpen(false)}
                aria-label="Cancel"
                className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
              This removes all {history.length} saved split bills from this browser&apos;s
              LocalStorage. This action cannot be undone.
            </p>
            <div className="mt-5 flex gap-3">
              <button
                type="button"
                onClick={() => setConfirmClearOpen(false)}
                className="min-h-[44px] flex-1 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  onClearHistory();
                  setConfirmClearOpen(false);
                }}
                className="min-h-[44px] flex-1 rounded-xl bg-rose-600 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-700"
              >
                Clear All
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
