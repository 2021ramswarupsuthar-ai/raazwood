'use client';
import { useRef, useState } from 'react';
import Link from 'next/link';
import Turnstile from './Turnstile';
import { appendPhotos } from '@/lib/client-image';

type Props = { type: 'CUSTOM' | 'BULK'; productSlug?: string; productType?: string };

export default function EnquiryForm({ type, productSlug = '', productType = '' }: Props) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState('');
  const photos = useRef<HTMLInputElement>(null);
  const bulk = type === 'BULK';

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    setError('');
    if (!form.reportValidity()) return;
    setBusy(true);
    try {
      const fd = new FormData(form);
      await appendPhotos(fd, photos.current);
      const r = await fetch('/api/leads', { method: 'POST', body: fd });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) { setError(d.error ?? 'Could not send your enquiry.'); return; }
      setDone(d.ref ?? 'received');
    } catch {
      setError('Network error. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  if (done) {
    return (
      <div className="card p-8 text-center" role="status">
        <p className="text-xl font-semibold">Thank you, we have your enquiry</p>
        <p className="mt-2 text-ink/70">Reference {done}. Our team will contact you on your mobile number with options and a price.</p>
        <Link href="/shop" className="btn btn-primary mt-6">Continue browsing</Link>
      </div>
    );
  }

  const field = (name: string, label: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <div>
      <label htmlFor={`e-${name}`} className="label">{label}</label>
      <input id={`e-${name}`} name={name} className="field" {...props} />
    </div>
  );

  return (
    <form onSubmit={submit} className="card space-y-8 p-6 sm:p-8" noValidate>
      <input type="hidden" name="type" value={type} />
      <input type="hidden" name="productSlug" value={productSlug} />
      <div className="hidden" aria-hidden="true"><label>Website<input name="website" tabIndex={-1} autoComplete="off" /></label></div>

      <fieldset>
        <legend className="text-lg font-semibold">{bulk ? 'Your requirement' : 'Your piece'}</legend>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          {field('productType', bulk ? 'What do you need?' : 'Type of furniture', { required: true, defaultValue: productType, placeholder: bulk ? 'e.g. 20 beds and side tables' : 'e.g. King bed with storage', maxLength: 80 })}
          {field('quantity', 'Quantity', { type: 'number', min: 1, max: 10000, defaultValue: bulk ? 10 : 1, required: true })}
          {field('dimensions', 'Size / dimensions (optional)', { placeholder: 'e.g. 78 x 72 x 36 in', maxLength: 200 })}
          {field('finish', 'Finish (optional)', { placeholder: 'e.g. Walnut', maxLength: 80 })}
          {field('wood', 'Wood (optional)', { placeholder: 'Sheesham', maxLength: 80 })}
          {field('budget', 'Budget (optional)', { placeholder: 'e.g. ₹40,000', maxLength: 60 })}
          <div className="sm:col-span-2">
            <label htmlFor="e-message" className="label">Anything else we should know?</label>
            <textarea id="e-message" name="message" rows={4} maxLength={1500} className="field" />
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="e-photos" className="label">Reference photos (optional, up to 4)</label>
            <input ref={photos} id="e-photos" name="photos" type="file" accept="image/jpeg,image/png,image/webp" multiple className="field file:mr-3 file:rounded-full file:border-0 file:bg-sand file:px-3 file:py-1.5 file:text-sm" />
          </div>
        </div>
      </fieldset>

      <fieldset>
        <legend className="text-lg font-semibold">How to reach you</legend>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          {field('name', bulk ? 'Name / business' : 'Full name', { required: true, autoComplete: 'name', maxLength: 80 })}
          {field('phone', 'Mobile number', { required: true, inputMode: 'tel', autoComplete: 'tel', placeholder: '10-digit number' })}
          {field('email', 'Email (optional)', { type: 'email', autoComplete: 'email', maxLength: 120 })}
          {field('city', 'City', { autoComplete: 'address-level2', maxLength: 60 })}
          {field('pincode', 'Pincode (optional)', { inputMode: 'numeric', maxLength: 6, autoComplete: 'postal-code' })}
        </div>
      </fieldset>

      <div className="space-y-4">
        <label className="flex items-start gap-3 text-sm">
          <input type="checkbox" name="consent" required className="mt-1 h-4 w-4" />
          <span>I agree that Raazwood may contact me about this enquiry and store these details, as described in the <Link href="/privacy-policy" className="underline">privacy policy</Link>.</span>
        </label>
        <Turnstile />
        {error && <p className="rounded-xl bg-red-50 p-3 text-sm text-red-800" role="alert">{error}</p>}
        <button className="btn btn-primary w-full sm:w-auto" disabled={busy}>{busy ? 'Sending…' : 'Send enquiry'}</button>
      </div>
    </form>
  );
}
