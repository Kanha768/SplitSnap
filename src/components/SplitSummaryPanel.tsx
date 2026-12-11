import React, {useState} from 'react';
import {
  AlertTriangle,
  BookmarkCheck,
  Check,
  Copy,
  Link2,
  MessageCircle,
} from 'lucide-react';
import {CurrencyCode, Friend, ReceiptItem, SplitSummary} from '../types';
import {formatMoney} from '../utils/currency';
import {
  buildFormattedSummaryText,
  buildWhatsAppUrl,
  encodeShareLink,
} from '../utils/shareCodec';

interface SplitSummaryPanelProps {
  merchantName: string;
  currency: CurrencyCode;
  items: ReceiptItem[];
  friends: Friend[];
  taxAmount: number;
  tipAmount: number;
  summary: SplitSummary;
  onSaveBill: () => void;
}

export const SplitSummaryPanel: React.FC<SplitSummaryPanelProps> = ({
  merchantName,
  currency,
  items,
  friends,
  taxAmount,
  tipAmount,
  summary,
  onSaveBill,
}) => {
  const [copiedSummary, setCopiedSummary] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);

  const shareUrl = encodeShareLink({
    merchantName,
    currency,
    items,
    friends,
    taxAmount,
    tipAmount,
  });

  const summaryText = buildFormattedSummaryText({
    merchantName,
    currency,
    summary,
    shareUrl,
  });

  const whatsAppHref = buildWhatsAppUrl(summaryText);

  const copyToClipboard = async (text: string): Promise<boolean> => {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
        return true;
      }
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
      return true;
    } catch {
      return false;
    }
  };

  const handleCopySummary = async () => {
    onSaveBill();
    const ok = await copyToClipboard(summaryText);
    if (ok) {
      setCopiedSummary(true);
      setTimeout(() => setCopiedSummary(false), 2200);
    }
  };

  const handleCopyShareLink = async () => {
    onSaveBill();
    const ok = await copyToClipboard(shareUrl);
    if (ok) {
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2200);
    }
  };

  const handleManualSave = () => {
    onSaveBill();
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2200);
  };

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900 sm:p-6">
      <div className="flex items-baseline justify-between gap-4 border-b border-slate-200 pb-4 dark:border-slate-800">
        <div>
          <h2 className="text-lg font-bold tracking-tight text-slate-900 dark:text-white">
            Split Breakdown
          </h2>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Proportional tax & tip included
          </p>
        </div>

        <div className="text-right">
          <span className="block text-xs font-medium text-slate-500 dark:text-slate-400">
            Grand Total
          </span>
          <span className="font-mono text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
            {formatMoney(summary.grandTotal, currency)}
          </span>
        </div>
      </div>

      {/* Subtotal / Tax / Tip Line */}
      <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600 dark:text-slate-400">
        <span className="font-mono tabular-nums">
          Items {formatMoney(summary.itemsTotal, currency)}
        </span>
        <span aria-hidden="true">·</span>
        <span className="font-mono tabular-nums">
          Tax {formatMoney(summary.taxAmount, currency)}
        </span>
        <span aria-hidden="true">·</span>
        <span className="font-mono tabular-nums">
          Tip {formatMoney(summary.tipAmount, currency)}
        </span>
      </div>

      {/* Unassigned Warning */}
      {summary.unassignedCount > 0 && (
        <div
          role="status"
          className="mt-4 flex items-center gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs font-medium text-amber-900 dark:border-amber-800/60 dark:bg-amber-950/40 dark:text-amber-200"
        >
          <AlertTriangle className="h-4 w-4 shrink-0 text-amber-700 dark:text-amber-400" />
          <span>
            {summary.unassignedCount} unassigned item
            {summary.unassignedCount === 1 ? '' : 's'} (
            <span className="font-mono tabular-nums">
              {formatMoney(summary.unassignedItemsTotal, currency)}
            </span>
            ) — tap people on those items above.
          </span>
        </div>
      )}

      {/* Per-Person Breakdown */}
      <div className="mt-5 divide-y divide-slate-200 dark:divide-slate-800">
        {summary.personBreakdowns.map((person) => (
          <div key={person.friend.id} className="py-3.5 first:pt-0 last:pb-0">
            <div className="flex items-center justify-between gap-2">
              <div>
                <span className="text-sm font-bold text-slate-900 dark:text-white">
                  {person.friend.name}
                </span>
                <span className="ml-2 text-xs text-slate-500 dark:text-slate-400">
                  {person.items.length} {person.items.length === 1 ? 'item' : 'items'}
                </span>
              </div>
              <span className="font-mono text-base font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
                {formatMoney(person.totalOwed, currency)}
              </span>
            </div>

            {person.items.length > 0 && (
              <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-slate-500 dark:text-slate-400">
                <span className="font-mono tabular-nums">
                  Items {formatMoney(person.itemsSubtotal, currency)}
                </span>
                {person.taxShare > 0 && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">
                      Tax {formatMoney(person.taxShare, currency)}
                    </span>
                  </>
                )}
                {person.tipShare > 0 && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">
                      Tip {formatMoney(person.tipShare, currency)}
                    </span>
                  </>
                )}
              </div>
            )}
          </div>
        ))}
      </div>

      {/* Share & Save Actions */}
      <div className="mt-6 space-y-2.5 border-t border-slate-200 pt-5 dark:border-slate-800">
        <a
          href={whatsAppHref}
          target="_blank"
          rel="noopener noreferrer"
          onClick={onSaveBill}
          className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-emerald-700 px-4 py-3 text-sm font-semibold text-white transition-colors hover:bg-emerald-800 dark:bg-emerald-600 dark:text-slate-950 dark:hover:bg-emerald-500"
        >
          <MessageCircle className="h-4 w-4 shrink-0" />
          <span>Share on WhatsApp</span>
        </a>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          <button
            type="button"
            onClick={handleCopySummary}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
          >
            {copiedSummary ? (
              <>
                <Check className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                <span>Summary Copied</span>
              </>
            ) : (
              <>
                <Copy className="h-4 w-4" />
                <span>Copy Summary</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handleCopyShareLink}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
          >
            {copiedLink ? (
              <>
                <Check className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                <span>Split Link Copied</span>
              </>
            ) : (
              <>
                <Link2 className="h-4 w-4" />
                <span>Share Split Link</span>
              </>
            )}
          </button>
        </div>

        <button
          type="button"
          onClick={handleManualSave}
          disabled={items.length === 0}
          className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300 dark:hover:bg-slate-800"
        >
          {savedNotice ? (
            <>
              <Check className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
              <span>Saved to Expense Dashboard</span>
            </>
          ) : (
            <>
              <BookmarkCheck className="h-4 w-4" />
              <span>Save Split to History</span>
            </>
          )}
        </button>
      </div>
    </section>
  );
};
