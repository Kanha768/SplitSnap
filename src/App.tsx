import React, {useCallback, useEffect, useMemo, useState} from 'react';
import {BarChart3, Moon, PlusCircle, Receipt, Sun} from 'lucide-react';
import {AdSlot} from './components/AdSlot';
import {BillChecklist} from './components/BillChecklist';
import {CaptureSection} from './components/CaptureSection';
import {ExpenseDashboard} from './components/ExpenseDashboard';
import {LegalModal, LegalModalType} from './components/LegalModals';
import {OfflineIndicator, PWAInstallButton} from './components/PWAControls';
import {SharedReadOnlyView} from './components/SharedReadOnlyView';
import {SplitSummaryPanel} from './components/SplitSummaryPanel';
import {
  CurrencyCode,
  Friend,
  ParsedReceipt,
  ReceiptItem,
  SavedSplitBill,
} from './types';
import {calculateSplit, CURRENCIES} from './utils/currency';
import {decodeShareHash} from './utils/shareCodec';
import {
  clearHistoryStorage,
  DEFAULT_FRIENDS,
  deleteBillFromHistory,
  loadCurrencyPreference,
  loadDraft,
  loadHistory,
  loadThemePreference,
  saveBillToHistory,
  saveCurrencyPreference,
  saveDraft,
  saveThemePreference,
} from './utils/storage';

type ActiveTab = 'scanner' | 'dashboard';

function createId(prefix: string): string {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

function createInitialItems(defaultFriends: Friend[]): ReceiptItem[] {
  const fIds = defaultFriends.map((f) => f.id);
  return [
    {
      id: createId('item'),
      name: 'Wood-Fired Margherita Pizza',
      price: 480,
      assignedTo: fIds.slice(0, 2),
    },
    {
      id: createId('item'),
      name: 'Avocado & Burrata Salad',
      price: 360,
      assignedTo: fIds.slice(1, 3),
    },
    {
      id: createId('item'),
      name: 'Iced Matcha Latte',
      price: 220,
      assignedTo: [fIds[0]],
    },
  ];
}

export default function App() {
  const [theme, setTheme] = useState<'light' | 'dark'>(() => loadThemePreference());
  const [activeTab, setActiveTab] = useState<ActiveTab>('scanner');
  const [legalModal, setLegalModal] = useState<LegalModalType>(null);

  // Shared read-only bill decoded from #data=...
  const [sharedBill, setSharedBill] = useState(() =>
    typeof window !== 'undefined' ? decodeShareHash(window.location.hash) : null
  );

  // Active Bill State (initialized from LocalStorage draft if present)
  const initialDraft = useMemo(() => loadDraft(), []);
  const [billId, setBillId] = useState<string>(() => initialDraft?.id || createId('bill'));
  const [merchantName, setMerchantName] = useState<string>(
    () => initialDraft?.merchantName ?? 'Café Botanica'
  );
  const [currency, setCurrency] = useState<CurrencyCode>(
    () => initialDraft?.currency || loadCurrencyPreference()
  );
  const [friends, setFriends] = useState<Friend[]>(
    () => initialDraft?.friends || DEFAULT_FRIENDS
  );
  const [items, setItems] = useState<ReceiptItem[]>(
    () => initialDraft?.items || createInitialItems(DEFAULT_FRIENDS)
  );
  const [taxAmount, setTaxAmount] = useState<number>(() => initialDraft?.taxAmount ?? 53);
  const [tipAmount, setTipAmount] = useState<number>(() => initialDraft?.tipAmount ?? 100);

  const [history, setHistory] = useState<SavedSplitBill[]>(() => loadHistory());

  // Sync theme on mount & toggle
  useEffect(() => {
    saveThemePreference(theme);
  }, [theme]);

  // Listen for URL hash changes (e.g. opening another #data= link)
  useEffect(() => {
    const onHashChange = () => {
      setSharedBill(decodeShareHash(window.location.hash));
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  // Auto-persist active workspace draft to LocalStorage
  useEffect(() => {
    saveDraft({
      id: billId,
      merchantName,
      currency,
      friends,
      items,
      taxAmount,
      tipAmount,
    });
  }, [billId, merchantName, currency, friends, items, taxAmount, tipAmount]);

  const splitSummary = useMemo(
    () => calculateSplit(items, friends, taxAmount, tipAmount),
    [items, friends, taxAmount, tipAmount]
  );

  const handleCurrencyChange = (next: CurrencyCode) => {
    setCurrency(next);
    saveCurrencyPreference(next);
  };

  const handleReceiptParsed = useCallback(
    (parsed: ParsedReceipt) => {
      setBillId(createId('bill'));
      setMerchantName(parsed.merchantName);
      if (parsed.detectedCurrency) {
        setCurrency(parsed.detectedCurrency);
        saveCurrencyPreference(parsed.detectedCurrency);
      }
      if (parsed.items.length > 0) {
        setItems(
          parsed.items.map((it) => ({
            id: createId('item'),
            name: it.name,
            price: it.price,
            assignedTo: [],
          }))
        );
      }
      setTaxAmount(parsed.tax);
      setTipAmount(parsed.tip);
    },
    []
  );

  const handleAddFriend = (name: string) => {
    const exists = friends.some(
      (f) => f.name.toLowerCase() === name.trim().toLowerCase()
    );
    if (exists) return;
    const nextColor = friends.length % 6;
    setFriends((prev) => [
      ...prev,
      {id: createId('friend'), name: name.trim(), colorIndex: nextColor},
    ]);
  };

  const handleRemoveFriend = (friendId: string) => {
    if (friends.length <= 1) return;
    setFriends((prev) => prev.filter((f) => f.id !== friendId));
    setItems((prev) =>
      prev.map((it) => ({
        ...it,
        assignedTo: it.assignedTo.filter((id) => id !== friendId),
      }))
    );
  };

  const handleUpdateItem = (
    itemId: string,
    patch: Partial<Pick<ReceiptItem, 'name' | 'price'>>
  ) => {
    setItems((prev) =>
      prev.map((it) => (it.id === itemId ? {...it, ...patch} : it))
    );
  };

  const handleToggleAssign = (itemId: string, friendId: string) => {
    setItems((prev) =>
      prev.map((it) => {
        if (it.id !== itemId) return it;
        const already = it.assignedTo.includes(friendId);
        return {
          ...it,
          assignedTo: already
            ? it.assignedTo.filter((id) => id !== friendId)
            : [...it.assignedTo, friendId],
        };
      })
    );
  };

  const handleAddItem = () => {
    setItems((prev) => [
      ...prev,
      {
        id: createId('item'),
        name: 'New Item',
        price: 0,
        assignedTo: friends[0] ? [friends[0].id] : [],
      },
    ]);
  };

  const handleDeleteItem = (itemId: string) => {
    setItems((prev) => prev.filter((it) => it.id !== itemId));
  };

  const handleSplitAllEvenly = () => {
    const allIds = friends.map((f) => f.id);
    setItems((prev) => prev.map((it) => ({...it, assignedTo: allIds})));
  };

  const handleNewSplit = () => {
    if (window.location.hash) {
      window.history.replaceState(null, '', window.location.pathname);
      setSharedBill(null);
    }
    setBillId(createId('bill'));
    setMerchantName('New Receipt');
    setItems([
      {
        id: createId('item'),
        name: 'Item 1',
        price: 0,
        assignedTo: friends[0] ? [friends[0].id] : [],
      },
    ]);
    setTaxAmount(0);
    setTipAmount(0);
    setActiveTab('scanner');
  };

  const handleSaveCurrentBill = useCallback(() => {
    if (items.length === 0) return;
    // Identify "You" (or first person in the list) for personal vs group dashboard metrics
    const youPerson =
      splitSummary.personBreakdowns.find(
        (p) => p.friend.name.toLowerCase() === 'you'
      ) || splitSummary.personBreakdowns[0];

    const yourShare = youPerson ? youPerson.totalOwed : 0;
    const isGroupSplit =
      splitSummary.personBreakdowns.filter((p) => p.totalOwed > 0).length > 1;

    const record: SavedSplitBill = {
      id: billId,
      merchantName: merchantName.trim() || 'Untitled Receipt',
      dateISO: new Date().toISOString(),
      currency,
      items,
      friends,
      taxAmount,
      tipAmount,
      grandTotal: splitSummary.grandTotal,
      yourShare,
      isGroupSplit,
    };

    setHistory(saveBillToHistory(record));
  }, [billId, merchantName, currency, items, friends, taxAmount, tipAmount, splitSummary]);

  const handleOpenSavedBill = (bill: SavedSplitBill) => {
    setBillId(bill.id);
    setMerchantName(bill.merchantName);
    setCurrency(bill.currency);
    setFriends(bill.friends);
    setItems(bill.items);
    setTaxAmount(bill.taxAmount);
    setTipAmount(bill.tipAmount);
    setActiveTab('scanner');
  };

  const handleDeleteHistoryBill = (id: string) => {
    setHistory(deleteBillFromHistory(id));
  };

  const handleClearHistory = () => {
    clearHistoryStorage();
    setHistory([]);
  };

  const handleCloneSharedBill = () => {
    if (!sharedBill) return;
    window.history.replaceState(null, '', window.location.pathname);
    setBillId(createId('bill'));
    setMerchantName(sharedBill.merchantName);
    setCurrency(sharedBill.currency);
    setFriends(sharedBill.friends);
    setItems(sharedBill.items);
    setTaxAmount(sharedBill.taxAmount);
    setTipAmount(sharedBill.tipAmount);
    setSharedBill(null);
    setActiveTab('scanner');
  };

  const handleExitSharedView = () => {
    window.history.replaceState(null, '', window.location.pathname);
    setSharedBill(null);
    setActiveTab('scanner');
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      {/* Sticky Top Navigation Bar (Strict 3-Zone Contract) */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/90 backdrop-blur-md dark:border-slate-800 dark:bg-slate-900/90">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-8 px-4 sm:px-6">
          {/* Zone 1: Single-Line Brand Wordmark */}
          <a
            href="/"
            onClick={(e) => {
              e.preventDefault();
              if (sharedBill) handleExitSharedView();
              else setActiveTab('scanner');
            }}
            className="text-lg font-extrabold tracking-tight text-slate-900 whitespace-nowrap shrink-0 dark:text-white"
          >
            Split<span className="text-emerald-700 dark:text-emerald-400">Snap</span>
          </a>

          {/* Zone 2: Concise Single-Line Navigation Links */}
          <nav
            aria-label="Primary"
            className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600 dark:text-slate-300"
          >
            <button
              type="button"
              onClick={() => {
                if (sharedBill) handleExitSharedView();
                setActiveTab('scanner');
              }}
              className={`whitespace-nowrap shrink-0 transition-colors hover:text-slate-900 dark:hover:text-white ${
                !sharedBill && activeTab === 'scanner'
                  ? 'font-semibold text-emerald-700 dark:text-emerald-400'
                  : ''
              }`}
            >
              Scanner
            </button>
            <button
              type="button"
              onClick={() => {
                if (sharedBill) handleExitSharedView();
                setActiveTab('dashboard');
              }}
              className={`whitespace-nowrap shrink-0 transition-colors hover:text-slate-900 dark:hover:text-white ${
                !sharedBill && activeTab === 'dashboard'
                  ? 'font-semibold text-emerald-700 dark:text-emerald-400'
                  : ''
              }`}
            >
              Dashboard
            </button>
            <button
              type="button"
              onClick={() => setLegalModal('about')}
              className="whitespace-nowrap shrink-0 transition-colors hover:text-slate-900 dark:hover:text-white"
            >
              About
            </button>
            <button
              type="button"
              onClick={() => setLegalModal('privacy')}
              className="whitespace-nowrap shrink-0 transition-colors hover:text-slate-900 dark:hover:text-white"
            >
              Privacy
            </button>
            <button
              type="button"
              onClick={() => setLegalModal('terms')}
              className="whitespace-nowrap shrink-0 transition-colors hover:text-slate-900 dark:hover:text-white"
            >
              Terms
            </button>
          </nav>

          {/* Zone 3: Single Primary Action */}
          <div className="shrink-0">
            <button
              type="button"
              onClick={handleNewSplit}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-slate-800 whitespace-nowrap shrink-0 dark:bg-emerald-600 dark:text-slate-950 dark:hover:bg-emerald-500"
            >
              <PlusCircle className="h-3.5 w-3.5" />
              <span>New Split</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Container */}
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 pt-5 pb-24 sm:px-6 md:pb-12">
        <OfflineIndicator />

        {/* Workspace Toolbar: Hero Context + Currency, Theme, PWA Install */}
        {!sharedBill && (
          <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h1 className="text-balance text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-3xl">
                {activeTab === 'scanner'
                  ? 'Smart Receipt & Split-Bill Scanner'
                  : 'Local Expense Dashboard'}
              </h1>
              <p className="mt-0.5 text-sm text-slate-600 dark:text-slate-400">
                {activeTab === 'scanner'
                  ? 'Scan any receipt privately in your browser · Split items, tax & tip accurately'
                  : 'Track monthly personal vs. group spending saved on this device'}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {/* Currency Selector */}
              <div className="flex items-center rounded-xl border border-slate-200 bg-white p-1 dark:border-slate-800 dark:bg-slate-900">
                {(Object.keys(CURRENCIES) as CurrencyCode[]).map((code) => {
                  const active = currency === code;
                  return (
                    <button
                      key={code}
                      type="button"
                      onClick={() => handleCurrencyChange(code)}
                      aria-pressed={active}
                      className={`min-h-[34px] rounded-lg px-2.5 py-1 font-mono text-xs font-semibold transition-colors whitespace-nowrap ${
                        active
                          ? 'bg-emerald-700 text-white dark:bg-emerald-600 dark:text-slate-950'
                          : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                      }`}
                    >
                      {CURRENCIES[code].symbol} {code}
                    </button>
                  );
                })}
              </div>

              {/* Theme Toggle */}
              <button
                type="button"
                onClick={() => setTheme((prev) => (prev === 'light' ? 'dark' : 'light'))}
                aria-label={theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode'}
                className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl border border-slate-200 bg-white px-3 text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                {theme === 'light' ? (
                  <Moon className="h-4 w-4" />
                ) : (
                  <Sun className="h-4 w-4 text-amber-400" />
                )}
              </button>

              <PWAInstallButton />
            </div>
          </div>
        )}

        {/* Top Reserved AdSense Banner (min-height: 90px, CLS-safe) */}
        <div className="mb-6">
          <AdSlot variant="leaderboard" />
        </div>

        {/* Active View Routing */}
        {sharedBill ? (
          <SharedReadOnlyView
            sharedBill={sharedBill}
            onCloneToEditor={handleCloneSharedBill}
            onExitSharedView={handleExitSharedView}
          />
        ) : activeTab === 'scanner' ? (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
            {/* Left Column: Capture + Interactive Checklist */}
            <div className="space-y-6 lg:col-span-7">
              <CaptureSection onReceiptParsed={handleReceiptParsed} />

              <BillChecklist
                merchantName={merchantName}
                onMerchantNameChange={setMerchantName}
                currency={currency}
                friends={friends}
                onAddFriend={handleAddFriend}
                onRemoveFriend={handleRemoveFriend}
                items={items}
                onUpdateItem={handleUpdateItem}
                onToggleAssign={handleToggleAssign}
                onAddItem={handleAddItem}
                onDeleteItem={handleDeleteItem}
                onSplitAllEvenly={handleSplitAllEvenly}
                taxAmount={taxAmount}
                tipAmount={tipAmount}
                onTaxChange={setTaxAmount}
                onTipChange={setTipAmount}
                itemsSubtotal={splitSummary.itemsTotal}
              />
            </div>

            {/* Right Column: Live Split Breakdown + Rectangle AdSense Slot */}
            <div className="space-y-6 lg:col-span-5 lg:sticky lg:top-20">
              <SplitSummaryPanel
                merchantName={merchantName}
                currency={currency}
                items={items}
                friends={friends}
                taxAmount={taxAmount}
                tipAmount={tipAmount}
                summary={splitSummary}
                onSaveBill={handleSaveCurrentBill}
              />

              {/* Bottom Rectangle AdSense Slot (min-height: 250px, CLS-safe) */}
              <AdSlot variant="rectangle" />
            </div>
          </div>
        ) : (
          <div className="space-y-6">
            <ExpenseDashboard
              history={history}
              preferredCurrency={currency}
              onOpenBill={handleOpenSavedBill}
              onDeleteBill={handleDeleteHistoryBill}
              onClearHistory={handleClearHistory}
              onGoToScanner={() => setActiveTab('scanner')}
            />
            <AdSlot variant="rectangle" />
          </div>
        )}
      </main>

      {/* Clean Footer with AdSense-Ready Legal Links */}
      <footer className="border-t border-slate-200 bg-white py-6 pb-24 dark:border-slate-800 dark:bg-slate-900 md:pb-6">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-4 text-xs text-slate-500 sm:flex-row sm:px-6 dark:text-slate-400">
          <p>
            SplitSnap · Zero-database browser receipt scanner · Photos stay on your device
          </p>
          <div className="flex items-center gap-5">
            <button
              type="button"
              onClick={() => setLegalModal('about')}
              className="min-h-[36px] font-medium hover:text-slate-900 hover:underline dark:hover:text-white"
            >
              About
            </button>
            <button
              type="button"
              onClick={() => setLegalModal('privacy')}
              className="min-h-[36px] font-medium hover:text-slate-900 hover:underline dark:hover:text-white"
            >
              Privacy Policy
            </button>
            <button
              type="button"
              onClick={() => setLegalModal('terms')}
              className="min-h-[36px] font-medium hover:text-slate-900 hover:underline dark:hover:text-white"
            >
              Terms of Service
            </button>
          </div>
        </div>
      </footer>

      {/* Mobile Bottom Navigation Bar (Compact <= 15% Viewport Height) */}
      {!sharedBill && (
        <nav
          aria-label="Mobile navigation"
          className="fixed right-0 bottom-0 left-0 z-30 border-t border-slate-200 bg-white/95 backdrop-blur-md md:hidden dark:border-slate-800 dark:bg-slate-900/95"
        >
          <div className="grid h-14 grid-cols-2">
            <button
              type="button"
              onClick={() => setActiveTab('scanner')}
              className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold transition-colors ${
                activeTab === 'scanner'
                  ? 'text-emerald-700 dark:text-emerald-400'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              <Receipt className="h-5 w-5" />
              <span>Scanner</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('dashboard')}
              className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold transition-colors ${
                activeTab === 'dashboard'
                  ? 'text-emerald-700 dark:text-emerald-400'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              <BarChart3 className="h-5 w-5" />
              <span>Dashboard</span>
            </button>
          </div>
        </nav>
      )}

      {/* Legal Modals */}
      <LegalModal activeModal={legalModal} onClose={() => setLegalModal(null)} />
    </div>
  );
}
