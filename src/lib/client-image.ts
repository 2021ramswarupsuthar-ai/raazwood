// Browser-only: shrink big phone photos before upload. The server re-checks and re-encodes everything anyway.
export async function shrinkImage(file: File, maxSide = 2400): Promise<Blob> {
  try {
    const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' });
    const scale = Math.min(1, maxSide / Math.max(bmp.width, bmp.height));
    const w = Math.round(bmp.width * scale);
    const h = Math.round(bmp.height * scale);
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    c.getContext('2d')!.drawImage(bmp, 0, 0, w, h);
    bmp.close();
    const blob = await new Promise<Blob | null>((res) => c.toBlob(res, 'image/webp', 0.9));
    return blob && blob.size < file.size ? blob : file;
  } catch {
    return file; // the browser could not decode it: let the server decide
  }
}

/** Replace the `photos` entries of a form with shrunk copies. */
export async function appendPhotos(fd: FormData, input: HTMLInputElement | null, maxSide = 1600) {
  fd.delete('photos');
  for (const f of Array.from(input?.files ?? []).slice(0, 4)) {
    const blob = await shrinkImage(f, maxSide);
    fd.append('photos', blob, f.name);
  }
}
