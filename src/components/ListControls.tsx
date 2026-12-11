'use client';
import { useEffect, useState } from 'react';
import { useRouter, useSearchParams, usePathname } from 'next/navigation';

export function SortSelect({ options }: { options: readonly (readonly [string, string])[] }) {
  const router = useRouter();
  const path = usePathname();
  const sp = useSearchParams();
  return (
    <label className="flex items-center gap-2 text-sm">
      <span className="text-ink/70">Sort</span>
      <select
        className="field !w-auto"
        value={sp.get('sort') ?? ''}
        onChange={(e) => {
          const u = new URLSearchParams(sp.toString());
          if (e.target.value) u.set('sort', e.target.value);
          else u.delete('sort');
          u.delete('page');
          router.push(u.size ? `${path}?${u}` : path);
        }}
      >
        {options.map(([v, label]) => <option key={v} value={v}>{label}</option>)}
      </select>
    </label>
  );
}

/** Bottom sheet that holds the filter form on small screens. */
export function FilterSheet({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const sp = useSearchParams();
  useEffect(() => setOpen(false), [sp]);
  useEffect(() => {
    if (!open) return;
    document.body.style.overflow = 'hidden';
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('keydown', key);
    return () => { document.body.style.overflow = ''; document.removeEventListener('keydown', key); };
  }, [open]);
  return (
    <div className="lg:hidden">
      <button type="button" className="btn btn-ghost" onClick={() => setOpen(true)} aria-expanded={open}>Filters</button>
      {open && (
        <div className="fixed inset-0 z-[60]" role="dialog" aria-modal="true" aria-label="Filters">
          <button type="button" className="absolute inset-0 bg-black/40" aria-label="Close filters" onClick={() => setOpen(false)} />
          <div className="sheet-in absolute inset-x-0 bottom-0 max-h-[85dvh] overflow-y-auto rounded-t-3xl bg-bone p-5">
            <div className="mb-4 flex items-center justify-between">
              <p className="text-lg font-semibold">Filters</p>
              <button type="button" className="icon-btn" onClick={() => setOpen(false)} aria-label="Close filters">×</button>
            </div>
            {children}
          </div>
        </div>
      )}
    </div>
  );
}
