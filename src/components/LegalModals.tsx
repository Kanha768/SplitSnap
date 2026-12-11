import React, {useEffect} from 'react';
import {X} from 'lucide-react';

export type LegalModalType = 'about' | 'privacy' | 'terms' | null;

interface LegalModalProps {
  activeModal: LegalModalType;
  onClose: () => void;
}

export const LegalModal: React.FC<LegalModalProps> = ({activeModal, onClose}) => {
  useEffect(() => {
    if (!activeModal) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeModal, onClose]);

  if (!activeModal) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="legal-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex max-h-[88vh] w-full max-w-xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4 dark:border-slate-800">
          <h2
            id="legal-modal-title"
            className="text-lg font-bold text-slate-900 dark:text-white"
          >
            {activeModal === 'about' && 'About SplitSnap'}
            {activeModal === 'privacy' && 'Privacy Policy'}
            {activeModal === 'terms' && 'Terms of Service'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="overflow-y-auto px-6 py-5 text-sm leading-relaxed text-slate-600 dark:text-slate-300 space-y-4">
          {activeModal === 'about' && (
            <>
              <p>
                <strong>SplitSnap</strong> is a fast, zero-database receipt scanner and
                split-bill calculator engineered to run 100% inside your web browser.
                Whether you are dining out with friends, sharing groceries, or splitting
                travel expenses, SplitSnap turns messy thermal receipts into accurate,
                itemized totals in seconds.
              </p>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                How It Works Locally
              </h3>
              <ul className="list-disc space-y-1.5 pl-5">
                <li>
                  <strong>Canvas Pre-Processing:</strong> Uploaded or captured receipt
                  photos are resized, converted to grayscale, and contrast-boosted on a
                  private HTML5 canvas in memory.
                </li>
                <li>
                  <strong>Browser OCR:</strong> Text extraction runs directly on your
                  device via WebAssembly (Tesseract.js), loaded only when you scan a
                  receipt.
                </li>
                <li>
                  <strong>Proportional Splitting:</strong> Tax and tip are distributed
                  proportionally based on each person&apos;s itemized subtotal with
                  exact cent-level rounding.
                </li>
                <li>
                  <strong>Serverless Sharing:</strong> Shareable links encode the split
                  into a compressed URL hash (<code>#data=...</code>), requiring no
                  account or database.
                </li>
              </ul>
            </>
          )}

          {activeModal === 'privacy' && (
            <>
              <p className="font-semibold text-slate-900 dark:text-white">
                Effective Date: December 2026
              </p>
              <p>
                SplitSnap is built with a strict privacy-first, zero-server
                architecture. <strong>Your receipt photos never leave your device.</strong>
              </p>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                1. Receipt Images & OCR Processing
              </h3>
              <p>
                All image resizing, contrast enhancement, and Optical Character
                Recognition (OCR) happen exclusively inside your browser&apos;s memory.
                We do not upload, transmit, inspect, or store your receipt images or
                extracted item data on any external server or database.
              </p>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                2. Local Browser Storage
              </h3>
              <p>
                Your saved split bills, active draft, currency preference, and light/dark
                theme selection are stored solely in your browser&apos;s{' '}
                <code>localStorage</code>. You can erase all stored expense history at
                any time using the &ldquo;Clear History&rdquo; button in the Expense
                Dashboard.
              </p>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                3. Shareable Links & Third-Party Services
              </h3>
              <p>
                When you click &ldquo;Share Split Link,&rdquo; the bill summary is
                encoded directly into the URL fragment (<code>#data=...</code>) on your
                device. URL fragments are not transmitted to web servers during page
                requests. When you trigger an OCR scan for the first time, the
                open-source Tesseract.js engine is fetched from a public CDN
                (jsDelivr). If advertisements are displayed via Google AdSense, Google
                may use cookies or device identifiers in accordance with Google&apos;s
                Advertising Privacy policies.
              </p>
            </>
          )}

          {activeModal === 'terms' && (
            <>
              <p className="font-semibold text-slate-900 dark:text-white">
                Last Updated: December 2026
              </p>
              <p>
                By accessing or using SplitSnap, you agree to be bound by these Terms of
                Service.
              </p>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                1. Informational & Calculation Utility
              </h3>
              <p>
                SplitSnap provides automated Optical Character Recognition and
                arithmetic bill-splitting calculations on an &ldquo;as is&rdquo; basis.
                OCR accuracy depends on lighting, print quality, and receipt layout.
                Always verify extracted item prices, taxes, and totals before settling
                payments with friends or merchants.
              </p>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                2. No Financial or Tax Advice
              </h3>
              <p>
                SplitSnap is a personal expense-splitting calculator and does not
                process payments, hold funds, or provide accounting, tax, or legal
                advice.
              </p>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                3. Local Data Responsibility
              </h3>
              <p>
                Because SplitSnap operates without user accounts or cloud backups,
                clearing your browser cache or site data will permanently remove saved
                receipt history stored in <code>localStorage</code>.
              </p>
            </>
          )}
        </div>

        <div className="border-t border-slate-200 px-6 py-4 dark:border-slate-800">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] w-full rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-slate-800 dark:bg-emerald-600 dark:text-slate-950 dark:hover:bg-emerald-500"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
