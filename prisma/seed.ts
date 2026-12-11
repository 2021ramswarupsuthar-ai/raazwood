// Seeds categories, SAMPLE products and the first admin user.
// SAMPLE products use placeholder prices/photos: replace them from /admin before launch.
// Run: npm run db:seed   (needs DATABASE_URL, ADMIN_SEED_EMAIL, ADMIN_SEED_PASSWORD)
import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

const categories = [
  { slug: 'beds', name: 'Beds', description: 'Solid sheesham wood beds in king, queen and single sizes.', sortOrder: 1 },
  { slug: 'sofas', name: 'Sofas', description: 'Wooden-frame sofa sets for your living room.', sortOrder: 2 },
  { slug: 'dining-sets', name: 'Dining sets', description: 'Dining tables and chairs in solid sheesham wood.', sortOrder: 3 },
  { slug: 'wardrobes', name: 'Wardrobes', description: 'Spacious solid wood wardrobes and storage.', sortOrder: 4 },
  { slug: 'tables', name: 'Tables', description: 'Coffee tables, console tables and study tables.', sortOrder: 5 },
  { slug: 'chairs', name: 'Chairs & stools', description: 'Chairs, stools and benches in sheesham wood.', sortOrder: 6 },
];

type SeedProduct = { slug: string; name: string; cat: string; short: string; dims: string; featured?: boolean; variants: { sku: string; label: string; pack?: number; mrp: number; price: number; stock: number; ship: number }[] };

const products: SeedProduct[] = [
  { slug: 'sample-sheesham-king-bed', name: 'SAMPLE Sheesham King Size Bed', cat: 'beds', short: 'Solid sheesham wood king size bed with headboard.', dims: '82 x 72 x 38 in', featured: true, variants: [{ sku: 'SMP-BED-K', label: 'King (6 x 6.5 ft)', mrp: 55000, price: 42000, stock: 5, ship: 3000 }, { sku: 'SMP-BED-Q', label: 'Queen (5 x 6.5 ft)', mrp: 48000, price: 37000, stock: 5, ship: 3000 }] },
  { slug: 'sample-sheesham-three-seater-sofa', name: 'SAMPLE Three Seater Sofa', cat: 'sofas', short: 'Wooden-frame three seater sofa.', dims: '72 x 30 x 34 in', featured: true, variants: [{ sku: 'SMP-SOFA-3', label: 'Three seater', mrp: 38000, price: 29500, stock: 4, ship: 2500 }] },
  { slug: 'sample-sheesham-dining-set-6', name: 'SAMPLE Six Seater Dining Set', cat: 'dining-sets', short: 'Dining table with six chairs.', dims: 'Table 72 x 36 x 30 in', featured: true, variants: [{ sku: 'SMP-DIN-6', label: 'Table + 6 chairs', mrp: 52000, price: 41000, stock: 3, ship: 4000 }] },
  { slug: 'sample-sheesham-wardrobe', name: 'SAMPLE Three Door Wardrobe', cat: 'wardrobes', short: 'Three door wardrobe with drawers.', dims: '72 x 22 x 78 in', variants: [{ sku: 'SMP-WRD-3', label: 'Three door', mrp: 46000, price: 35500, stock: 3, ship: 3500 }] },
  { slug: 'sample-sheesham-coffee-table', name: 'SAMPLE Coffee Table', cat: 'tables', short: 'Solid wood coffee table.', dims: '42 x 24 x 18 in', featured: true, variants: [{ sku: 'SMP-CT-1', label: 'Single', mrp: 9000, price: 6800, stock: 10, ship: 800 }, { sku: 'SMP-CT-2', label: 'Set of 2', pack: 2, mrp: 17000, price: 12500, stock: 6, ship: 1400 }] },
  { slug: 'sample-sheesham-stool', name: 'SAMPLE Wooden Stool', cat: 'chairs', short: 'Sturdy solid wood stool.', dims: '16 x 16 x 18 in', variants: [{ sku: 'SMP-STL-1', label: 'Single', mrp: 2500, price: 1800, stock: 20, ship: 300 }, { sku: 'SMP-STL-2', label: 'Set of 2', pack: 2, mrp: 4800, price: 3300, stock: 12, ship: 500 }] },
];

// SAMPLE specifications, lead times and option values (README Sprint 6a). Applied only to untouched sample
// products (no images yet), so anything edited in admin is never overwritten. Pictures are illustrative renders.
const SAMPLE_DETAILS = [
  { slug: 'sample-sheesham-king-bed', model: 'bed', room: 'Bedroom', dims: [208, 183, 97], extra: { mattressSize: 'King 72 x 78 in (mattress not included)', isBestseller: true }, sizes: { 'SMP-BED-K': 'King', 'SMP-BED-Q': 'Queen' }, showcase: 0 },
  { slug: 'sample-sheesham-three-seater-sofa', model: 'sofa', room: 'Living', dims: [183, 76, 86], extra: { seats: 3, isBestseller: true, secondaryMaterial: 'Foam cushions with fabric covers' }, sizes: {}, showcase: 1 },
  { slug: 'sample-sheesham-dining-set-6', model: 'dining', room: 'Dining', dims: [183, 91, 76], extra: { seats: 6, isBestseller: true, fulfilmentType: 'MADE_TO_ORDER', productionDaysMin: 15, productionDaysMax: 20 }, sizes: {}, showcase: 2 },
  { slug: 'sample-sheesham-wardrobe', model: 'wardrobe', room: 'Bedroom', dims: [183, 56, 198], extra: { storageType: 'Hanging space and drawers', fulfilmentType: 'MADE_TO_ORDER', productionDaysMin: 20, productionDaysMax: 25 }, sizes: {}, showcase: 3 },
  { slug: 'sample-sheesham-coffee-table', model: 'coffee-table', room: 'Living', dims: [107, 61, 46], extra: { isBestseller: true, storageType: 'Open shelf' }, sizes: {}, showcase: 4 },
  { slug: 'sample-sheesham-stool', model: 'stool', room: 'Living', dims: [41, 41, 46], extra: {}, sizes: {}, showcase: null },
] as const;

async function enrichSamples() {
  const showcaseEmpty = (await prisma.showcaseItem.count()) === 0;
  for (const d of SAMPLE_DETAILS) {
    const p = await prisma.product.findUnique({ where: { slug: d.slug }, include: { variants: true } });
    if (!p) continue;
    if (p.images.length === 0) {
      await prisma.product.update({
        where: { id: p.id },
        data: { images: [`/renders/${d.model}.webp`], room: d.room, lengthCm: d.dims[0], widthCm: d.dims[1], heightCm: d.dims[2], collection: 'SAMPLE Heritage', ...d.extra },
      });
      for (const v of p.variants) {
        const size = (d.sizes as Record<string, string>)[v.sku];
        if (size) await prisma.variant.update({ where: { id: v.id }, data: { size } });
      }
      if (d.slug === 'sample-sheesham-three-seater-sofa') {
        const base = p.variants.find((v) => v.sku === 'SMP-SOFA-3');
        if (base) {
          await prisma.variant.update({ where: { id: base.id }, data: { finish: 'Natural', finishColor: '#9a6335' } });
          await prisma.variant.upsert({
            where: { sku: 'SMP-SOFA-3W' },
            update: {},
            create: { productId: p.id, sku: 'SMP-SOFA-3W', label: 'Three seater, walnut finish', finish: 'Walnut', finishColor: '#5b3720', mrpPaise: base.mrpPaise + 150_000, pricePaise: base.pricePaise + 150_000, stock: 3, shippingPaise: base.shippingPaise },
          });
        }
      }
    }
    if (showcaseEmpty && d.showcase !== null) {
      await prisma.showcaseItem.upsert({ where: { productId: p.id }, update: {}, create: { productId: p.id, model: d.model, media: 'MODEL', sortOrder: d.showcase } });
    }
  }
}

const SAMPLE_POSTS = [
  {
    slug: 'sample-how-to-choose-a-bed-size',
    title: 'SAMPLE: How to choose the right bed size',
    excerpt: 'King, queen or single? A quick guide to bed sizes and room space. Sample article: replace before launch.',
    body: `This is a SAMPLE article created by the seed script. Edit or unpublish it in Admin > Blog before launch.

## Common bed sizes in India
- Single: about 3 x 6.5 ft, for one person or a child's room
- Queen: about 5 x 6.5 ft, the most popular size for couples
- King: about 6 x 6.5 ft, for extra space or a large bedroom

## Leave room to walk around
Keep at least 2 ft of free space on the sides of the bed you use, and check that wardrobe doors and drawers can open fully.

## Measure before you order
Check the dimensions on the product page and measure doors, staircases and lifts so the bed can be carried in.`,
  },
  {
    slug: 'sample-caring-for-sheesham-wood',
    title: 'SAMPLE: Caring for sheesham wood furniture',
    excerpt: 'Simple habits that keep solid wood looking good for years. Sample article: replace before launch.',
    body: `This is a SAMPLE article created by the seed script. Edit or unpublish it in Admin > Blog before launch.

## Everyday care
- Dust with a soft, dry cloth
- Wipe spills straight away
- Use coasters and table mats for hot or wet items

## Sun, heat and moisture
Keep furniture away from direct sunlight, heaters and damp walls. Large changes in humidity can make any solid wood move slightly.

## Polishing
Polish occasionally with a wood polish that suits the finish. Test on a hidden spot first.`,
  },
];

async function main() {
  for (const c of categories) await prisma.category.upsert({ where: { slug: c.slug }, update: {}, create: c });
  const cats = new Map((await prisma.category.findMany()).map((c) => [c.slug, c.id]));

  for (const p of products) {
    const exists = await prisma.product.findUnique({ where: { slug: p.slug } });
    if (exists) continue;
    await prisma.product.create({
      data: {
        slug: p.slug, name: p.name, categoryId: cats.get(p.cat)!, shortDesc: p.short, description: `${p.short}\nSample listing: replace this text, price and photos from the admin panel.`,
        dimensions: p.dims, finish: 'Natural polish', features: ['Solid sheesham wood', 'Sample data'], isFeatured: p.featured ?? false, images: [],
        variants: { create: p.variants.map((v) => ({ sku: v.sku, label: v.label, packQty: v.pack ?? 1, mrpPaise: v.mrp * 100, pricePaise: v.price * 100, stock: v.stock, shippingPaise: v.ship * 100 })) },
      },
    });
  }

  await enrichSamples();

  // SAMPLE coupon so the coupon flow can be tried at checkout. Deactivate or delete it in /admin/coupons before launch.
  await prisma.coupon.upsert({
    where: { code: 'SAMPLE10' },
    update: {},
    create: { code: 'SAMPLE10', description: 'SAMPLE: 10% off up to ₹2,000 on orders above ₹5,000. Remove before launch.', kind: 'PERCENT', value: 10, minOrderPaise: 500_000, maxDiscountPaise: 200_000, isPublic: true },
  });

  // SAMPLE buying guides (README §3.1 blog). Rewrite or unpublish them in /admin/blog before launch.
  for (const post of SAMPLE_POSTS) {
    await prisma.blogPost.upsert({ where: { slug: post.slug }, update: {}, create: { ...post, isPublished: true, publishedAt: new Date() } });
  }

  const email = process.env.ADMIN_SEED_EMAIL?.trim().toLowerCase();
  const password = process.env.ADMIN_SEED_PASSWORD;
  if (email && password) {
    if (password.length < 10) throw new Error('ADMIN_SEED_PASSWORD must be at least 10 characters');
    await prisma.adminUser.upsert({ where: { email }, update: {}, create: { email, passwordHash: await bcrypt.hash(password, 12) } });
    console.log(`Admin user ready: ${email}`);
  } else {
    console.log('Skipped admin user (set ADMIN_SEED_EMAIL and ADMIN_SEED_PASSWORD).');
  }
  console.log('Seed complete.');
}

main().finally(() => prisma.$disconnect());
