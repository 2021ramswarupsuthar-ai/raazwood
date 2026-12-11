import { cookies } from 'next/headers';
import { revalidatePath } from 'next/cache';
import { NextResponse } from 'next/server';
import { prisma } from '@/server/db';
import { ADMIN_COOKIE, verifyAdminToken } from '@/lib/auth-token';
import { ImageError, processUpload } from '@/server/images';
import { MAX_SLIDES, cleanHeroLink } from '@/lib/hero';
import { IMAGE_TYPES, MAX_PRODUCT_IMAGES } from '@/lib/product';
import { audit } from '@/server/audit';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const fail = (error: string, status = 400) => NextResponse.json({ error }, { status });

/**
 * Admin image uploads (multipart).
 *   target=BANNER : file, title?, subtitle?, link?   -> a homepage banner slide
 *   target=PRODUCT: file, productId, alt?, imageType? -> appended to the product's gallery
 */
export async function POST(req: Request) {
  const session = await verifyAdminToken((await cookies()).get(ADMIN_COOKIE)?.value);
  if (!session) return fail('Please log in again.', 401);

  let form: FormData;
  try { form = await req.formData(); } catch { return fail('Could not read the upload.'); }
  const file = form.get('file');
  if (!(file instanceof File)) return fail('Choose an image first.');
  const target = String(form.get('target') ?? '');
  const text = (k: string, max: number) => String(form.get(k) ?? '').trim().slice(0, max);

  try {
    if (target === 'BANNER') {
      const title = text('title', 80);
      const link = cleanHeroLink(text('link', 500));
      if (link === null) return fail('The link must start with / (a page on this site) or https://.');
      if ((await prisma.heroSlide.count({ where: { kind: 'BANNER' } })) >= MAX_SLIDES) return fail(`You can keep up to ${MAX_SLIDES} banners. Delete one first.`);
      const out = await processUpload(Buffer.from(await file.arrayBuffer()));
      const last = await prisma.heroSlide.findFirst({ where: { kind: 'BANNER' }, orderBy: { sortOrder: 'desc' }, select: { sortOrder: true } });
      const slide = await prisma.heroSlide.create({
        data: {
          kind: 'BANNER', title, subtitle: text('subtitle', 160), linkUrl: link || null, sortOrder: (last?.sortOrder ?? 0) + 1,
          image: { create: { large: new Uint8Array(out.large), small: new Uint8Array(out.small), width: out.width, height: out.height, bytes: out.large.length, alt: title } },
        },
        select: { id: true, imageId: true },
      });
      await audit(session.email, 'hero.upload', 'HeroSlide', slide.id, { width: out.width, height: out.height });
      revalidatePath('/');
      return NextResponse.json({ ok: true, ...slide, width: out.width, height: out.height, kb: Math.round(out.large.length / 1024) });
    }

    if (target === 'PRODUCT') {
      const product = await prisma.product.findUnique({ where: { id: text('productId', 50) }, select: { id: true, slug: true, name: true, images: true } });
      if (!product) return fail('Product not found.', 404);
      if (product.images.length >= MAX_PRODUCT_IMAGES) return fail(`A product can have up to ${MAX_PRODUCT_IMAGES} images. Remove one first.`);
      const imageType = (IMAGE_TYPES as readonly string[]).includes(text('imageType', 20)) ? text('imageType', 20) : 'angle';
      const out = await processUpload(Buffer.from(await file.arrayBuffer()));
      const img = await prisma.siteImage.create({
        data: { large: new Uint8Array(out.large), small: new Uint8Array(out.small), width: out.width, height: out.height, bytes: out.large.length, alt: text('alt', 120) || product.name, imageType },
        select: { id: true },
      });
      // push is atomic in Postgres, so two uploads at once do not overwrite each other
      await prisma.product.update({ where: { id: product.id }, data: { images: { push: `/media/${img.id}` } } });
      await audit(session.email, 'product.image.add', 'Product', product.id, { imageId: img.id, imageType });
      revalidatePath('/', 'layout');
      return NextResponse.json({ ok: true, imageId: img.id, width: out.width, height: out.height, kb: Math.round(out.large.length / 1024) });
    }
    return fail('Unknown upload type.');
  } catch (e) {
    if (e instanceof ImageError) return fail(e.message);
    console.error('upload failed', e);
    return fail('Could not process the image. Please try another photo.', 500);
  }
}
