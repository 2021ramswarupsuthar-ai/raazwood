import 'server-only';
import sharp, { type OutputInfo } from 'sharp';

export const MAX_UPLOAD_BYTES = 8 * 1024 * 1024;

export class ImageError extends Error {}

const LIMIT = 80_000_000; // pixels: refuse decompression bombs

/**
 * Takes any JPEG / PNG / WebP and makes it site-ready: respects the camera rotation, removes metadata (GPS etc.),
 * limits it to 2000 px (plus a 900 px copy for phones) and re-encodes as WebP. Because the file is fully
 * re-encoded, nothing hidden in the original can ever be served.
 */
export async function processUpload(input: Buffer, opts: { minWidth?: number } = {}) {
  const minWidth = opts.minWidth ?? 800;
  if (input.length === 0) throw new ImageError('The file is empty.');
  if (input.length > MAX_UPLOAD_BYTES) throw new ImageError('The file is larger than 8 MB. Please choose a smaller photo.');
  let format: string | undefined;
  try {
    format = (await sharp(input, { limitInputPixels: LIMIT }).metadata()).format;
  } catch {
    throw new ImageError('This file is not a readable image. Please upload a JPG, PNG or WebP photo.');
  }
  if (!format || !['jpeg', 'png', 'webp'].includes(format)) throw new ImageError('Only JPG, PNG or WebP images are accepted.');
  const base = () => sharp(input, { limitInputPixels: LIMIT }).rotate();
  let large: { data: Buffer; info: OutputInfo };
  try {
    large = await base().resize({ width: 2000, height: 2000, fit: 'inside', withoutEnlargement: true }).webp({ quality: 82 }).toBuffer({ resolveWithObject: true });
  } catch {
    throw new ImageError('This image appears to be damaged. Please try another photo.');
  }
  if (large.info.width < minWidth) throw new ImageError(`The image is too small (${large.info.width}px wide). Please upload one that is at least ${minWidth}px wide so it looks sharp.`);
  const small = await base().resize({ width: 900, withoutEnlargement: true }).webp({ quality: 78 }).toBuffer();
  return { large: large.data, small, width: large.info.width, height: large.info.height };
}

/** Private customer photos (claims, enquiries): up to 4, smaller, never public. */
export async function processAttachments(files: File[], max = 4) {
  if (files.length > max) throw new ImageError(`You can attach up to ${max} photos.`);
  const out: { data: Uint8Array<ArrayBuffer>; width: number; height: number }[] = [];
  for (const f of files) {
    if (f.size === 0) continue;
    const img = await processUpload(Buffer.from(await f.arrayBuffer()), { minWidth: 1 });
    out.push({ data: new Uint8Array(img.large), width: img.width, height: img.height });
  }
  return out;
}
