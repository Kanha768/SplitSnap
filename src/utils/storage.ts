import {CurrencyCode, Friend, ReceiptItem, SavedSplitBill} from '../types';

const HISTORY_KEY = 'splitsnap_history_v1';
const DRAFT_KEY = 'splitsnap_draft_v1';
const THEME_KEY = 'splitsnap_theme';
const CURRENCY_KEY = 'splitsnap_currency';

export interface ActiveDraft {
  id: string;
  merchantName: string;
  currency: CurrencyCode;
  friends: Friend[];
  items: ReceiptItem[];
  taxAmount: number;
  tipAmount: number;
}

export const DEFAULT_FRIENDS: Friend[] = [
  {id: 'f-you', name: 'You', colorIndex: 0},
  {id: 'f-alex', name: 'Alex', colorIndex: 1},
  {id: 'f-sam', name: 'Sam', colorIndex: 2},
];

export function loadHistory(): SavedSplitBill[] {
  try {
    const raw = localStorage.getItem(HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveBillToHistory(bill: SavedSplitBill): SavedSplitBill[] {
  const existing = loadHistory();
  const filtered = existing.filter((b) => b.id !== bill.id);
  const updated = [bill, ...filtered].slice(0, 100);
  try {
    localStorage.setItem(HISTORY_KEY, JSON.stringify(updated));
  } catch {
    // Ignore quota errors gracefully
  }
  return updated;
}

export function deleteBillFromHistory(id: string): SavedSplitBill[] {
  const updated = loadHistory().filter((b) => b.id !== id);
  try {
    localStorage.setItem(HISTORY_KEY, JSON.stringify(updated));
  } catch {
    // Ignore
  }
  return updated;
}

export function clearHistoryStorage(): void {
  try {
    localStorage.removeItem(HISTORY_KEY);
  } catch {
    // Ignore
  }
}

export function loadDraft(): ActiveDraft | null {
  try {
    const raw = localStorage.getItem(DRAFT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || !Array.isArray(parsed.items) || !Array.isArray(parsed.friends)) {
      return null;
    }
    return parsed as ActiveDraft;
  } catch {
    return null;
  }
}

export function saveDraft(draft: ActiveDraft): void {
  try {
    localStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
  } catch {
    // Ignore
  }
}

export function loadCurrencyPreference(): CurrencyCode {
  try {
    const val = localStorage.getItem(CURRENCY_KEY);
    if (val === 'INR' || val === 'USD' || val === 'EUR' || val === 'GBP') {
      return val;
    }
  } catch {
    // Ignore
  }
  return 'INR';
}

export function saveCurrencyPreference(currency: CurrencyCode): void {
  try {
    localStorage.setItem(CURRENCY_KEY, currency);
  } catch {
    // Ignore
  }
}

export function loadThemePreference(): 'light' | 'dark' {
  try {
    const saved = localStorage.getItem(THEME_KEY);
    if (saved === 'dark' || saved === 'light') return saved;
    if (window.matchMedia('(prefers-color-scheme: dark)').matches) return 'dark';
  } catch {
    // Ignore
  }
  return 'light';
}

export function saveThemePreference(theme: 'light' | 'dark'): void {
  try {
    localStorage.setItem(THEME_KEY, theme);
    if (theme === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  } catch {
    // Ignore
  }
}
