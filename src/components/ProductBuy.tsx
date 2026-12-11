'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useCart } from './cart';
import NotifyMe from './NotifyMe';
import { formatINR, discountPercent } from '@/lib/money';
import { OPTION_LABEL, bestCouponPrice, optionAxes, pickVariant, type PublicCoupon } from '@/lib/product';

export type BuyVariant = { id: string; sku: string; label: string; packQty: number; pricePaise: number; mrpPaise: number; stock: number; size: string; finish: string; finishColor: string; storage: string; imageUrl: string | null };
export type BuyProduct = { id: string; slug: string; name: string; image: string | null; lead: string };

export default function ProductBuy({ product, variants, coupons = [], onSelect, compact = false }: { product: BuyProduct; variants: BuyVariant[]; coupons?: PublicCoupon[]; onSelect?: (v: BuyVariant) => void; compact?: boolean }) {
  const first = variants.find((v) => v.stock > 0) ?? variants[0];
  const [vid, setVid] = useState(first?.id);
  const [qty, setQty] = useState(1);
  const [added, setAdded] = useState(false);
  const cart = useCart();
  const router = useRouter();
  const v = variants.find((x) => x.id === vid);
  if (!v) return <p>This product is currently unavailable.</p>;
  const off = discountPercent(v.mrpPaise, v.pricePaise);
  const saving = v.mrpPaise - v.pricePaise;
  const out = v.stock < 1;
  const max = Math.min(10, v.stock);
  const axes = optionAxes(variants);
  const coupon = bestCouponPrice(v.pricePaise, coupons);

  const choose = (next: BuyVariant) => { setVid(next.id); setQty(1); onSelect?.(next); };
  const line = { variantId: v.id, name: product.name, label: v.label, pricePaise: v.pricePaise, image: v.imageUrl ?? product.image, slug: product.slug, lead: product.lead };
  const addNow = () => { cart.add(line, qty); setAdded(true); setTimeout(() => setAdded(false), 2200); };
  const buyNow = () => { cart.add(line, qty, { silent: true }); router.push('/checkout'); };
  const option = (selected: boolean, dim: boolean) => `flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border px-3.5 py-2 text-sm transition has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-brand-dark ${selected ? 'border-walnut bg-white ring-1 ring-walnut' : 'border-line bg-white hover:border-ink/40'} ${dim ? 'opacity-55' : ''}`;

  return (
    <div>
      <p className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <span className="text-3xl font-semibold tracking-tight">{formatINR(v.pricePaise)}</span>
        {saving > 0 && <span className="text-lg text-ink/65 line-through"><span className="sr-only">MRP </span>{formatINR(v.mrpPaise)}</span>}
        {off > 0 && <span className="chip bg-green-50 text-green-800">{off}% off</span>}
      </p>
      <p className="mt-1 text-sm text-ink/70">{saving > 0 && <><span className="font-medium text-green-800">You save {formatINR(saving)}</span> · </>}Inclusive of GST</p>
      {coupon && <p className="mt-2 inline-block rounded-lg border border-dashed border-brand-dark/50 px-3 py-1.5 text-sm">Pay <strong>{formatINR(coupon.payPaise)}</strong> with code <strong className="font-mono">{coupon.code}</strong></p>}

      {axes.length > 0
        ? axes.map((axis) => (
          <fieldset key={axis.key} className="mt-6">
            <legend className="label">{OPTION_LABEL[axis.key]}: <span className="font-normal">{v[axis.key]}</span></legend>
            <div className="flex flex-wrap gap-2">
              {axis.values.map((value) => {
                const target = value === v[axis.key] ? v : pickVariant(variants, v, axis.key, value);
                const selected = v[axis.key] === value;
                return (
                  <label key={value} className={option(selected, target.stock < 1)}>
                    <input type="radio" name={axis.key} value={value} checked={selected} onChange={() => choose(target)} className="sr-only" />
                    {axis.key === 'finish' && target.finishColor && <span aria-hidden="true" className="h-6 w-6 shrink-0 rounded-full ring-1 ring-black/15" style={{ background: target.finishColor }} />}
                    <span className="leading-tight"><span className="block font-medium">{value}</span><span className="block text-xs text-ink/70">{formatINR(target.pricePaise)}{target.stock < 1 ? ' · out of stock' : ''}</span></span>
                  </label>
                );
              })}
            </div>
          </fieldset>
        ))
        : variants.length > 1 && (
          <fieldset className="mt-6">
            <legend className="label">Choose size / pack</legend>
            <div className="flex flex-wrap gap-2">
              {variants.map((x) => (
                <label key={x.id} className={option(x.id === vid, x.stock < 1)}>
                  <input type="radio" name="variant" value={x.id} checked={x.id === vid} onChange={() => choose(x)} className="sr-only" />
                  <span className="leading-tight"><span className="block font-medium">{x.label}{x.packQty > 1 ? ` (pack of ${x.packQty})` : ''}</span><span className="block text-xs text-ink/70">{formatINR(x.pricePaise)}</span></span>
                </label>
              ))}
            </div>
          </fieldset>
        )}

      <div className="mt-6 flex flex-wrap items-center gap-3">
        <div className="inline-flex items-center rounded-full border border-line bg-white">
          <button type="button" className="h-11 w-11 text-lg" onClick={() => setQty((q) => Math.max(1, q - 1))} aria-label="Decrease quantity">−</button>
          <span className="w-8 text-center font-semibold" aria-live="polite">{qty}</span>
          <button type="button" className="h-11 w-11 text-lg" onClick={() => setQty((q) => Math.min(max || 1, q + 1))} aria-label="Increase quantity">+</button>
        </div>
        <button type="button" className="btn btn-ghost min-w-36 flex-1" disabled={out} onClick={addNow}>{added ? 'Added ✓' : 'Add to cart'}</button>
        <button type="button" className="btn btn-primary min-w-36 flex-1" disabled={out} onClick={buyNow}>Buy now</button>
      </div>
      <p className="mt-3 text-sm" role="status">
        {out ? <span className="font-semibold text-red-700">Out of stock</span> : v.stock <= 3 ? <span className="font-semibold text-amber-800">Only {v.stock} left</span> : <span className="text-green-800">In stock</span>}
        <span className="text-ink/65"> · {product.lead} · SKU {v.sku}</span>
      </p>
      {out && <NotifyMe productId={product.id} name={product.name} />}

      {/* Mobile bar: price and buy buttons stay in reach. Right padding keeps the chat button free. */}
      {!compact && <div className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-white/95 py-2.5 pl-4 pr-20 backdrop-blur lg:hidden" role="region" aria-label="Quick buy">
        <div className="flex items-center gap-2">
          <div className="min-w-0 flex-1 leading-tight">
            <p className="font-semibold">{formatINR(v.pricePaise)}</p>
            {off > 0 && <p className="truncate text-xs text-green-800">{off}% off</p>}
          </div>
          <button type="button" className="btn btn-ghost !px-4" disabled={out} onClick={addNow}>{added ? '✓' : 'Add'}</button>
          <button type="button" className="btn btn-primary !px-4" disabled={out} onClick={buyNow}>Buy now</button>
        </div>
      </div>}
    </div>
  );
}
