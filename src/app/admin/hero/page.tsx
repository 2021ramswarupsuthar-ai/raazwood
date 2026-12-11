import Link from 'next/link';
import { requireAdmin } from '@/server/admin-auth';
import { prisma } from '@/server/db';
import { getHeroSettings } from '@/server/hero';
import { HERO_MODES, MAX_SLIDES, effectiveMode } from '@/lib/hero';
import { MAX_SHOWCASE, MIN_SHOWCASE, MODEL_KEYS, MODEL_LABEL, modelForCategory } from '@/lib/showcase';
import { Field, Flash } from '@/components/AdminUi';
import ImageUploader from '@/components/ImageUploader';
import { deleteSlideAction, moveSlideAction, saveHeroSettingsAction, saveShowcaseAction, updateSlideAction } from '../manage-actions';

export default async function HeroAdmin({ searchParams }: { searchParams: Promise<{ error?: string; saved?: string }> }) {
  await requireAdmin('MANAGER');
  const { error, saved } = await searchParams;
  const [settings, banners, showcase, products] = await Promise.all([
    getHeroSettings(),
    prisma.heroSlide.findMany({ where: { kind: 'BANNER' }, orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }], select: { id: true, imageId: true, title: true, subtitle: true, linkUrl: true, isActive: true, image: { select: { width: true, height: true, bytes: true } } } }),
    prisma.showcaseItem.findMany({ orderBy: { sortOrder: 'asc' }, include: { product: { select: { isActive: true, deletedAt: true } } } }),
    prisma.product.findMany({ where: { deletedAt: null, isActive: true }, orderBy: { name: 'asc' }, select: { id: true, name: true, images: true, category: { select: { slug: true } } } }),
  ]);
  const visibleShowcase = showcase.filter((s) => s.product.isActive && !s.product.deletedAt).length;
  const live = effectiveMode(settings.mode, banners.filter((b) => b.isActive).length, visibleShowcase);

  return (
    <div className="max-w-4xl">
      <h1>Homepage hero</h1>
      <p className="mt-1 text-sm text-ink/70">Choose what visitors see first. <Link href="/" target="_blank" className="underline">Preview the homepage</Link> (open it on your phone too).</p>
      <Flash saved={saved} error={error} />
      {live === 'STATIC' && <p className="mt-4 rounded-lg bg-amber-50 p-3 text-sm text-amber-900" role="status">The chosen mode has nothing to show yet, so visitors see a simple headline with one picture. {settings.mode === 'BANNER' ? 'Upload a banner and tick “Show”.' : `Choose at least ${MIN_SHOWCASE} products below.`}</p>}

      <form action={saveHeroSettingsAction} className="card mt-6 space-y-5 p-6">
        <fieldset>
          <legend className="text-sm font-semibold">Mode</legend>
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            {HERO_MODES.map((m) => (
              <label key={m.key} className={`flex cursor-pointer gap-3 rounded-xl border p-3 text-sm ${settings.mode === m.key ? 'border-brand-dark bg-bone' : 'border-line'}`}>
                <input type="radio" name="mode" value={m.key} defaultChecked={settings.mode === m.key} className="mt-1" />
                <span><span className="block font-semibold">{m.label}</span><span className="block text-ink/65">{m.help}</span></span>
              </label>
            ))}
          </div>
        </fieldset>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field name="headline" label="Headline" value={settings.headline} max={80} hint="Keep it short: it is set in the large decorative type." />
          <Field name="subline" label="Line under the headline" value={settings.subline} max={180} />
          <Field name="ctaLabel" label="Button text (banners)" value={settings.ctaLabel} max={30} />
          <Field name="ctaHref" label="Button link (banners without their own link)" value={settings.ctaHref} max={500} />
          <Field name="speedSec" label="Seconds per product or banner (4-15)" type="number" value={settings.speedSec} />
        </div>
        <button className="btn btn-primary">Save hero settings</button>
      </form>

      <section className="mt-10" aria-labelledby="s-h">
        <h2 id="s-h">3D showcase products <span className="text-sm font-normal text-ink/65">({showcase.length}/{MAX_SHOWCASE})</span></h2>
        <p className="mt-1 text-sm text-ink/70">Rows are shown in this order. “3D model” turns a model that matches the type; “Product photo” shows the product&apos;s first image instead (use it once you have real photos).</p>
        <form action={saveShowcaseAction} className="card mt-4 space-y-3 p-5">
          {Array.from({ length: MAX_SHOWCASE }, (_, n) => {
            const cur = showcase[n];
            const p = products.find((x) => x.id === cur?.productId);
            return (
              <div key={`${n}-${cur?.productId ?? 'none'}`} className="grid gap-2 sm:grid-cols-[24px_1fr_160px_160px] sm:items-center">
                <span className="text-sm text-ink/65">{n + 1}</span>
                <select name={`product_${n}`} defaultValue={cur?.productId ?? ''} className="field" aria-label={`Showcase product ${n + 1}`}>
                  <option value="">(empty)</option>
                  {products.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
                </select>
                <select name={`media_${n}`} defaultValue={cur?.media ?? 'MODEL'} className="field" aria-label={`Showcase ${n + 1} picture type`}>
                  <option value="MODEL">3D model</option>
                  <option value="PHOTO">Product photo</option>
                </select>
                <select name={`model_${n}`} defaultValue={cur?.model ?? (p ? modelForCategory(p.category.slug) : 'bed')} className="field" aria-label={`Showcase ${n + 1} model`}>
                  {MODEL_KEYS.map((m) => <option key={m} value={m}>{MODEL_LABEL[m]}</option>)}
                </select>
              </div>
            );
          })}
          <button className="btn btn-primary">Save showcase</button>
        </form>
      </section>

      <section className="mt-10" aria-labelledby="b-h">
        <h2 id="b-h">Banners <span className="text-sm font-normal text-ink/65">({banners.length}/{MAX_SLIDES})</span></h2>
        <p className="mt-1 text-sm text-ink/70">Best shape: wide, about 1920×840. On phones the sides are cropped, so keep the subject in the middle. The heading and button appear under the picture, never on it.</p>
        {banners.length === 0 && <p className="mt-3 text-sm text-ink/70">No banners yet.</p>}
        <ul className="mt-4 space-y-4">
          {banners.map((s, n) => (
            <li key={s.id} className="card p-4">
              <div className="grid gap-4 sm:grid-cols-[220px_1fr]">
                <div>
                  {/* eslint-disable-next-line @next/next/no-img-element -- admin preview of an uploaded image */}
                  <img src={`/media/${s.imageId}?s=sm`} alt={s.title || 'Banner'} className={`aspect-[16/9] w-full rounded-lg object-cover ring-1 ring-line ${s.isActive ? '' : 'opacity-50 grayscale'}`} />
                  <p className="mt-1 text-xs text-ink/65">{s.image.width}×{s.image.height} · {Math.round(s.image.bytes / 1024)} KB · {s.isActive ? 'showing' : 'hidden'}</p>
                  <div className="mt-2 flex gap-2">
                    <form action={moveSlideAction.bind(null, s.id, 'up')}><button className="btn btn-ghost !px-3" disabled={n === 0} aria-label="Move earlier">↑</button></form>
                    <form action={moveSlideAction.bind(null, s.id, 'down')}><button className="btn btn-ghost !px-3" disabled={n === banners.length - 1} aria-label="Move later">↓</button></form>
                  </div>
                </div>
                <form action={updateSlideAction.bind(null, s.id)} className="space-y-3">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Field name="title" label="Heading" value={s.title} max={80} />
                    <Field name="subtitle" label="Sub text (optional)" value={s.subtitle} max={160} />
                  </div>
                  <Field name="link" label="Link (optional)" value={s.linkUrl ?? ''} max={500} placeholder="/c/beds or https://…" />
                  <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="isActive" defaultChecked={s.isActive} /> Show this banner</label>
                  <button className="btn btn-primary">Save</button>
                </form>
              </div>
              <form action={deleteSlideAction.bind(null, s.id)} className="mt-3 border-t border-line pt-3"><button className="text-sm text-red-700 underline">Delete this banner</button></form>
            </li>
          ))}
        </ul>
        <div className="mt-4"><ImageUploader fields={{ target: 'BANNER' }} slotsLeft={MAX_SLIDES - banners.length} label="Upload banner" /></div>
      </section>
    </div>
  );
}
