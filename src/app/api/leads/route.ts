import { NextResponse } from 'next/server';
import { prisma } from '@/server/db';
import { leadSchema } from '@/lib/validators';
import { clientIp, jsonError, limiters, tooMany } from '@/server/http';
import { sameOrigin, tooLarge, verifyTurnstile } from '@/server/guard';
import { ImageError, processAttachments } from '@/server/images';
import { notifyOwner } from '@/server/notify';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

/** Custom furniture and bulk enquiries (README §3C.4). Multipart so reference photos can be attached. */
export async function POST(req: Request) {
  if (!sameOrigin(req)) return jsonError('Request refused.', 403);
  if (tooLarge(req)) return jsonError('The photos are too large. Please attach smaller ones.', 413);
  const ip = clientIp(req);
  const rl = limiters.lead.check(ip);
  if (!rl.ok) return tooMany(rl.retryAfterMs);

  let form: FormData;
  try { form = await req.formData(); } catch { return jsonError('Could not read the form.'); }
  // honeypot: people never see or fill this field, simple bots do
  if (String(form.get('website') ?? '')) return NextResponse.json({ ok: true });
  if (!(await verifyTurnstile(String(form.get('cf-turnstile-response') ?? ''), ip))) return jsonError('Please complete the “I am human” check.', 400);

  const fields = Object.fromEntries([...form.entries()].filter(([, v]) => typeof v === 'string'));
  const parsed = leadSchema.safeParse(fields);
  if (!parsed.success) return jsonError(parsed.error.issues[0]?.message ?? 'Please check the form.');
  const d = parsed.data;

  try {
    const photos = await processAttachments(form.getAll('photos').filter((f): f is File => f instanceof File && f.size > 0));
    const { consent, ...data } = d; // consent is recorded as a timestamp below
    void consent;
    const lead = await prisma.lead.create({
      data: {
        ...data,
        phone: d.phone.replace(/\D/g, '').slice(-10),
        email: d.email || null,
        productSlug: d.productSlug || null,
        consentAt: new Date(),
        attachments: { create: photos },
      },
      select: { id: true },
    });
    await notifyOwner(`New ${d.type === 'BULK' ? 'bulk' : 'custom'} enquiry`, `${d.name} · ${d.phone} · ${d.productType} (qty ${d.quantity}). Open Admin > Enquiries.`);
    return NextResponse.json({ ok: true, ref: lead.id.slice(-6).toUpperCase() });
  } catch (e) {
    if (e instanceof ImageError) return jsonError(e.message);
    console.error('lead failed', e);
    return jsonError('Could not send your enquiry. Please try again or message us on WhatsApp.', 500);
  }
}
