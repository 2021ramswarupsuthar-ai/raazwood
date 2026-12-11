import type { Metadata } from 'next';
import EnquiryForm from '@/components/EnquiryForm';
import { prisma } from '@/server/db';

export const metadata: Metadata = { title: 'Custom furniture orders', description: 'Ask for solid sheesham furniture in your size and finish. Share dimensions and a reference photo.', alternates: { canonical: '/custom-furniture' } };

export default async function CustomFurniture({ searchParams }: { searchParams: Promise<{ product?: string }> }) {
  const { product } = await searchParams;
  const p = product && /^[a-z0-9-]{1,120}$/.test(product) ? await prisma.product.findFirst({ where: { slug: product, isActive: true, deletedAt: null }, select: { slug: true, name: true } }) : null;
  return (
    <div className="container-x max-w-3xl py-12">
      <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">Custom furniture</h1>
      <p className="mt-3 text-ink/70">Tell us the size, finish and quantity{p ? ` for a piece like ${p.name}` : ''}. We reply with options and a price. Custom pieces are made after you approve the design.</p>
      <div className="mt-8"><EnquiryForm type="CUSTOM" productSlug={p?.slug} productType={p?.name} /></div>
    </div>
  );
}
