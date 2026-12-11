'use client';
import { useState } from 'react';

/** Shown instead of the buy buttons when the chosen size is sold out. Asks for consent, messages once. */
export default function NotifyMe({ productId, name }: { productId: string; name: string }) {
  const [contact, setContact] = useState('');
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    try {
      const r = await fetch('/api/stock-alert', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ productId, contact, consent }) });
      const d = await r.json().catch(() => ({}));
      setMsg(r.ok ? { ok: true, text: `Done. We will message you once when ${name} is back.` } : { ok: false, text: d.error ?? 'Could not save. Please try again.' });
      if (r.ok) setContact('');
    } catch {
      setMsg({ ok: false, text: 'Network error. Please try again.' });
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} noValidate className="mt-5 rounded-xl border border-line bg-white p-4">
      <p className="font-semibold">Sold out. Tell me when it is back.</p>
      <label htmlFor="notify-contact" className="label mt-3">Mobile number or email</label>
      <div className="flex gap-2">
        <input id="notify-contact" value={contact} onChange={(e) => setContact(e.target.value)} autoComplete="tel" maxLength={120} placeholder="98765 43210 or you@example.com" className="field" />
        <button className="btn btn-primary shrink-0" disabled={busy}>{busy ? 'Saving…' : 'Notify me'}</button>
      </div>
      <label className="mt-3 flex items-start gap-2 text-xs text-ink/75">
        <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-0.5" />
        <span>Message me once when this product is back in stock. Nothing else.</span>
      </label>
      <p role="status" className={`mt-2 min-h-5 text-sm ${msg?.ok ? 'text-green-800' : 'text-red-700'}`}>{msg?.text}</p>
    </form>
  );
}
