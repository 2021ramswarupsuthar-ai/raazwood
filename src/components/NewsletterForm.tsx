'use client';
import { useState } from 'react';

export default function NewsletterForm() {
  const [email, setEmail] = useState('');
  const [consent, setConsent] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    try {
      const r = await fetch('/api/newsletter', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, consent }) });
      const d = await r.json();
      setMsg(r.ok ? { ok: true, text: 'Thank you. You are on the list.' } : { ok: false, text: d.error ?? 'Could not subscribe.' });
      if (r.ok) setEmail('');
    } catch {
      setMsg({ ok: false, text: 'Network error. Please try again.' });
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="w-full max-w-md" noValidate>
      <div className="flex gap-2">
        <label htmlFor="nl-email" className="sr-only">Email address</label>
        <input id="nl-email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" autoComplete="email" className="field !border-white/15 !bg-white/10 text-white placeholder:text-bone/50" />
        <button className="btn btn-light shrink-0" disabled={busy}>Subscribe</button>
      </div>
      <label className="mt-3 flex items-start gap-2 text-xs text-bone/70">
        <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-0.5" />
        <span>Send me new designs and offers by email. I can unsubscribe at any time.</span>
      </label>
      <p role="status" className={`mt-2 min-h-5 text-sm ${msg?.ok ? 'text-brand-light' : 'text-red-300'}`}>{msg?.text}</p>
    </form>
  );
}
