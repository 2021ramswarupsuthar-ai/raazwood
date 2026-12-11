import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requireAdmin } from '@/server/admin-auth';
import { prisma } from '@/server/db';
import ProductForm from '@/components/ProductForm';
import ProductImages from '@/components/ProductImages';
import { faqsToText, readFaqs } from '@/lib/faq';
import { archiveProductAction, saveVariantAction, updateProductAction } from '../../actions';

type V = { id?: string; sku?: string; label?: string; packQty?: number; mrpPaise?: number; pricePaise?: number; stock?: number; shippingPaise?: number; size?: string; finish?: string; finishColor?: string; storage?: string; weightKg?: number | null; imageUrl?: string | null };

function VariantForm({ productId, v, submit, images }: { productId: string; v?: V; submit: string; images: string[] }) {
  const o = (name: string, label: string, val: string | number | null | undefined, placeholder?: string) => (<div><label className="label" htmlFor={`${name}-${v?.id ?? 'new'}`}>{label}</label><input id={`${name}-${v?.id ?? 'new'}`} name={name} defaultValue={val ?? ''} placeholder={placeholder} className="field" /></div>);
  const n = (name: string, label: string, val: number | string | undefined, step = '1') => (<div><label className="label" htmlFor={`${name}-${v?.id ?? 'new'}`}>{label}</label><input id={`${name}-${v?.id ?? 'new'}`} name={name} defaultValue={val} step={step} type={name === 'sku' || name === 'label' ? 'text' : 'number'} required className="field !py-2" /></div>);
  return (
    <form action={saveVariantAction.bind(null, productId, v?.id ?? null)} className="grid gap-3 rounded-xl border border-line p-4 sm:grid-cols-4">
      {n('sku', 'SKU', v?.sku)}{n('label', 'Label (size / pack)', v?.label)}{n('packQty', 'Pack qty', v?.packQty ?? 1)}{n('stock', 'Stock', v?.stock ?? 0)}
      {n('mrpRupees', 'MRP (₹)', v?.mrpPaise !== undefined ? v.mrpPaise / 100 : undefined, '0.01')}{n('priceRupees', 'Selling price (₹, incl. GST)', v?.pricePaise !== undefined ? v.pricePaise / 100 : undefined, '0.01')}{n('shippingRupees', 'Delivery charge per unit (₹)', v?.shippingPaise !== undefined ? v.shippingPaise / 100 : 0, '0.01')}
      {o('size', 'Size option', v?.size, 'King')}
      {o('finish', 'Finish option', v?.finish, 'Walnut')}
      {o('finishColor', 'Finish swatch colour', v?.finishColor, '#6b3f22')}
      {o('storage', 'Storage option', v?.storage, 'With storage')}
      {o('weightKg', 'Weight (kg)', v?.weightKg)}
      <div><label className="label" htmlFor={`imageUrl-${v?.id ?? 'new'}`}>Picture for this option</label><select id={`imageUrl-${v?.id ?? 'new'}`} name="imageUrl" defaultValue={v?.imageUrl ?? ''} className="field"><option value="">Main gallery</option>{images.map((u, i) => <option key={u} value={u}>Photo {i + 1}</option>)}</select></div>
      <div className="flex items-end sm:col-span-2"><button className="btn btn-primary w-full">{submit}</button></div>
    </form>
  );
}

export default async function EditProduct({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ error?: string; saved?: string }> }) {
  await requireAdmin('MANAGER');
  const { id } = await params;
  const { error, saved } = await searchParams;
  const [p, categories, others, waiting] = await Promise.all([
    prisma.product.findUnique({ where: { id }, include: { variants: { orderBy: { pricePaise: 'asc' } }, marketplaces: true } }),
    prisma.category.findMany({ orderBy: { sortOrder: 'asc' } }),
    prisma.product.findMany({ where: { deletedAt: null, NOT: { id } }, select: { id: true, name: true }, orderBy: { name: 'asc' } }),
    prisma.stockAlert.count({ where: { productId: id, notifiedAt: null } }),
  ]);
  if (!p) notFound();
  const ids = p.images.flatMap((u) => /^\/media\/([a-z0-9]+)$/.exec(u)?.[1] ?? []);
  const meta = await prisma.siteImage.findMany({ where: { id: { in: ids } }, select: { id: true, alt: true, imageType: true } });
  return (
    <div className="max-w-4xl">
      <Link href="/admin/products" className="text-sm text-brand-dark underline">← Products</Link>
      <h1 className="mt-2 font-display text-4xl font-semibold">{p.name}</h1>
      {saved && <p className="mt-4 rounded-lg bg-green-50 p-3 text-sm text-green-800" role="status">Saved.</p>}
      {error && <p className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-800" role="alert">{error}</p>}
      {waiting > 0 && <p className="mt-4 rounded-lg bg-amber-50 p-3 text-sm text-amber-900" role="status">{waiting} {waiting === 1 ? 'person is' : 'people are'} waiting for this product to come back in stock. They are messaged once when you add stock to a sold-out size. <Link href="/admin/alerts" className="underline">See all waiting lists</Link></p>}
      <div className="mt-6"><ProductForm action={updateProductAction.bind(null, p.id)} categories={categories} p={p} submit="Save product" marketplaces={p.marketplaces} faqText={faqsToText(readFaqs(p.faqs))} others={others} crossSell={p.crossSellIds} /></div>
      <ProductImages productId={p.id} images={p.images} meta={meta} />
      <h2 className="mt-12 font-display text-3xl font-semibold">Sizes / packs</h2>
      <p className="text-sm text-ink/70">Each variant has its own price, stock and delivery charge. Use a pack quantity of 2 for “Set of 2” listings.</p>
      <p className="text-sm text-ink/70">Fill Size / Finish / Storage on every variant to show them as selectors, each with its own price.</p>
      <div className="mt-4 space-y-3">{p.variants.map((v) => <VariantForm key={v.id} productId={p.id} v={v} images={p.images} submit="Update" />)}</div>
      <h3 className="mt-8 font-display text-2xl font-semibold">Add a variant</h3>
      <div className="mt-3"><VariantForm productId={p.id} images={p.images} submit="Add variant" /></div>
      <section className="mt-12 rounded-2xl border border-red-200 p-5 text-sm">
        <h2 className="font-display text-2xl font-semibold">{p.deletedAt ? 'Archived' : 'Archive product'}</h2>
        <p className="mt-1 text-ink/70">{p.deletedAt ? `Archived on ${p.deletedAt.toLocaleDateString('en-IN')}. It is hidden from the shop but kept for past orders and invoices.` : 'Removes the product from the shop, search and sitemap. Past orders and invoices keep working. You can restore it later.'}</p>
        <form action={archiveProductAction.bind(null, p.id, !p.deletedAt)} className="mt-3"><button className={`btn ${p.deletedAt ? 'btn-primary' : 'btn-ghost !border-red-700 !text-red-700 hover:!bg-red-700 hover:!text-white'}`}>{p.deletedAt ? 'Restore product' : 'Archive product'}</button></form>
      </section>
    </div>
  );
}
