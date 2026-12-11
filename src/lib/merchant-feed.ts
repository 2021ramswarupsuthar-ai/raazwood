// Google Merchant Center product feed (RSS 2.0 with the g: namespace). One item per variant, grouped by product.
import { abs } from './seo.ts';

export type FeedVariant = { sku: string; label: string; pricePaise: number; mrpPaise: number; stock: number };
export type FeedProduct = { slug: string; name: string; description: string; images: string[]; categoryName: string; material: string; madeToOrder: boolean; variants: FeedVariant[] };

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' })[c]!);
const inr = (paise: number) => `${(paise / 100).toFixed(2)} INR`;
const clean = (s: string, max: number) => s.replace(/\s+/g, ' ').trim().slice(0, max);
const imageUrl = (u: string) => (/^https?:\/\//.test(u) ? u : abs(u));

/** Products with no photo are left out: Merchant Center rejects items without a real image. */
export function buildMerchantFeed(products: FeedProduct[], store: { name: string; description: string }): string {
  const items: string[] = [];
  for (const p of products) {
    if (p.images.length === 0) continue;
    for (const v of p.variants) {
      if (v.pricePaise <= 0) continue;
      const title = clean(p.variants.length > 1 ? `${p.name} - ${v.label}` : p.name, 150);
      const onSale = v.mrpPaise > v.pricePaise;
      items.push(`<item>
<g:id>${esc(v.sku)}</g:id>
<g:item_group_id>${esc(p.slug)}</g:item_group_id>
<title>${esc(title)}</title>
<description>${esc(clean(p.description || p.name, 4900))}</description>
<link>${esc(abs(`/product/${p.slug}`))}</link>
<g:image_link>${esc(imageUrl(p.images[0]))}</g:image_link>
${p.images.slice(1, 6).map((u) => `<g:additional_image_link>${esc(imageUrl(u))}</g:additional_image_link>`).join('\n')}
<g:availability>${v.stock > 0 ? 'in_stock' : p.madeToOrder ? 'backorder' : 'out_of_stock'}</g:availability>
<g:price>${inr(onSale ? v.mrpPaise : v.pricePaise)}</g:price>
${onSale ? `<g:sale_price>${inr(v.pricePaise)}</g:sale_price>` : ''}
<g:condition>new</g:condition>
<g:brand>${esc(store.name)}</g:brand>
<g:identifier_exists>no</g:identifier_exists>
<g:google_product_category>Furniture</g:google_product_category>
<g:product_type>${esc(p.categoryName)}</g:product_type>
${p.material ? `<g:material>${esc(clean(p.material, 200))}</g:material>` : ''}
</item>`.replace(/\n{2,}/g, '\n'));
    }
  }
  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:g="http://base.google.com/ns/1.0"><channel>
<title>${esc(store.name)}</title>
<link>${esc(abs('/'))}</link>
<description>${esc(store.description)}</description>
${items.join('\n')}
</channel></rss>
`;
}
