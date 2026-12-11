import React, {useState} from 'react';
import {Check, Plus, Trash2, UserPlus, Users, X} from 'lucide-react';
import {CurrencyCode, Friend, ReceiptItem} from '../types';
import {CURRENCIES, formatMoney} from '../utils/currency';

interface BillChecklistProps {
  merchantName: string;
  onMerchantNameChange: (name: string) => void;
  currency: CurrencyCode;
  friends: Friend[];
  onAddFriend: (name: string) => void;
  onRemoveFriend: (friendId: string) => void;
  items: ReceiptItem[];
  onUpdateItem: (itemId: string, patch: Partial<Pick<ReceiptItem, 'name' | 'price'>>) => void;
  onToggleAssign: (itemId: string, friendId: string) => void;
  onAddItem: () => void;
  onDeleteItem: (itemId: string) => void;
  onSplitAllEvenly: () => void;
  taxAmount: number;
  tipAmount: number;
  onTaxChange: (amount: number) => void;
  onTipChange: (amount: number) => void;
  itemsSubtotal: number;
}

const FRIEND_BADGE_STYLES = [
  {
    active:
      'border-emerald-700 bg-emerald-700 text-white dark:border-emerald-500 dark:bg-emerald-600 dark:text-slate-950',
    dot: 'bg-emerald-600 dark:bg-emerald-400',
  },
  {
    active:
      'border-sky-700 bg-sky-700 text-white dark:border-sky-500 dark:bg-sky-500 dark:text-slate-950',
    dot: 'bg-sky-600 dark:bg-sky-400',
  },
  {
    active:
      'border-amber-700 bg-amber-700 text-white dark:border-amber-500 dark:bg-amber-500 dark:text-slate-950',
    dot: 'bg-amber-600 dark:bg-amber-400',
  },
  {
    active:
      'border-violet-700 bg-violet-700 text-white dark:border-violet-500 dark:bg-violet-500 dark:text-slate-950',
    dot: 'bg-violet-600 dark:bg-violet-400',
  },
  {
    active:
      'border-rose-700 bg-rose-700 text-white dark:border-rose-500 dark:bg-rose-500 dark:text-slate-950',
    dot: 'bg-rose-600 dark:bg-rose-400',
  },
  {
    active:
      'border-teal-700 bg-teal-700 text-white dark:border-teal-500 dark:bg-teal-500 dark:text-slate-950',
    dot: 'bg-teal-600 dark:bg-teal-400',
  },
];

export const BillChecklist: React.FC<BillChecklistProps> = ({
  merchantName,
  onMerchantNameChange,
  currency,
  friends,
  onAddFriend,
  onRemoveFriend,
  items,
  onUpdateItem,
  onToggleAssign,
  onAddItem,
  onDeleteItem,
  onSplitAllEvenly,
  taxAmount,
  tipAmount,
  onTaxChange,
  onTipChange,
  itemsSubtotal,
}) => {
  const [newFriendName, setNewFriendName] = useState('');
  const symbol = CURRENCIES[currency].symbol;

  const handleAddFriendSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newFriendName.trim();
    if (!trimmed) return;
    onAddFriend(trimmed);
    setNewFriendName('');
  };

  const applyTipPercentage = (pct: number) => {
    const calculated = Math.round(itemsSubtotal * (pct / 100) * 100) / 100;
    onTipChange(calculated);
  };

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900 sm:p-6">
      {/* Merchant & Quick Actions */}
      <div className="flex flex-col gap-3 border-b border-slate-200 pb-5 sm:flex-row sm:items-end sm:justify-between dark:border-slate-800">
        <div className="flex-1">
          <label
            htmlFor="merchant-name-input"
            className="block text-xs font-semibold text-slate-500 dark:text-slate-400"
          >
            Place / Receipt Title
          </label>
          <input
            id="merchant-name-input"
            type="text"
            value={merchantName}
            onChange={(e) => onMerchantNameChange(e.target.value)}
            placeholder="e.g., Dinner at Courtyard"
            className="mt-1.5 w-full min-h-[44px] rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-base font-bold text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white dark:focus:border-emerald-500"
          />
        </div>

        <button
          type="button"
          onClick={onSplitAllEvenly}
          className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-100 whitespace-nowrap shrink-0 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
        >
          <Users className="h-4 w-4 text-emerald-700 dark:text-emerald-400" />
          <span>Split All Evenly</span>
        </button>
      </div>

      {/* Friends Manager */}
      <div className="border-b border-slate-200 py-5 dark:border-slate-800">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
            People Splitting
          </h3>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            {friends.length} {friends.length === 1 ? 'person' : 'people'}
          </span>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-2">
          {friends.map((friend) => {
            const palette = FRIEND_BADGE_STYLES[friend.colorIndex % FRIEND_BADGE_STYLES.length];
            return (
              <div
                key={friend.id}
                className="inline-flex min-h-[40px] items-center gap-2 rounded-full border border-slate-200 bg-slate-50 pl-3 pr-1.5 text-sm font-medium text-slate-800 dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-100"
              >
                <span className={`h-2 w-2 rounded-full ${palette.dot}`} aria-hidden="true" />
                <span>{friend.name}</span>
                {friends.length > 1 && (
                  <button
                    type="button"
                    onClick={() => onRemoveFriend(friend.id)}
                    aria-label={`Remove ${friend.name}`}
                    className="flex h-7 w-7 items-center justify-center rounded-full text-slate-400 transition-colors hover:bg-slate-200 hover:text-slate-800 dark:hover:bg-slate-700 dark:hover:text-white"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            );
          })}
        </div>

        <form onSubmit={handleAddFriendSubmit} className="mt-3 flex gap-2">
          <input
            type="text"
            value={newFriendName}
            onChange={(e) => setNewFriendName(e.target.value)}
            placeholder="Add friend name (e.g., Priya)"
            maxLength={24}
            className="min-h-[44px] flex-1 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white dark:focus:border-emerald-500"
          />
          <button
            type="submit"
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-slate-800 whitespace-nowrap shrink-0 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-white"
          >
            <UserPlus className="h-4 w-4" />
            <span>Add</span>
          </button>
        </form>
      </div>

      {/* Itemized Receipt Checklist */}
      <div className="py-5">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
            Receipt Items Checklist
          </h3>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            Tap any name or price to edit
          </span>
        </div>

        {items.length === 0 ? (
          <div className="mt-4 rounded-xl border border-dashed border-slate-200 py-8 text-center dark:border-slate-800">
            <p className="text-sm font-medium text-slate-600 dark:text-slate-400">
              No items yet. Scan a receipt above or add items manually.
            </p>
            <button
              type="button"
              onClick={onAddItem}
              className="mt-3 inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-emerald-700 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-800 dark:bg-emerald-600 dark:text-slate-950"
            >
              <Plus className="h-4 w-4" />
              <span>Add First Item</span>
            </button>
          </div>
        ) : (
          <ul className="mt-4 divide-y divide-slate-200 dark:divide-slate-800">
            {items.map((item) => {
              const splitCount = item.assignedTo.filter((fid) =>
                friends.some((f) => f.id === fid)
              ).length;
              const perPerson = splitCount > 0 ? item.price / splitCount : 0;

              return (
                <li key={item.id} className="py-4 first:pt-1 last:pb-1">
                  <div className="flex items-center gap-2.5">
                    <input
                      type="text"
                      value={item.name}
                      onChange={(e) => onUpdateItem(item.id, {name: e.target.value})}
                      aria-label="Item name"
                      placeholder="Item name"
                      className="min-h-[44px] flex-1 rounded-lg border border-transparent bg-slate-50 px-3 py-2 text-sm font-medium text-slate-900 transition-colors hover:border-slate-200 focus:border-emerald-600 focus:bg-white focus:outline-none dark:bg-slate-950/60 dark:text-slate-100 dark:hover:border-slate-700 dark:focus:border-emerald-500 dark:focus:bg-slate-950"
                    />

                    <div className="relative w-28 shrink-0 sm:w-32">
                      <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 font-mono text-sm text-slate-500 dark:text-slate-400">
                        {symbol}
                      </span>
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        value={item.price === 0 ? '' : item.price}
                        onChange={(e) => {
                          const val = Number.parseFloat(e.target.value);
                          onUpdateItem(item.id, {price: Number.isFinite(val) ? Math.max(0, val) : 0});
                        }}
                        aria-label={`Price for ${item.name}`}
                        placeholder="0.00"
                        className="min-h-[44px] w-full rounded-lg border border-transparent bg-slate-50 py-2 pr-3 pl-7 text-right font-mono text-sm font-semibold tabular-nums text-slate-900 transition-colors hover:border-slate-200 focus:border-emerald-600 focus:bg-white focus:outline-none dark:bg-slate-950/60 dark:text-slate-100 dark:hover:border-slate-700 dark:focus:border-emerald-500 dark:focus:bg-slate-950"
                      />
                    </div>

                    <button
                      type="button"
                      onClick={() => onDeleteItem(item.id)}
                      aria-label={`Delete ${item.name}`}
                      className="flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-rose-50 hover:text-rose-700 dark:hover:bg-rose-950/50 dark:hover:text-rose-400"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>

                  {/* Friend Assignment Pills */}
                  <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      {friends.map((friend) => {
                        const isSelected = item.assignedTo.includes(friend.id);
                        const palette =
                          FRIEND_BADGE_STYLES[friend.colorIndex % FRIEND_BADGE_STYLES.length];
                        return (
                          <button
                            key={friend.id}
                            type="button"
                            aria-pressed={isSelected}
                            onClick={() => onToggleAssign(item.id, friend.id)}
                            className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                              isSelected
                                ? palette.active
                                : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:border-slate-600 dark:hover:text-white'
                            }`}
                          >
                            {isSelected && <Check className="h-3.5 w-3.5" />}
                            <span>{friend.name}</span>
                          </button>
                        );
                      })}
                    </div>

                    <span className="font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400">
                      {splitCount === 0
                        ? 'Unassigned'
                        : splitCount === 1
                          ? 'Full item'
                          : `Split ${splitCount} ways · ${formatMoney(perPerson, currency)} ea`}
                    </span>
                  </div>
                </li>
              );
            })}
          </ul>
        )}

        <button
          type="button"
          onClick={onAddItem}
          className="mt-4 inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-dashed border-slate-300 py-2.5 text-sm font-semibold text-slate-700 transition-colors hover:border-emerald-600 hover:bg-emerald-50/40 hover:text-emerald-800 dark:border-slate-700 dark:text-slate-300 dark:hover:border-emerald-500 dark:hover:bg-emerald-950/20 dark:hover:text-emerald-300"
        >
          <Plus className="h-4 w-4" />
          <span>Add Item</span>
        </button>
      </div>

      {/* Tax & Tip Proportional Controls */}
      <div className="border-t border-slate-200 pt-5 dark:border-slate-800">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="tax-amount-input"
              className="block text-xs font-semibold text-slate-600 dark:text-slate-400"
            >
              Tax (GST / VAT / Sales Tax)
            </label>
            <div className="relative mt-1.5">
              <span className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 font-mono text-sm text-slate-500 dark:text-slate-400">
                {symbol}
              </span>
              <input
                id="tax-amount-input"
                type="number"
                step="0.01"
                min="0"
                value={taxAmount === 0 ? '' : taxAmount}
                onChange={(e) => {
                  const val = Number.parseFloat(e.target.value);
                  onTaxChange(Number.isFinite(val) ? Math.max(0, val) : 0);
                }}
                placeholder="0.00"
                className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pr-3.5 pl-8 text-right font-mono text-sm font-semibold tabular-nums text-slate-900 focus:border-emerald-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white dark:focus:border-emerald-500"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="tip-amount-input"
              className="block text-xs font-semibold text-slate-600 dark:text-slate-400"
            >
              Tip / Service Charge
            </label>
            <div className="relative mt-1.5">
              <span className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 font-mono text-sm text-slate-500 dark:text-slate-400">
                {symbol}
              </span>
              <input
                id="tip-amount-input"
                type="number"
                step="0.01"
                min="0"
                value={tipAmount === 0 ? '' : tipAmount}
                onChange={(e) => {
                  const val = Number.parseFloat(e.target.value);
                  onTipChange(Number.isFinite(val) ? Math.max(0, val) : 0);
                }}
                placeholder="0.00"
                className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pr-3.5 pl-8 text-right font-mono text-sm font-semibold tabular-nums text-slate-900 focus:border-emerald-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white dark:focus:border-emerald-500"
              />
            </div>
          </div>
        </div>

        {/* Quick Tip Percentage Buttons */}
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <span className="text-xs text-slate-500 dark:text-slate-400">Quick tip:</span>
          {[0, 5, 10, 15, 18, 20].map((pct) => (
            <button
              key={pct}
              type="button"
              onClick={() => applyTipPercentage(pct)}
              className="min-h-[36px] rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 font-mono text-xs font-medium text-slate-700 transition-colors hover:border-emerald-600 hover:text-emerald-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:border-emerald-500 dark:hover:text-emerald-300"
            >
              {pct}%
            </button>
          ))}
        </div>
      </div>
    </section>
  );
};
