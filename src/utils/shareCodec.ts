import {
  CurrencyCode,
  Friend,
  ReceiptItem,
  SharedBillData,
  SplitSummary,
} from '../types';
import {calculateSplit, formatMoney} from './currency';

function utf8ToBase64Url(str: string): string {
  const bytes = new TextEncoder().encode(str);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlToUtf8(b64url: string): string {
  const padded = b64url.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((b64url.length + 3) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

/**
 * Encodes an entire bill split into a compact Base64URL hash (#data=...)
 * so anyone opening the link gets a read-only split summary with zero backend.
 */
export function encodeShareLink(params: {
  merchantName: string;
  currency: CurrencyCode;
  items: ReceiptItem[];
  friends: Friend[];
  taxAmount: number;
  tipAmount: number;
}): string {
  const friendIndexMap = new Map<string, number>();
  params.friends.forEach((f, idx) => friendIndexMap.set(f.id, idx));

  const payload: SharedBillData = {
    v: 1,
    merchantName: params.merchantName || 'SplitSnap Bill',
    dateISO: new Date().toISOString(),
    currency: params.currency,
    friends: params.friends.map((f) => f.name),
    items: params.items.map((it) => ({
      n: it.name,
      p: it.price,
      a: it.assignedTo
        .map((fid) => friendIndexMap.get(fid))
        .filter((idx): idx is number => typeof idx === 'number'),
    })),
    tax: params.taxAmount,
    tip: params.tipAmount,
  };

  const encoded = utf8ToBase64Url(JSON.stringify(payload));
  const baseUrl = `${window.location.origin}${window.location.pathname}`;
  return `${baseUrl}#data=${encoded}`;
}

export function decodeShareHash(hash: string): {
  merchantName: string;
  dateISO: string;
  currency: CurrencyCode;
  friends: Friend[];
  items: ReceiptItem[];
  taxAmount: number;
  tipAmount: number;
  summary: SplitSummary;
} | null {
  try {
    if (!hash || !hash.includes('data=')) return null;
    const match = hash.match(/data=([A-Za-z0-9_-]+)/);
    if (!match) return null;

    const parsed = JSON.parse(base64UrlToUtf8(match[1])) as SharedBillData;
    if (!parsed || parsed.v !== 1 || !Array.isArray(parsed.friends) || !Array.isArray(parsed.items)) {
      return null;
    }

    const friends: Friend[] = parsed.friends.map((name, idx) => ({
      id: `shared-f-${idx}`,
      name: String(name).slice(0, 30),
      colorIndex: idx % 6,
    }));

    const items: ReceiptItem[] = parsed.items.map((it, idx) => ({
      id: `shared-i-${idx}`,
      name: String(it.n || 'Item').slice(0, 80),
      price: Number(it.p) || 0,
      assignedTo: Array.isArray(it.a)
        ? it.a
            .filter((fIdx) => fIdx >= 0 && fIdx < friends.length)
            .map((fIdx) => friends[fIdx].id)
        : [],
    }));

    const taxAmount = Number(parsed.tax) || 0;
    const tipAmount = Number(parsed.tip) || 0;
    const currency: CurrencyCode = ['INR', 'USD', 'EUR', 'GBP'].includes(parsed.currency)
      ? parsed.currency
      : 'INR';

    const summary = calculateSplit(items, friends, taxAmount, tipAmount);

    return {
      merchantName: parsed.merchantName || 'Shared Bill',
      dateISO: parsed.dateISO || new Date().toISOString(),
      currency,
      friends,
      items,
      taxAmount,
      tipAmount,
      summary,
    };
  } catch {
    return null;
  }
}

export function buildFormattedSummaryText(params: {
  merchantName: string;
  currency: CurrencyCode;
  summary: SplitSummary;
  shareUrl?: string;
}): string {
  const {merchantName, currency, summary, shareUrl} = params;
  const lines: string[] = [];

  lines.push(`🧾 *${merchantName || 'SplitSnap Receipt'}*`);
  lines.push(`💰 Grand Total: *${formatMoney(summary.grandTotal, currency)}*`);

  if (summary.taxAmount > 0 || summary.tipAmount > 0) {
    const extras: string[] = [];
    if (summary.taxAmount > 0) extras.push(`Tax ${formatMoney(summary.taxAmount, currency)}`);
    if (summary.tipAmount > 0) extras.push(`Tip ${formatMoney(summary.tipAmount, currency)}`);
    lines.push(`📊 Includes: ${extras.join(' · ')}`);
  }

  lines.push('');

  for (const person of summary.personBreakdowns) {
    if (person.items.length === 0 && person.totalOwed === 0) continue;
    lines.push(`👤 *${person.friend.name}* — *${formatMoney(person.totalOwed, currency)}*`);
    for (const item of person.items) {
      const splitNote = item.splitCount > 1 ? ` (1/${item.splitCount} split)` : '';
      lines.push(`   • ${item.name}${splitNote}: ${formatMoney(item.shareAmount, currency)}`);
    }
    if (person.taxShare > 0 || person.tipShare > 0) {
      const taxTipParts: string[] = [];
      if (person.taxShare > 0) taxTipParts.push(`Tax ${formatMoney(person.taxShare, currency)}`);
      if (person.tipShare > 0) taxTipParts.push(`Tip ${formatMoney(person.tipShare, currency)}`);
      lines.push(`   • ${taxTipParts.join(' + ')}`);
    }
    lines.push('');
  }

  if (summary.unassignedCount > 0) {
    lines.push(
      `⚠️ Unassigned items (${summary.unassignedCount}): ${formatMoney(
        summary.unassignedItemsTotal,
        currency
      )}`
    );
    lines.push('');
  }

  if (shareUrl) {
    lines.push(`🔗 View full breakdown: ${shareUrl}`);
  } else {
    lines.push('✨ Split effortlessly with SplitSnap');
  }

  return lines.join('\n');
}

export function buildWhatsAppUrl(summaryText: string): string {
  return `https://wa.me/?text=${encodeURIComponent(summaryText)}`;
}
