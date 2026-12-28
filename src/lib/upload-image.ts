// Shrinks a photo in the browser, then uploads it to /api/admin/upload-image.
// Why: Vercel rejects any upload over 4.5 MB before our code runs, and big photos slow pages down.

const MAX_SIDE = 1600; // longest side in pixels
const QUALITY = 0.85;
const SAFE_BYTES = 4 * 1024 * 1024; // stay under Vercel's 4.5 MB limit
const SMALL_ENOUGH = 500 * 1024; // already small and not too big: leave it alone

function loadImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('This file could not be read as an image. Try a JPG, PNG or WebP.'));
    };
    img.src = url;
  });
}

function toBlob(canvas: HTMLCanvasElement, type: string, quality: number): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob((b) => resolve(b), type, quality));
}

export async function shrinkImage(file: File): Promise<File> {
  // GIFs may be animated: resizing would freeze them, so send as they are.
  if (file.type === 'image/gif') return file;

  const img = await loadImage(file);
  const w = img.naturalWidth;
  const h = img.naturalHeight;
  const scale = Math.min(1, MAX_SIDE / Math.max(w, h));
  if (scale === 1 && file.size <= SMALL_ENOUGH) return file;

  const canvas = document.createElement('canvas');
  canvas.width = Math.round(w * scale);
  canvas.height = Math.round(h * scale);
  const ctx = canvas.getContext('2d');
  if (!ctx) return file;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

  // WebP first (smallest); older browsers fall back to JPEG.
  let blob = await toBlob(canvas, 'image/webp', QUALITY);
  let type = 'image/webp';
  if (!blob || blob.type !== 'image/webp') {
    blob = await toBlob(canvas, 'image/jpeg', QUALITY);
    type = 'image/jpeg';
  }
  if (!blob) return file;
  // Never send a bigger file than the original.
  if (blob.size >= file.size && file.size <= SAFE_BYTES) return file;

  const base = (file.name || 'photo').replace(/\.[^.]+$/, '');
  return new File([blob], `${base}.${type === 'image/webp' ? 'webp' : 'jpg'}`, { type });
}

// Turns a non-JSON server reply (an HTML error page) into a plain message with the real status and page title.
export function describeBadReply(status: number, text: string): string {
  const title = (text.match(/<title[^>]*>([^<]*)<\/title>/i)?.[1] || '').trim();
  const firstLine = text.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 120);
  return `Server replied ${status}${title ? ` — ${title}` : firstLine ? ` — ${firstLine}` : ''}`;
}

// Returns the stored image URL, or throws an Error with a plain message.
export async function uploadAdminImage(file: File, token?: string | null): Promise<string> {
  const small = await shrinkImage(file);
  if (small.size > SAFE_BYTES) {
    throw new Error('This image is still too big after shrinking. Export a smaller copy and try again.');
  }
  const fd = new FormData();
  fd.append('file', small);
  const res = await fetch('/api/admin/upload-image', {
    method: 'POST',
    headers: token ? { Authorization: `Bearer ${token}` } : undefined,
    body: fd,
  });
  const text = await res.text();
  let d: any = {};
  try {
    d = JSON.parse(text);
  } catch {
    if (res.status === 413) throw new Error('This image is too big to upload. Try a smaller copy.');
    if (res.status === 401 || res.status === 403) throw new Error('Your login has expired. Refresh the page and sign in again.');
    throw new Error(`Upload failed. ${describeBadReply(res.status, text)}`);
  }
  if (!res.ok || !d.imageUrl) throw new Error(d.error || 'Upload failed. Try again.');
  if (!/^https:\/\//.test(String(d.imageUrl))) throw new Error('The image could not be stored. Please try again.');
  return d.imageUrl;
}

// Public booking page: shrinks the advertiser's image and uploads it to /api/ads/upload.
export async function uploadAdImage(file: File): Promise<string> {
  const small = await shrinkImage(file);
  if (small.size > SAFE_BYTES) throw new Error('This image is still too big. Please use a smaller copy.');
  const fd = new FormData();
  fd.append('file', small);
  const res = await fetch('/api/ads/upload', { method: 'POST', body: fd });
  const text = await res.text();
  let d: any = {};
  try {
    d = JSON.parse(text);
  } catch {
    throw new Error(`Upload failed. ${describeBadReply(res.status, text)}`);
  }
  if (!res.ok || !d.imageUrl) throw new Error(d.error || 'Upload failed. Please try again.');
  return d.imageUrl;
}
