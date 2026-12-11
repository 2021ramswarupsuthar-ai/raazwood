import { prisma } from '@/server/db';
import { buildMerchantFeed } from '@/lib/merchant-feed';
import { STORE } from '@/config/store';

export const revalidate = 3600;

/** Add this address in Google Merchant Center > Products > Feeds (scheduled fetch). Public by design: it holds only what the shop page shows. */
export async function GET() {
  const products = await prisma.product.findMany({
    where: { isActive: true, deletedAt: null },
    include: { category: { select: { name: true } }, variants: { orderBy: { pricePaise: 'asc' }, select: { sku: true, label: true, pricePaise: true, mrpPaise: true, stock: true } } },
    orderBy: { createdAt: 'desc' },
    take: 5000,
  });
  const xml = buildMerchantFeed(
    products.map((p) => ({ slug: p.slug, name: p.name, description: p.description || p.shortDesc, images: p.images, categoryName: p.category.name, material: p.material, madeToOrder: p.fulfilmentType !== 'READY_TO_SHIP', variants: p.variants })),
    { name: STORE.name, description: 'Solid sheesham wood furniture, delivered across India.' },
  );
  return new Response(xml, { headers: { 'Content-Type': 'application/xml; charset=utf-8', 'Cache-Control': 'public, s-maxage=3600, stale-while-revalidate=86400' } });
}
