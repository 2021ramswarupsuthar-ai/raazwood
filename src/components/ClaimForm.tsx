'use client';
import { useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { appendPhotos } from '@/lib/client-image';
import { TICKET_TYPE_LABEL, type TicketType } from '@/lib/support';

export default function ClaimForm({ publicId, types, initialType, cancellationRule = '' }: { publicId: string; types: TicketType[]; initialType?: TicketType; cancellationRule?: string }) {
  const [type, setType] = useState<TicketType>(initialType ?? types[0]);
  const cancel = type === 'CANCELLATION';
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState('');
  const photos = useRef<HTMLInputElement>(null);
  const router = useRouter();

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError('');
    const form = e.currentTarget;
    if (!form.reportValidity()) return;
    setBusy(true);
    try {
      const fd = new FormData(form);
      await appendPhotos(fd, photos.current);
      const r = await fetch('/api/claims', { method: 'POST', body: fd });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) { setError(d.error ?? 'Could not send your claim.'); return; }
      setDone(d.ref);
      router.refresh();
    } catch {
      setError('Network error. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  if (done) return <p className="rounded-xl bg-green-50 p-4 text-green-900" role="status">Your claim <strong>{done}</strong> has been received. You can follow it on your order page.</p>;

  return (
    <form onSubmit={submit} className="card space-y-4 p-6" noValidate>
      <input type="hidden" name="publicId" value={publicId} />
      <div>
        <label htmlFor="c-type" className="label">What happened?</label>
        <select id="c-type" name="type" className="field" required value={type} onChange={(e) => setType(e.target.value as TicketType)}>
          {types.map((t) => <option key={t} value={t}>{TICKET_TYPE_LABEL[t]}</option>)}
        </select>
      </div>
      {cancel && (
        <p className="rounded-xl bg-sand p-4 text-sm text-ink/80">
          Tell us why and we will stop the order if it has not left our workshop or warehouse. We reply to confirm, and the refund follows our refund policy.
          {cancellationRule && <> <strong>Our rule:</strong> {cancellationRule}</>}
        </p>
      )}
      <div>
        <label htmlFor="c-desc" className="label">{cancel ? 'Why do you want to cancel?' : 'Describe the problem'}</label>
        <textarea id="c-desc" name="description" rows={cancel ? 3 : 5} minLength={10} maxLength={2000} required className="field" />
      </div>
      {!cancel && (
        <>
          <div>
            <label htmlFor="c-photos" className="label">Photos (up to 4)</label>
            <input ref={photos} id="c-photos" name="photos" type="file" accept="image/jpeg,image/png,image/webp" multiple className="field file:mr-3 file:rounded-full file:border-0 file:bg-sand file:px-3 file:py-1.5 file:text-sm" />
            <p className="mt-1 text-xs text-ink/70">Photos are private: only our team can see them.</p>
          </div>
          <div>
            <label htmlFor="c-video" className="label">Unboxing video link (optional)</label>
            <input id="c-video" name="videoUrl" type="url" className="field" placeholder="https://…" maxLength={500} />
          </div>
        </>
      )}
      {error && <p className="rounded-xl bg-red-50 p-3 text-sm text-red-800" role="alert">{error}</p>}
      <button className="btn btn-primary" disabled={busy}>{busy ? 'Sending…' : cancel ? 'Request cancellation' : 'Send claim'}</button>
    </form>
  );
}
