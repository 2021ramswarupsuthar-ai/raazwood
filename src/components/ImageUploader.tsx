'use client';
import { useId, useState } from 'react';
import { useRouter } from 'next/navigation';
import { shrinkImage } from '@/lib/client-image';

type Item = { name: string; state: 'working' | 'done' | 'error'; note: string };

/** Admin image upload for banners and product galleries. `fields` are sent with every file. */
export default function ImageUploader({ fields, slotsLeft, label }: { fields: Record<string, string>; slotsLeft: number; label: string }) {
  const [items, setItems] = useState<Item[]>([]);
  const [busy, setBusy] = useState(false);
  const router = useRouter();
  const id = useId();

  async function onPick(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []).slice(0, slotsLeft);
    e.target.value = '';
    if (!files.length) return;
    setBusy(true);
    setItems(files.map((f) => ({ name: f.name, state: 'working', note: 'Resizing…' })));
    for (let n = 0; n < files.length; n++) {
      const set = (state: Item['state'], note: string) => setItems((prev) => prev.map((it, k) => (k === n ? { ...it, state, note } : it)));
      try {
        const blob = await shrinkImage(files[n]);
        set('working', 'Uploading…');
        const fd = new FormData();
        fd.set('file', blob, files[n].name.replace(/\.[^.]+$/, '') + (blob.type === 'image/webp' ? '.webp' : '.jpg'));
        for (const [k, v] of Object.entries(fields)) fd.set(k, v);
        const r = await fetch('/admin/upload', { method: 'POST', body: fd });
        const d = await r.json().catch(() => ({}));
        if (!r.ok) set('error', d.error ?? 'Upload failed.');
        else set('done', `Added (${d.width}×${d.height}, ${d.kb} KB after fitting)`);
      } catch {
        set('error', 'Network error. Please try again.');
      }
    }
    setBusy(false);
    router.refresh();
  }

  return (
    <div>
      <input type="file" accept="image/jpeg,image/png,image/webp" multiple={slotsLeft > 1} className="sr-only" id={id} onChange={onPick} disabled={busy || slotsLeft <= 0} />
      <label htmlFor={id} className={`btn btn-primary cursor-pointer ${busy || slotsLeft <= 0 ? 'pointer-events-none opacity-50' : ''}`}>{busy ? 'Uploading…' : label}</label>
      <p className="mt-2 text-xs text-ink/70">{slotsLeft > 0 ? `JPG, PNG or WebP. You can add ${slotsLeft} more. Photos are shrunk, cleaned and fitted automatically.` : 'The limit is reached. Remove an image to add another.'}</p>
      {items.length > 0 && (
        <ul className="mt-3 space-y-1 text-sm" aria-live="polite">
          {items.map((it, k) => (
            <li key={k} className={it.state === 'error' ? 'text-red-700' : it.state === 'done' ? 'text-green-800' : 'text-ink/70'}><span className="font-medium">{it.name}</span>: {it.note}</li>
          ))}
        </ul>
      )}
    </div>
  );
}
