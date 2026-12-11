import Link from 'next/link';

/** Delivery / returns / warranty / care on the product page. Only states what the store has actually decided. */
export default function InfoAccordion({ finish, warranty, returns, leadNote }: { finish?: string; warranty: string; returns: string; leadNote: string }) {
  const rows: { title: string; body: React.ReactNode; open?: boolean }[] = [
    {
      title: 'Delivery',
      open: true,
      body: <p>{leadNote} Enter your pincode above for the delivery charge and estimated days. Estimates are indicative and can vary with the courier or freight partner. Please check door, stair and lift sizes before ordering large pieces. <Link href="/shipping-policy" className="underline">Shipping policy</Link></p>,
    },
    {
      title: 'Damage and returns',
      body: <p>{returns ? `${returns}. ` : ''}If a piece arrives damaged, photograph it while unpacking and raise a claim from your order page. <Link href="/returns-policy" className="underline">Returns policy</Link></p>,
    },
    {
      title: 'Warranty',
      body: <p>{warranty ? `${warranty}. ` : 'Please ask us about warranty cover before ordering. '}<Link href="/warranty" className="underline">Warranty details</Link></p>,
    },
    {
      title: 'Care',
      body: <p>Dust with a soft dry cloth, wipe spills quickly, keep away from direct sunlight, heat and damp, and use coasters and mats.{finish ? ` Finish: ${finish}.` : ''} <Link href="/care-guide" className="underline">Care guide</Link></p>,
    },
  ];
  return (
    <div className="card divide-y divide-line">
      {rows.map((r) => (
        <details key={r.title} open={r.open} className="group px-5 py-4">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-medium">{r.title}<span className="text-brand-dark transition group-open:rotate-45" aria-hidden="true">+</span></summary>
          <div className="mt-3 text-sm leading-relaxed text-ink/75">{r.body}</div>
        </details>
      ))}
    </div>
  );
}
