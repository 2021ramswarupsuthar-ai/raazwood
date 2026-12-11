const ICONS = {
  wood: <path d="M12 3l7 4v8l-7 4-7-4V7l7-4Zm0 8v8M5 7l7 4 7-4" />,
  delivery: <><path d="M3 7h11v9H3zM14 10h4l3 3v3h-7" /><circle cx="7" cy="17.5" r="1.6" /><circle cx="17" cy="17.5" r="1.6" /></>,
  pay: <><rect x="3" y="6" width="18" height="12" rx="2" /><path d="M3 10h18M7 15h4" /></>,
  warranty: <path d="M12 3l7 3v5c0 5-3 8-7 10-4-2-7-5-7-10V6l7-3Zm-3 9 2 2 4-4" />,
  returns: <path d="M4 12a8 8 0 1 0 3-6.2M4 4v4h4" />,
};

export type TrustItem = { icon: keyof typeof ICONS; title: string; text?: string };

export const BASE_TRUST: TrustItem[] = [
  { icon: 'wood', title: 'Solid sheesham wood', text: 'Material listed on every piece' },
  { icon: 'delivery', title: 'Delivery across India', text: 'Charge and days by pincode' },
  { icon: 'pay', title: 'Secure UPI payment', text: 'GST invoice included' },
];

/** Warranty and returns appear only when the owner has actually decided them. */
export function trustItems(lines: { warranty: string; returns: string }): TrustItem[] {
  return [
    ...BASE_TRUST,
    ...(lines.warranty ? [{ icon: 'warranty' as const, title: lines.warranty, text: 'See warranty terms' }] : []),
    ...(lines.returns ? [{ icon: 'returns' as const, title: lines.returns }] : []),
  ];
}

export default function TrustStrip({ items, compact = false }: { items: TrustItem[]; compact?: boolean }) {
  return (
    <ul className={compact ? 'space-y-3' : 'flex flex-col gap-4 sm:flex-row sm:flex-wrap sm:justify-center sm:gap-x-12'} aria-label="What you get">
      {items.map((t) => (
        <li key={t.title} className="flex items-center gap-3">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-sand text-brand-dark">
            <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{ICONS[t.icon]}</svg>
          </span>
          <span className="text-sm leading-tight">
            <span className="block font-semibold">{t.title}</span>
            {t.text && <span className="block text-ink/70">{t.text}</span>}
          </span>
        </li>
      ))}
    </ul>
  );
}
