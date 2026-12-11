import {CurrencyCode, ParsedReceipt} from '../types';

declare global {
  interface Window {
    Tesseract?: {
      recognize: (
        image: string | HTMLCanvasElement | Blob,
        langs: string,
        options?: {
          logger?: (message: {status?: string; progress?: number}) => void;
        }
      ) => Promise<{data: {text: string}}>;
    };
  }
}

const TESSERACT_CDN_URL =
  'https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js';

let tesseractLoadPromise: Promise<NonNullable<Window['Tesseract']>> | null = null;

/**
 * Lazy-loads Tesseract.js from jsDelivr CDN ONLY when the user scans or uploads
 * a receipt image, keeping initial page load fast.
 */
export function loadTesseract(): Promise<NonNullable<Window['Tesseract']>> {
  if (typeof window !== 'undefined' && window.Tesseract) {
    return Promise.resolve(window.Tesseract);
  }
  if (tesseractLoadPromise) {
    return tesseractLoadPromise;
  }

  tesseractLoadPromise = new Promise((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(
      `script[src="${TESSERACT_CDN_URL}"]`
    );
    if (existing) {
      existing.addEventListener('load', () => {
        if (window.Tesseract) resolve(window.Tesseract);
        else reject(new Error('OCR library failed to initialize.'));
      });
      existing.addEventListener('error', () => {
        tesseractLoadPromise = null;
        reject(new Error('Could not load OCR engine. Check your connection.'));
      });
      return;
    }

    const script = document.createElement('script');
    script.src = TESSERACT_CDN_URL;
    script.async = true;
    script.crossOrigin = 'anonymous';
    script.onload = () => {
      if (window.Tesseract) {
        resolve(window.Tesseract);
      } else {
        tesseractLoadPromise = null;
        reject(new Error('OCR library loaded but Tesseract global missing.'));
      }
    };
    script.onerror = () => {
      tesseractLoadPromise = null;
      reject(new Error('Unable to download OCR engine while offline.'));
    };
    document.head.appendChild(script);
  });

  return tesseractLoadPromise;
}

export async function runReceiptOcr(
  imageDataUrl: string,
  onProgress: (progress: number, statusText: string) => void
): Promise<ParsedReceipt> {
  onProgress(6, 'Loading OCR engine...');
  const Tesseract = await loadTesseract();

  onProgress(14, 'Preparing text recognition...');
  const result = await Tesseract.recognize(imageDataUrl, 'eng', {
    logger: (msg) => {
      if (typeof msg.progress === 'number') {
        const mapped = Math.min(96, Math.max(15, Math.round(15 + msg.progress * 80)));
        const status =
          msg.status === 'recognizing text'
            ? 'Reading receipt items & prices...'
            : 'Initializing language model...';
        onProgress(mapped, status);
      }
    },
  });

  onProgress(100, 'Parsing receipt lines...');
  return parseReceiptText(result.data.text || '');
}

const NOISE_PATTERNS: RegExp[] = [
  /\b(tel|phone|mob|mobile|ph|fax|call)\b/i,
  /\b(gstin|gst\s*no|tin|fssai|pan|cin|vat\s*reg|abn|ein|reg\s*no)\b/i,
  /\b(invoice|bill\s*no|receipt\s*no|order\s*#|order\s*id|table\s*no|txn|ref\s*no|auth\s*code)\b/i,
  /\b(visa|mastercard|rupay|upi|gpay|phonepe|paytm|card\s*ending|xxxx|balance|change\s*due|cash\s*tendered)\b/i,
  /\b(thank\s*you|thanks|visit\s*again|welcome|powered\s*by|www\.|http|@)\b/i,
  /\b(date|time|server|cashier|clerk|pos|terminal)\b/i,
  /\b\d{1,2}[/-]\d{1,2}[/-]\d{2,4}\b/, // dates like 11/12/2026
  /\b\d{4}[/-]\d{1,2}[/-]\d{1,2}\b/, // ISO dates
  /\b\d{1,2}:\d{2}(\s*(am|pm))?\b/i, // timestamps
  /\+?\d[\d\s-]{8,}\d/, // long phone/reference numbers
  /\b(road|rd|street|st|ave|avenue|blvd|lane|floor|sector|phase|block|pin|zip)\b/i,
];

const TAX_PATTERN = /\b(tax|gst|cgst|sgst|igst|vat|hst|pst|sales\s*tax|cess)\b/i;
const TIP_PATTERN = /\b(tip|gratuity|service\s*charge|svc\s*chg|serv\s*chg|s\.?\s*charge)\b/i;
const SUBTOTAL_PATTERN = /\b(sub\s*-?\s*total|item\s*total|net\s*amount|food\s*total|net\s*total)\b/i;
const TOTAL_PATTERN = /\b(grand\s*total|total\s*due|amount\s*due|net\s*payable|bill\s*total|total\s*amount|^total)\b/i;
const DISCOUNT_PATTERN = /\b(discount|promo|coupon|savings|less)\b/i;

function detectCurrency(text: string): CurrencyCode | null {
  if (/₹|rs\.?|inr/i.test(text)) return 'INR';
  if (/£|gbp/i.test(text)) return 'GBP';
  if (/€|eur/i.test(text)) return 'EUR';
  if (/\$|usd/i.test(text)) return 'USD';
  return null;
}

function parseNumericToken(raw: string): number | null {
  // Normalize OCR quirks: comma as thousands separator vs decimal comma
  let cleaned = raw.replace(/[₹$€£,\s]/g, '').replace(/[Oo]/g, '0');
  // Fix common European comma decimal like 14,50 when raw had comma and 2 digits after
  const euroDecimalMatch = raw.trim().match(/^([₹$€£\s]*\d+),(\d{2})$/);
  if (euroDecimalMatch) {
    cleaned = `${euroDecimalMatch[1].replace(/[^\d]/g, '')}.${euroDecimalMatch[2]}`;
  }
  const num = Number.parseFloat(cleaned);
  if (!Number.isFinite(num) || num <= 0 || num > 1000000) return null;
  return Math.round(num * 100) / 100;
}

function cleanItemLabel(raw: string): string {
  return raw
    .replace(/[₹$€£]+/g, '')
    .replace(/^[\s\-.*•|]+/, '')
    .replace(/[\s\-.*•|:_]+$/, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

function isLikelyMerchantHeader(line: string): boolean {
  if (line.length < 3 || line.length > 42) return false;
  if (/\d{4,}/.test(line)) return false;
  if (NOISE_PATTERNS.some((p) => p.test(line))) return false;
  if (/^(receipt|tax invoice|cash memo|welcome|order)/i.test(line)) return false;
  return /[a-zA-Z]{3,}/.test(line);
}

/**
 * Extracts item names, prices, subtotal, tax, tip, and grand total from raw OCR text
 * using smart RegEx rules while discarding dates, phone numbers, and store addresses.
 */
export function parseReceiptText(rawText: string): ParsedReceipt {
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 1);

  const detectedCurrency = detectCurrency(rawText);
  let merchantName = '';
  const items: Array<{name: string; price: number}> = [];
  let subtotal: number | null = null;
  let tax = 0;
  let tip = 0;
  let total: number | null = null;

  // Match trailing price like "2x Paneer Tikka 640.00" or "Pasta $14.50" or "Coffee 120"
  const trailingPriceRegex = /^(.*?)[\s.:_-]+([₹$€£]?\s*\d{1,6}(?:[.,]\d{2})?)\s*$/;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];

    // Pick first clean line near top of receipt as merchant name
    if (!merchantName && i < 6 && !trailingPriceRegex.test(line) && isLikelyMerchantHeader(line)) {
      merchantName = cleanItemLabel(line);
      continue;
    }

    // Ignore decorative separator lines
    if (/^[-=_*~.]{3,}$/.test(line)) continue;

    // Check summary keywords BEFORE general noise filtering (e.g., GST line contains "GST" not "GSTIN")
    const priceMatch = line.match(trailingPriceRegex);
    if (!priceMatch) continue;

    const labelPart = priceMatch[1].trim();
    const priceVal = parseNumericToken(priceMatch[2]);
    if (priceVal === null) continue;

    // Skip phone numbers, dates, GSTIN, invoice numbers, street addresses
    if (NOISE_PATTERNS.some((p) => p.test(line))) continue;
    // Skip lines where label is purely numeric (like zip codes or barcodes)
    if (!/[a-zA-Z]{2,}/.test(labelPart)) continue;
    // Skip lines mentioning percentages inside tax/subtotal? No, e.g. "GST (5%) 132.50" is valid!
    if (DISCOUNT_PATTERN.test(labelPart)) continue;

    if (SUBTOTAL_PATTERN.test(labelPart)) {
      subtotal = priceVal;
      continue;
    }
    if (TAX_PATTERN.test(labelPart)) {
      tax = Math.round((tax + priceVal) * 100) / 100;
      continue;
    }
    if (TIP_PATTERN.test(labelPart)) {
      tip = Math.round((tip + priceVal) * 100) / 100;
      continue;
    }
    if (TOTAL_PATTERN.test(labelPart)) {
      total = priceVal;
      continue;
    }

    // Avoid capturing standalone header columns like "QTY ITEM PRICE"
    if (/^(qty|item|description|amount|price|rate)\b/i.test(labelPart)) continue;

    const cleanName = cleanItemLabel(labelPart);
    if (cleanName.length >= 2) {
      items.push({name: cleanName, price: priceVal});
    }
  }

  return {
    merchantName: merchantName || 'Scanned Receipt',
    detectedCurrency,
    items,
    subtotal,
    tax,
    tip,
    total,
    rawText,
  };
}
