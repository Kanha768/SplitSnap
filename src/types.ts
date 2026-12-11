export type CurrencyCode = 'INR' | 'USD' | 'EUR' | 'GBP';

export interface CurrencyConfig {
  code: CurrencyCode;
  symbol: string;
  label: string;
  decimals: number;
}

export interface Friend {
  id: string;
  name: string;
  colorIndex: number;
}

export interface ReceiptItem {
  id: string;
  name: string;
  price: number;
  assignedTo: string[]; // array of Friend IDs
}

export interface PersonBreakdown {
  friend: Friend;
  items: Array<{
    itemId: string;
    name: string;
    fullPrice: number;
    splitCount: number;
    shareAmount: number;
  }>;
  itemsSubtotal: number;
  taxShare: number;
  tipShare: number;
  totalOwed: number;
}

export interface SplitSummary {
  itemsTotal: number;
  assignedItemsTotal: number;
  unassignedItemsTotal: number;
  unassignedCount: number;
  taxAmount: number;
  tipAmount: number;
  grandTotal: number;
  personBreakdowns: PersonBreakdown[];
}

export interface SavedSplitBill {
  id: string;
  merchantName: string;
  dateISO: string;
  currency: CurrencyCode;
  items: ReceiptItem[];
  friends: Friend[];
  taxAmount: number;
  tipAmount: number;
  grandTotal: number;
  yourShare: number;
  isGroupSplit: boolean;
}

export interface SharedBillData {
  v: 1;
  merchantName: string;
  dateISO: string;
  currency: CurrencyCode;
  items: Array<{n: string; p: number; a: number[]}>;
  friends: string[];
  tax: number;
  tip: number;
}

export interface ParsedReceipt {
  merchantName: string;
  detectedCurrency: CurrencyCode | null;
  items: Array<{name: string; price: number}>;
  subtotal: number | null;
  tax: number;
  tip: number;
  total: number | null;
  rawText: string;
}
