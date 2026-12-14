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

    // 1. Inspect alpha channel to find the subject's exact bounding box (head top -> torso bottom)
    const probeCanvas = document.createElement('canvas');
    probeCanvas.width = w;
    probeCanvas.height = h;
    const probeCtx = probeCanvas.getContext('2d');
    if (!probeCtx) {
      throw new Error('Canvas 2D context is unavailable in this browser');
    }
    probeCtx.drawImage(img, 0, 0, w, h);

    let minX = w;
    let minY = h;
    let maxX = 0;
    let maxY = 0;
    let foundPixels = false;

    try {
      const { data } = probeCtx.getImageData(0, 0, w, h);
      const step = Math.max(1, Math.floor(Math.max(w, h) / 400));
      for (let y = 0; y < h; y += step) {
        for (let x = 0; x < w; x += step) {
          const alpha = data[(y * w + x) * 4 + 3];
          if (alpha > 25) {
            if (x < minX) minX = x;
            if (x > maxX) maxX = x;
            if (y < minY) minY = y;
            if (y > maxY) maxY = y;
            foundPixels = true;
          }
        }
      }
    } catch {
      foundPixels = false;
    }

    // 2. Render onto a crisp 1:1 studio passport canvas (900x900) with guaranteed ~11% white headroom
    const outSize = 900;
    const canvas = document.createElement('canvas');
    canvas.width = outSize;
    canvas.height = outSize;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Canvas 2D context is unavailable in this browser');
    }

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, outSize, outSize);

    if (foundPixels && maxX > minX && maxY > minY) {
      const subjW = maxX - minX + 1;
      const subjH = maxY - minY + 1;
      const topHeadroom = Math.round(outSize * 0.11); // 11% clean white space above head
      const sidePad = Math.round(outSize * 0.06);
      const availH = outSize - topHeadroom;
      const availW = outSize - sidePad * 2;

      // Fit subject cleanly from topHeadroom down to bottom edge without cutting head or shoulders
      const scale = Math.min(availW / subjW, availH / subjH);
      const drawW = Math.round(subjW * scale);
      const drawH = Math.round(subjH * scale);
      const drawX = Math.round((outSize - drawW) / 2);
      // Anchor torso/shoulders flush at the bottom when shorter, or right at topHeadroom
      const drawY = Math.max(topHeadroom, outSize - drawH);

      ctx.drawImage(
        img,
        minX,
        minY,
        subjW,
        subjH,
        drawX,
        drawY,
        drawW,
        drawH
      );
    } else {
      // Fallback: preserve full image with 10% top headroom on pure white
      const topHeadroom = Math.round(outSize * 0.10);
      const availH = outSize - topHeadroom;
      const scale = Math.min(outSize / w, availH / h);
      const drawW = Math.round(w * scale);
      const drawH = Math.round(h * scale);
      const drawX = Math.round((outSize - drawW) / 2);
      const drawY = outSize - drawH;
      ctx.drawImage(img, drawX, drawY, drawW, drawH);
    }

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
