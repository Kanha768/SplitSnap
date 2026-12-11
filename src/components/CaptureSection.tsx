import React, {useRef, useState} from 'react';
import {Camera, Eye, EyeOff, FileSpreadsheet, Loader2, Upload} from 'lucide-react';
import {ParsedReceipt} from '../types';
import {
  generateSampleReceiptBlob,
  preprocessReceiptImage,
  SAMPLE_RECEIPT_FALLBACK,
} from '../utils/imagePreprocess';
import {runReceiptOcr} from '../utils/ocrEngine';

interface CaptureSectionProps {
  onReceiptParsed: (parsed: ParsedReceipt, usedFallbackNotice?: string) => void;
}

export const CaptureSection: React.FC<CaptureSectionProps> = ({onReceiptParsed}) => {
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const uploadInputRef = useRef<HTMLInputElement>(null);

  const [isScanning, setIsScanning] = useState(false);
  const [progress, setProgress] = useState(0);
  const [statusText, setStatusText] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [noticeMsg, setNoticeMsg] = useState<string | null>(null);
  const [previewImages, setPreviewImages] = useState<{
    original: string;
    processed: string;
  } | null>(null);
  const [showPreview, setShowPreview] = useState(false);

  const processBlob = async (blob: Blob, isSample: boolean) => {
    setIsScanning(true);
    setProgress(4);
    setStatusText('Enhancing receipt contrast on canvas...');
    setErrorMsg(null);
    setNoticeMsg(null);

    try {
      const preprocessed = await preprocessReceiptImage(blob);
      setPreviewImages({
        original: preprocessed.originalDataUrl,
        processed: preprocessed.processedDataUrl,
      });

      const parsed = await runReceiptOcr(preprocessed.processedDataUrl, (pct, msg) => {
        setProgress(pct);
        setStatusText(msg);
      });

      if (parsed.items.length === 0) {
        if (isSample) {
          onReceiptParsed({
            merchantName: SAMPLE_RECEIPT_FALLBACK.merchantName,
            detectedCurrency: SAMPLE_RECEIPT_FALLBACK.currency,
            items: SAMPLE_RECEIPT_FALLBACK.items,
            subtotal: 2650,
            tax: SAMPLE_RECEIPT_FALLBACK.tax,
            tip: SAMPLE_RECEIPT_FALLBACK.tip,
            total: 3047.5,
            rawText: '',
          });
          setNoticeMsg('Sample receipt loaded and ready to split.');
        } else {
          setNoticeMsg(
            'OCR completed, but no clear price lines were detected. You can add or edit items below.'
          );
          onReceiptParsed(parsed);
        }
      } else {
        setNoticeMsg(
          `Extracted ${parsed.items.length} item${parsed.items.length === 1 ? '' : 's'} locally in your browser.`
        );
        onReceiptParsed(parsed);
      }
    } catch (err) {
      if (isSample) {
        // Offline / blocked CDN resilience for Sample Receipt button
        onReceiptParsed({
          merchantName: SAMPLE_RECEIPT_FALLBACK.merchantName,
          detectedCurrency: SAMPLE_RECEIPT_FALLBACK.currency,
          items: SAMPLE_RECEIPT_FALLBACK.items,
          subtotal: 2650,
          tax: SAMPLE_RECEIPT_FALLBACK.tax,
          tip: SAMPLE_RECEIPT_FALLBACK.tip,
          total: 3047.5,
          rawText: '',
        });
        setNoticeMsg(
          'Loaded sample receipt items directly (OCR engine offline or unavailable).'
        );
      } else {
        setErrorMsg(
          err instanceof Error
            ? err.message
            : 'Unable to scan this receipt image. Please try a clearer photo or add items manually.'
        );
      }
    } finally {
      setIsScanning(false);
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    await processBlob(file, false);
  };

  const handleLoadSample = async () => {
    const sampleBlob = await generateSampleReceiptBlob();
    await processBlob(sampleBlob, true);
  };

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold tracking-tight text-slate-900 dark:text-white">
            Scan or Upload Receipt
          </h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            100% browser-based OCR. Photos never leave your device.
          </p>
        </div>

        {previewImages && (
          <button
            type="button"
            onClick={() => setShowPreview((prev) => !prev)}
            className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 whitespace-nowrap shrink-0 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            {showPreview ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            <span>{showPreview ? 'Hide Scan Preview' : 'View Scan Preview'}</span>
          </button>
        )}
      </div>

      {/* Hidden File Inputs */}
      <input
        ref={cameraInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        onChange={handleFileChange}
        className="hidden"
        aria-label="Take receipt photo"
      />
      <input
        ref={uploadInputRef}
        type="file"
        accept="image/*"
        onChange={handleFileChange}
        className="hidden"
        aria-label="Upload receipt image"
      />

      {/* Capture Action Buttons */}
      <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <button
          type="button"
          disabled={isScanning}
          onClick={() => cameraInputRef.current?.click()}
          className="inline-flex min-h-[48px] items-center justify-center gap-2.5 rounded-xl bg-emerald-700 px-4 py-3 text-sm font-semibold text-white transition-colors hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-60 whitespace-nowrap dark:bg-emerald-600 dark:text-slate-950 dark:hover:bg-emerald-500"
        >
          <Camera className="h-4 w-4 shrink-0" />
          <span>Take Receipt Photo</span>
        </button>

        <button
          type="button"
          disabled={isScanning}
          onClick={() => uploadInputRef.current?.click()}
          className="inline-flex min-h-[48px] items-center justify-center gap-2.5 rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm font-semibold text-slate-900 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60 whitespace-nowrap dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
        >
          <Upload className="h-4 w-4 shrink-0" />
          <span>Upload Receipt Image</span>
        </button>

        <button
          type="button"
          disabled={isScanning}
          onClick={handleLoadSample}
          className="inline-flex min-h-[48px] items-center justify-center gap-2.5 rounded-xl border border-slate-200 bg-slate-100 px-4 py-3 text-sm font-semibold text-slate-800 transition-colors hover:bg-slate-200 disabled:cursor-not-allowed disabled:opacity-60 whitespace-nowrap dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-200 dark:hover:bg-slate-800"
        >
          <FileSpreadsheet className="h-4 w-4 shrink-0" />
          <span>Load Sample Receipt</span>
        </button>
      </div>

      {/* OCR Progress Bar */}
      {isScanning && (
        <div
          className="mt-5 rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-950/60"
          role="status"
          aria-live="polite"
        >
          <div className="flex items-center justify-between gap-3 text-xs font-medium text-slate-700 dark:text-slate-300">
            <span className="flex items-center gap-2">
              <Loader2 className="h-4 w-4 animate-spin text-emerald-700 dark:text-emerald-400" />
              <span>{statusText}</span>
            </span>
            <span className="font-mono tabular-nums font-semibold">{progress}%</span>
          </div>
          <div className="mt-2.5 h-2.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
            <div
              className="h-full rounded-full bg-emerald-600 transition-all duration-200 ease-out dark:bg-emerald-500"
              style={{width: `${progress}%`}}
            />
          </div>
        </div>
      )}

      {/* Feedback Notices */}
      {noticeMsg && !isScanning && (
        <p className="mt-4 text-xs font-medium text-emerald-800 dark:text-emerald-300">
          {noticeMsg}
        </p>
      )}
      {errorMsg && !isScanning && (
        <p
          role="alert"
          className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-200"
        >
          {errorMsg}
        </p>
      )}

      {/* Preprocessed Canvas Comparison Preview */}
      {showPreview && previewImages && (
        <div className="mt-5 grid grid-cols-1 gap-4 border-t border-slate-200 pt-5 sm:grid-cols-2 dark:border-slate-800">
          <div>
            <p className="mb-2 text-xs font-medium text-slate-500 dark:text-slate-400">
              Original Image
            </p>
            <img
              src={previewImages.original}
              alt="Original uploaded receipt"
              className="max-h-72 w-full rounded-xl border border-slate-200 object-contain bg-slate-50 dark:border-slate-800 dark:bg-slate-950"
            />
          </div>
          <div>
            <p className="mb-2 text-xs font-medium text-slate-500 dark:text-slate-400">
              Canvas Contrast-Boosted (OCR Input)
            </p>
            <img
              src={previewImages.processed}
              alt="Grayscale high-contrast receipt sent to browser OCR"
              className="max-h-72 w-full rounded-xl border border-slate-200 object-contain bg-white dark:border-slate-800"
            />
          </div>
        </div>
      )}
    </section>
  );
};
