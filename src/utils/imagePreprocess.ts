export interface PreprocessedImage {
  processedDataUrl: string;
  originalDataUrl: string;
  width: number;
  height: number;
}

function readBlobAsDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Failed to read image file.'));
    reader.readAsDataURL(blob);
  });
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Could not decode receipt image.'));
    img.src = src;
  });
}

/**
 * Resizes receipt to optimal OCR width, converts to luminance grayscale,
 * stretches dynamic range, and boosts contrast so faded thermal ink is legible.
 */
export async function preprocessReceiptImage(file: Blob): Promise<PreprocessedImage> {
  const originalDataUrl = await readBlobAsDataUrl(file);
  const img = await loadImage(originalDataUrl);

  const TARGET_MIN_WIDTH = 1000;
  const TARGET_MAX_WIDTH = 1500;
  let targetWidth = img.naturalWidth || img.width;
  let targetHeight = img.naturalHeight || img.height;

  if (targetWidth < TARGET_MIN_WIDTH) {
    const scale = TARGET_MIN_WIDTH / targetWidth;
    targetWidth = Math.round(targetWidth * scale);
    targetHeight = Math.round(targetHeight * scale);
  } else if (targetWidth > TARGET_MAX_WIDTH) {
    const scale = TARGET_MAX_WIDTH / targetWidth;
    targetWidth = Math.round(targetWidth * scale);
    targetHeight = Math.round(targetHeight * scale);
  }

  const canvas = document.createElement('canvas');
  canvas.width = targetWidth;
  canvas.height = targetHeight;
  const ctx = canvas.getContext('2d', {willReadFrequently: true});
  if (!ctx) {
    throw new Error('Canvas 2D context unavailable in this browser.');
  }

  // Draw crisp resized receipt onto offscreen canvas
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, targetWidth, targetHeight);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, 0, 0, targetWidth, targetHeight);

  const imageData = ctx.getImageData(0, 0, targetWidth, targetHeight);
  const data = imageData.data;
  const pixelCount = targetWidth * targetHeight;
  const gray = new Uint8Array(pixelCount);

  // Pass 1: Convert to perceptual luminance grayscale & measure min/max (ignoring outliers)
  const histogram = new Uint32Array(256);
  for (let i = 0, p = 0; i < data.length; i += 4, p++) {
    const lum = Math.round(0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]);
    gray[p] = lum;
    histogram[lum]++;
  }

  // Find 2% low and 98% high luminance percentiles for robust thermal paper normalization
  const lowCutoff = Math.floor(pixelCount * 0.02);
  const highCutoff = Math.floor(pixelCount * 0.98);
  let cumulative = 0;
  let minLum = 0;
  let maxLum = 255;

  for (let i = 0; i < 256; i++) {
    cumulative += histogram[i];
    if (cumulative >= lowCutoff) {
      minLum = i;
      break;
    }
  }
  cumulative = 0;
  for (let i = 0; i < 256; i++) {
    cumulative += histogram[i];
    if (cumulative >= highCutoff) {
      maxLum = i;
      break;
    }
  }

  const range = Math.max(30, maxLum - minLum);
  const contrastFactor = 1.45; // boosts faded ink separation

  // Pass 2: Stretch histogram + apply contrast curve
  for (let i = 0, p = 0; i < data.length; i += 4, p++) {
    let norm = ((gray[p] - minLum) / range) * 255;
    norm = Math.max(0, Math.min(255, norm));

    // Centered contrast boost
    let boosted = (norm - 128) * contrastFactor + 128;
    // Slight paper brightening for clean thermal background
    if (boosted > 200) boosted = 255;
    boosted = Math.max(0, Math.min(255, Math.round(boosted)));

    data[i] = boosted;
    data[i + 1] = boosted;
    data[i + 2] = boosted;
    data[i + 3] = 255;
  }

  ctx.putImageData(imageData, 0, 0);
  const processedDataUrl = canvas.toDataURL('image/png');

  return {
    processedDataUrl,
    originalDataUrl,
    width: targetWidth,
    height: targetHeight,
  };
}

/**
 * Generates a realistic high-resolution thermal receipt PNG Blob on an HTML5 canvas
 * so users can test the full OCR + preprocessing pipeline in one click.
 */
export function generateSampleReceiptBlob(): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const width = 720;
    const height = 1040;
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      reject(new Error('Could not create sample receipt canvas.'));
      return;
    }

    // Subtle thermal paper background
    ctx.fillStyle = '#F6F5F0';
    ctx.fillRect(0, 0, width, height);

    ctx.fillStyle = '#1E293B';
    ctx.textBaseline = 'top';

    const centerText = (text: string, y: number, font: string) => {
      ctx.font = font;
      const w = ctx.measureText(text).width;
      ctx.fillText(text, (width - w) / 2, y);
    };

    const rowText = (left: string, right: string, y: number, font: string) => {
      ctx.font = font;
      ctx.fillText(left, 56, y);
      const rw = ctx.measureText(right).width;
      ctx.fillText(right, width - 56 - rw, y);
    };

    centerText('THE SPICE COURTYARD', 54, 'bold 34px monospace');
    centerText('42 Indiranagar 100ft Rd, Bengaluru', 102, '20px monospace');
    centerText('Tel: +91 80 4123 9876', 132, '20px monospace');
    centerText('Date: 11/12/2026  08:42 PM', 162, '20px monospace');
    centerText('GSTIN: 29ABCDE1234F1Z5', 192, '18px monospace');

    ctx.fillStyle = '#64748B';
    ctx.font = '22px monospace';
    ctx.fillText('-------------------------------------------', 56, 232);

    ctx.fillStyle = '#0F172A';
    const lineFont = '24px monospace';
    const items: Array<[string, string]> = [
      ['2x Paneer Tikka Platter', '640.00'],
      ['1x Butter Chicken Bowl', '420.00'],
      ['3x Garlic Butter Naan', '270.00'],
      ['1x Truffle Mushroom Risotto', '550.00'],
      ['2x Fresh Lime Soda', '240.00'],
      ['1x Cold Brew Tonic', '220.00'],
      ['1x Gulab Jamun Cheesecake', '310.00'],
    ];

    let y = 276;
    for (const [name, price] of items) {
      rowText(name, price, y, lineFont);
      y += 52;
    }

    ctx.fillStyle = '#64748B';
    ctx.font = '22px monospace';
    ctx.fillText('-------------------------------------------', 56, y + 10);

    y += 56;
    ctx.fillStyle = '#1E293B';
    rowText('Subtotal', '2650.00', y, lineFont);
    y += 46;
    rowText('GST (5%)', '132.50', y, lineFont);
    y += 46;
    rowText('Service Charge / Tip', '265.00', y, lineFont);
    y += 54;

    ctx.fillStyle = '#64748B';
    ctx.font = '22px monospace';
    ctx.fillText('===========================================', 56, y);
    y += 38;

    ctx.fillStyle = '#0F172A';
    rowText('GRAND TOTAL', '3047.50', y, 'bold 30px monospace');
    y += 66;

    ctx.fillStyle = '#475569';
    centerText('Thank you for dining with us!', y, '20px monospace');

    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('Failed to generate sample receipt blob.'));
    }, 'image/png');
  });
}

export const SAMPLE_RECEIPT_FALLBACK = {
  merchantName: 'The Spice Courtyard',
  currency: 'INR' as const,
  items: [
    {name: '2x Paneer Tikka Platter', price: 640},
    {name: 'Butter Chicken Bowl', price: 420},
    {name: '3x Garlic Butter Naan', price: 270},
    {name: 'Truffle Mushroom Risotto', price: 550},
    {name: '2x Fresh Lime Soda', price: 240},
    {name: 'Cold Brew Tonic', price: 220},
    {name: 'Gulab Jamun Cheesecake', price: 310},
  ],
  tax: 132.5,
  tip: 265,
};
