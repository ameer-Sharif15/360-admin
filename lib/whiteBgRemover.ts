'use client';

export interface WhiteBgConvertOptions {
  apiBaseUrl?: string;
  authToken?: string | null;
  maxDimension?: number;
  fileName?: string;
  onProgress?: (label: string, percent: number) => void;
}

export interface WhiteBgConvertResult {
  blob: Blob;
  file: File;
  dataUrl: string;
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Could not decode image in browser'));
    img.src = src;
  });
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      if (typeof reader.result === 'string') resolve(reader.result);
      else reject(new Error('Failed to read image data'));
    };
    reader.onerror = () => reject(new Error('Failed to encode image'));
    reader.readAsDataURL(blob);
  });
}

async function downscaleBlob(blob: Blob, maxDimension: number): Promise<Blob> {
  const objectUrl = URL.createObjectURL(blob);
  try {
    const img = await loadImageElement(objectUrl);
    const { naturalWidth: w, naturalHeight: h } = img;
    if (!w || !h || Math.max(w, h) <= maxDimension) {
      return blob;
    }

    const scale = maxDimension / Math.max(w, h);
    const targetW = Math.max(1, Math.round(w * scale));
    const targetH = Math.max(1, Math.round(h * scale));

    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    if (!ctx) return blob;

    ctx.drawImage(img, 0, 0, targetW, targetH);
    const resized = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((b) => resolve(b), 'image/jpeg', 0.94)
    );
    return resized || blob;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

async function compositeOnPureWhite(transparentPngBlob: Blob): Promise<Blob> {
  const objectUrl = URL.createObjectURL(transparentPngBlob);
  try {
    const img = await loadImageElement(objectUrl);
    const w = img.naturalWidth || img.width;
    const h = img.naturalHeight || img.height;

    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Canvas 2D context is unavailable in this browser');
    }

    // Fill pure studio white (#FFFFFF) then draw the transparent foreground cutout
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(img, 0, 0, w, h);

    const jpegBlob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((b) => resolve(b), 'image/jpeg', 0.94)
    );
    if (!jpegBlob) {
      throw new Error('Failed to export white-background JPEG');
    }
    return jpegBlob;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

async function resolveSourceBlob(
  source: File | Blob | string,
  options?: WhiteBgConvertOptions
): Promise<Blob> {
  if (source instanceof Blob) {
    return source;
  }

  const trimmed = String(source || '').trim();
  if (!trimmed) {
    throw new Error('No source photo provided');
  }

  // Try direct fetch first (works natively for data URLs, blob URLs, and Cloudinary CORS URLs)
  try {
    const directRes = await fetch(trimmed, {
      mode: trimmed.startsWith('http') ? 'cors' : undefined,
    });
    if (directRes.ok) {
      return await directRes.blob();
    }
  } catch {
    // Fall through to backend photo proxy if CORS blocked direct fetch
  }

  if (options?.apiBaseUrl && trimmed.startsWith('https://')) {
    const proxyUrl = `${options.apiBaseUrl}/api/staff/photo-proxy?url=${encodeURIComponent(
      trimmed
    )}`;
    const headers: Record<string, string> = {};
    if (options.authToken) {
      headers.Authorization = `Bearer ${options.authToken}`;
    }
    const proxyRes = await fetch(proxyUrl, { headers });
    if (proxyRes.ok) {
      return await proxyRes.blob();
    }
  }

  throw new Error('Could not download the photo for background removal. Please re-upload the image.');
}

/**
 * Removes the background from a staff portrait locally in the browser using `@imgly/background-removal`
 * (100% free, unlimited, no API key required) and composites the cutout onto a pure-white (#FFFFFF) background.
 */
export async function convertToWhiteBackgroundInBrowser(
  source: File | Blob | string,
  options?: WhiteBgConvertOptions
): Promise<WhiteBgConvertResult> {
  const onProgress = options?.onProgress;
  onProgress?.('Preparing photo...', 5);

  const rawBlob = await resolveSourceBlob(source, options);
  const scaledBlob = await downscaleBlob(rawBlob, options?.maxDimension ?? 1024);

  onProgress?.('Loading background removal AI...', 15);
  const { removeBackground } = await import('@imgly/background-removal');

  const transparentPng = await removeBackground(scaledBlob, {
    model: 'isnet_quint8',
    output: {
      format: 'image/png',
      quality: 0.95,
    },
    progress: (key: string, current: number, total: number) => {
      if (!onProgress) return;
      const ratio = total > 0 ? Math.min(1, Math.max(0, current / total)) : 0;
      if (key.includes('fetch')) {
        const pct = Math.round(15 + ratio * 55);
        onProgress(`Downloading AI model (${Math.round(ratio * 100)}%)...`, pct);
      } else if (key.includes('compute')) {
        const pct = Math.round(70 + ratio * 22);
        onProgress('Removing background...', pct);
      }
    },
  });

  onProgress?.('Applying pure white studio background...', 94);
  const whiteBgBlob = await compositeOnPureWhite(transparentPng);
  const dataUrl = await blobToDataUrl(whiteBgBlob);

  const safeName = (options?.fileName || 'passport_whitebg.jpg').replace(/\.[^.]+$/, '') + '.jpg';
  const file = new File([whiteBgBlob], safeName, { type: 'image/jpeg' });

  onProgress?.('Done!', 100);
  return { blob: whiteBgBlob, file, dataUrl };
}
