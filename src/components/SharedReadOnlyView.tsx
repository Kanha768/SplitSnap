import React, {useState} from 'react';
import {ArrowRight, Check, Copy, MessageCircle, Receipt} from 'lucide-react';
import {CurrencyCode, Friend, ReceiptItem, SplitSummary} from '../types';
import {formatMoney} from '../utils/currency';
import {buildFormattedSummaryText, buildWhatsAppUrl} from '../utils/shareCodec';

interface SharedReadOnlyViewProps {
  sharedBill: {
    merchantName: string;
    dateISO: string;
    currency: CurrencyCode;
    friends: Friend[];
    items: ReceiptItem[];
    taxAmount: number;
    tipAmount: number;
    summary: SplitSummary;
  };
  onCloneToEditor: () => void;
  onExitSharedView: () => void;
}

export const SharedReadOnlyView: React.FC<SharedReadOnlyViewProps> = ({
  sharedBill,
  onCloneToEditor,
  onExitSharedView,
}) => {
  const [copied, setCopied] = useState(false);

  const summaryText = buildFormattedSummaryText({
    merchantName: sharedBill.merchantName,
    currency: sharedBill.currency,
    summary: sharedBill.summary,
    shareUrl: window.location.href,
  });

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(summaryText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Ignore
    }
  };

  const formattedDate = new Date(sharedBill.dateISO).toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900 sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-5 dark:border-slate-800">
          <div>
            <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
              Shared Read-Only Split · {formattedDate}
            </p>
            <h1 className="mt-1 flex items-center gap-2.5 text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
              <Receipt className="h-6 w-6 text-emerald-700 dark:text-emerald-400" />
              <span>{sharedBill.merchantName}</span>
            </h1>
          </div>

          <div className="text-right">
            <span className="block text-xs font-medium text-slate-500 dark:text-slate-400">
              Grand Total
            </span>
            <span className="font-mono text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
              {formatMoney(sharedBill.summary.grandTotal, sharedBill.currency)}
            </span>
          </div>
        </div>

        <div className="mt-6 space-y-5">
          {sharedBill.summary.personBreakdowns.map((person) => (
            <div
              key={person.friend.id}
              className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-950/60"
            >
              <div className="flex items-center justify-between gap-3">
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  {person.friend.name}
                </h2>
                <span className="font-mono text-lg font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
                  {formatMoney(person.totalOwed, sharedBill.currency)}
                </span>
              </div>

              {person.items.length > 0 ? (
                <ul className="mt-3 space-y-1.5 text-sm text-slate-600 dark:text-slate-300">
                  {person.items.map((item) => (
                    <li key={item.itemId} className="flex items-center justify-between gap-3">
                      <span>
                        {item.name}
                        {item.splitCount > 1 && (
                          <span className="ml-1.5 text-xs text-slate-400">
                            (1/{item.splitCount} split)
                          </span>
                        )}
                      </span>
                      <span className="font-mono text-xs font-semibold tabular-nums">
                        {formatMoney(item.shareAmount, sharedBill.currency)}
                      </span>
                    </li>
                  ))}
                  {person.taxShare > 0 && (
                    <li className="flex items-center justify-between gap-3 text-xs text-slate-500 dark:text-slate-400">
                      <span>Proportional Tax</span>
                      <span className="font-mono tabular-nums">
                        {formatMoney(person.taxShare, sharedBill.currency)}
                      </span>
                    </li>
                  )}
                  {person.tipShare > 0 && (
                    <li className="flex items-center justify-between gap-3 text-xs text-slate-500 dark:text-slate-400">
                      <span>Proportional Tip</span>
                      <span className="font-mono tabular-nums">
                        {formatMoney(person.tipShare, sharedBill.currency)}
                      </span>
                    </li>
                  )}
                </ul>
              ) : (
                <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                  No items assigned
                </p>
              )}
            </div>
          ))}
        </div>

        <div className="mt-6 grid grid-cols-1 gap-3 border-t border-slate-200 pt-5 sm:grid-cols-2 dark:border-slate-800">
          <a
            href={buildWhatsAppUrl(summaryText)}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-emerald-800 dark:bg-emerald-600 dark:text-slate-950"
          >
            <MessageCircle className="h-4 w-4" />
            <span>Share on WhatsApp</span>
          </a>

          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
          >
            {copied ? <Check className="h-4 w-4 text-emerald-600" /> : <Copy className="h-4 w-4" />}
            <span>{copied ? 'Copied Summary' : 'Copy Summary'}</span>
          </button>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={onCloneToEditor}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900"
          >
            <span>Edit Copy in Scanner</span>
            <ArrowRight className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={onExitSharedView}
            className="min-h-[44px] px-3 text-sm font-medium text-slate-600 underline-offset-4 hover:text-slate-900 hover:underline dark:text-slate-400 dark:hover:text-white"
          >
            Start a Fresh Split
          </button>
        </div>
      </div>
    </div>
  );
};
