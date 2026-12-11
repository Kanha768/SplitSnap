import {
  CurrencyCode,
  CurrencyConfig,
  Friend,
  PersonBreakdown,
  ReceiptItem,
  SplitSummary,
} from '../types';

export const CURRENCIES: Record<CurrencyCode, CurrencyConfig> = {
  INR: {code: 'INR', symbol: '₹', label: 'INR (₹)', decimals: 2},
  USD: {code: 'USD', symbol: '$', label: 'USD ($)', decimals: 2},
  EUR: {code: 'EUR', symbol: '€', label: 'EUR (€)', decimals: 2},
  GBP: {code: 'GBP', symbol: '£', label: 'GBP (£)', decimals: 2},
};

export function roundMoney(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function formatMoney(amount: number, currency: CurrencyCode): string {
  const cfg = CURRENCIES[currency] || CURRENCIES.INR;
  const safe = roundMoney(amount);
  const abs = Math.abs(safe).toLocaleString(currency === 'INR' ? 'en-IN' : 'en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return `${safe < 0 ? '-' : ''}${cfg.symbol}${abs}`;
}

/**
 * Largest-remainder rounding helper so a pool (tax or tip) distributed
 * proportionally across people always adds up to the exact target cents.
 */
function distributeProportionally(
  weights: number[],
  totalToDistribute: number
): number[] {
  const targetCents = Math.round(roundMoney(totalToDistribute) * 100);
  if (targetCents <= 0 || weights.length === 0) {
    return weights.map(() => 0);
  }

  const weightSum = weights.reduce((sum, w) => sum + w, 0);
  if (weightSum <= 0) {
    // Fallback to even split if no items assigned yet
    const base = Math.floor(targetCents / weights.length);
    const rem = targetCents - base * weights.length;
    return weights.map((_, i) => (base + (i < rem ? 1 : 0)) / 100);
  }

  const exactCents = weights.map((w) => (w / weightSum) * targetCents);
  const floors = exactCents.map((c) => Math.floor(c));
  let remainder = targetCents - floors.reduce((s, f) => s + f, 0);

  const remainders = exactCents
    .map((c, idx) => ({idx, rem: c - floors[idx]}))
    .sort((a, b) => b.rem - a.rem);

  for (let i = 0; i < remainder; i++) {
    floors[remainders[i % remainders.length].idx] += 1;
  }

  return floors.map((c) => c / 100);
}

/**
 * Calculates each friend's exact share including proportional tax and tip.
 */
export function calculateSplit(
  items: ReceiptItem[],
  friends: Friend[],
  taxAmount: number,
  tipAmount: number
): SplitSummary {
  const safeTax = Math.max(0, roundMoney(taxAmount));
  const safeTip = Math.max(0, roundMoney(tipAmount));

  const friendMap = new Map<
    string,
    {
      friend: Friend;
      items: PersonBreakdown['items'];
      itemsSubtotalCents: number;
    }
  >();

  for (const friend of friends) {
    friendMap.set(friend.id, {
      friend,
      items: [],
      itemsSubtotalCents: 0,
    });
  }

  let itemsTotalCents = 0;
  let assignedItemsTotalCents = 0;
  let unassignedItemsTotalCents = 0;
  let unassignedCount = 0;

  for (const item of items) {
    const itemCents = Math.max(0, Math.round(roundMoney(item.price) * 100));
    itemsTotalCents += itemCents;

    const validAssignees = item.assignedTo.filter((fid) => friendMap.has(fid));
    if (validAssignees.length === 0) {
      unassignedItemsTotalCents += itemCents;
      unassignedCount += 1;
      continue;
    }

    assignedItemsTotalCents += itemCents;
    const count = validAssignees.length;
    const baseShareCents = Math.floor(itemCents / count);
    const remainderCents = itemCents - baseShareCents * count;

    validAssignees.forEach((fid, idx) => {
      const shareCents = baseShareCents + (idx < remainderCents ? 1 : 0);
      const entry = friendMap.get(fid);
      if (entry) {
        entry.itemsSubtotalCents += shareCents;
        entry.items.push({
          itemId: item.id,
          name: item.name,
          fullPrice: itemCents / 100,
          splitCount: count,
          shareAmount: shareCents / 100,
        });
      }
    });
  }

  const orderedEntries = friends
    .map((f) => friendMap.get(f.id)!)
    .filter(Boolean);

  const subtotals = orderedEntries.map((e) => e.itemsSubtotalCents / 100);
  const taxShares =
    assignedItemsTotalCents > 0
      ? distributeProportionally(subtotals, safeTax)
      : orderedEntries.map(() => 0);
  const tipShares =
    assignedItemsTotalCents > 0
      ? distributeProportionally(subtotals, safeTip)
      : orderedEntries.map(() => 0);

  const personBreakdowns: PersonBreakdown[] = orderedEntries.map((entry, idx) => {
    const itemsSubtotal = roundMoney(entry.itemsSubtotalCents / 100);
    const taxShare = roundMoney(taxShares[idx] || 0);
    const tipShare = roundMoney(tipShares[idx] || 0);
    return {
      friend: entry.friend,
      items: entry.items,
      itemsSubtotal,
      taxShare,
      tipShare,
      totalOwed: roundMoney(itemsSubtotal + taxShare + tipShare),
    };
  });

  const itemsTotal = roundMoney(itemsTotalCents / 100);
  const assignedItemsTotal = roundMoney(assignedItemsTotalCents / 100);
  const unassignedItemsTotal = roundMoney(unassignedItemsTotalCents / 100);
  const grandTotal = roundMoney(itemsTotal + safeTax + safeTip);

  return {
    itemsTotal,
    assignedItemsTotal,
    unassignedItemsTotal,
    unassignedCount,
    taxAmount: safeTax,
    tipAmount: safeTip,
    grandTotal,
    personBreakdowns,
  };
}
