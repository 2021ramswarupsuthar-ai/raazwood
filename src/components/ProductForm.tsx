import { PLATFORMS } from '@/lib/marketplaces';

type P = { name?: string; slug?: string; categoryId?: string; shortDesc?: string; description?: string; material?: string; finish?: string; dimensions?: string; hsn?: string; gstRate?: number; seoTitle?: string | null; seoDesc?: string | null; isActive?: boolean; isFeatured?: boolean; images?: string[]; features?: string[]; isBestseller?: boolean; fulfilmentType?: string; productionDaysMin?: number; productionDaysMax?: number; lengthCm?: number | null; widthCm?: number | null; heightCm?: number | null; mattressSize?: string; secondaryMaterial?: string; wood?: string; room?: string; seats?: number | null; storageType?: string; collection?: string; countryOfOrigin?: string };

export default function ProductForm({ action, categories, p = {}, submit, marketplaces = [], faqText = '', others = [], crossSell = [] }: { action: (fd: FormData) => void | Promise<void>; categories: { id: string; name: string }[]; p?: P; submit: string; marketplaces?: { platform: string; url: string }[]; faqText?: string; others?: { id: string; name: string }[]; crossSell?: string[] }) {
  const t = (name: string, label: string, val: string | number | undefined, extra: { required?: boolean; hint?: string; max?: number } = {}) => (
    <div><label className="label" htmlFor={name}>{label}</label><input id={name} name={name} defaultValue={val} required={extra.required} maxLength={extra.max} className="field" />{extra.hint && <p className="mt-1 text-xs text-ink/65">{extra.hint}</p>}</div>
  );
  return (
    <form action={action} className="space-y-5 rounded-2xl bg-white p-6 ring-1 ring-line/70">
      <div className="grid gap-4 sm:grid-cols-2">
        {t('name', 'Product name', p.name, { required: true })}
        {t('slug', 'URL slug', p.slug, { hint: 'Lowercase, hyphens. Leave empty to generate from the name. Changing it later breaks old links.' })}
        <div><label className="label" htmlFor="categoryId">Category</label><select id="categoryId" name="categoryId" defaultValue={p.categoryId} required className="field"><option value="">Select…</option>{categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></div>
        {t('shortDesc', 'Short description (one line)', p.shortDesc, { max: 200 })}
        {t('material', 'Material', p.material ?? 'Solid sheesham wood')}
        {t('finish', 'Finish', p.finish)}
        {t('dimensions', 'Dimensions', p.dimensions, { hint: 'e.g. 78 x 62 x 36 in (L x W x H)' })}
        {t('hsn', 'HSN code', p.hsn ?? '9403', { required: true, hint: 'Confirm with your CA' })}
        {t('gstRate', 'GST rate %', p.gstRate ?? 18, { required: true, hint: 'Confirm with your CA' })}
      </div>
      <fieldset className="rounded-xl border border-line p-4">
        <legend className="px-1 text-sm font-semibold">Lead time</legend>
        <div className="grid gap-4 sm:grid-cols-3">
          <div><label className="label" htmlFor="fulfilmentType">How it is supplied</label><select id="fulfilmentType" name="fulfilmentType" defaultValue={p.fulfilmentType ?? 'READY_TO_SHIP'} className="field"><option value="READY_TO_SHIP">Ready to ship</option><option value="MADE_TO_ORDER">Made to order</option><option value="CUSTOM">Custom made</option></select></div>
          {t('productionDaysMin', 'Days to make (from)', p.productionDaysMin ?? 0, { hint: 'Ignored for ready to ship' })}
          {t('productionDaysMax', 'Days to make (to)', p.productionDaysMax ?? 0)}
        </div>
      </fieldset>
      <fieldset className="rounded-xl border border-line p-4">
        <legend className="px-1 text-sm font-semibold">Specifications and filters</legend>
        <div className="grid gap-4 sm:grid-cols-3">
          {t('lengthCm', 'Length (cm)', p.lengthCm ?? '')}
          {t('widthCm', 'Width (cm)', p.widthCm ?? '')}
          {t('heightCm', 'Height (cm)', p.heightCm ?? '', { hint: 'Inches are calculated for you' })}
          {t('mattressSize', 'Mattress size (beds)', p.mattressSize ?? '', { hint: 'e.g. 72 x 78 in, not included' })}
          {t('wood', 'Wood', p.wood ?? 'Sheesham')}
          {t('secondaryMaterial', 'Secondary material', p.secondaryMaterial ?? '')}
          {t('room', 'Room', p.room ?? '', { hint: 'Bedroom, Living, Dining, Study' })}
          {t('seats', 'Seats', p.seats ?? '', { hint: 'Sofas and dining sets' })}
          {t('storageType', 'Storage', p.storageType ?? '', { hint: 'e.g. Box storage, Drawers' })}
          {t('collection', 'Collection', p.collection ?? '')}
          {t('countryOfOrigin', 'Country of origin', p.countryOfOrigin ?? 'India', { required: true })}
        </div>
      </fieldset>
      <div className="grid gap-4 sm:grid-cols-2">
      </div>
      <div><label className="label" htmlFor="description">Description</label><textarea id="description" name="description" rows={6} defaultValue={p.description} className="field" maxLength={5000} /></div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div><label className="label" htmlFor="features">Key features (one per line)</label><textarea id="features" name="features" rows={5} defaultValue={p.features?.join('\n')} className="field" /></div>
        <div><label className="label" htmlFor="imageLinks">Add image links (optional, one per line)</label><textarea id="imageLinks" name="imageLinks" rows={5} className="field" placeholder="https://res.cloudinary.com/…" /><p className="mt-1 text-xs text-ink/65">Easier: save the product, then upload photos in the Photos section below.</p></div>
        {t('seoTitle', 'SEO title (optional, max 70)', p.seoTitle ?? '', { max: 70 })}
        {t('seoDesc', 'SEO description (optional, max 170)', p.seoDesc ?? '', { max: 170 })}
      </div>
      <fieldset className="rounded-xl border border-line p-4">
        <legend className="px-1 text-sm font-semibold">Questions and matching products</legend>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="faqs">Product FAQ (shown on the product page)</label>
            <textarea id="faqs" name="faqs" rows={8} defaultValue={faqText} maxLength={8000} className="field font-mono text-sm" placeholder={'Q: Does the bed come assembled?\nA: Yes, it arrives ready to use. Only the legs need to be fitted.\n\nQ: Is the mattress included?\nA: No, mattress is sold separately.'} />
            <p className="mt-1 text-xs text-ink/65">Start each question with “Q:” and the answer on the next line. Up to 12. Real answers only, they also appear in Google results.</p>
          </div>
          <div>
            <label className="label" htmlFor="crossSell">Complete the room (up to 8 products)</label>
            <select id="crossSell" name="crossSell" multiple size={8} defaultValue={crossSell} className="field">
              {others.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
            </select>
            <p className="mt-1 text-xs text-ink/65">Hold Ctrl (or Cmd) to pick several. They show as “Complete the room” on this product’s page. Leave empty to show nothing.</p>
          </div>
        </div>
      </fieldset>
      <fieldset className="rounded-xl border border-line p-4">
        <legend className="px-1 text-sm font-semibold">Also sold on other platforms</legend>
        <p className="text-xs text-ink/70">Tick a platform if this product is also sold there and paste its link. Customers see a small “Also available on” row on the product page. Leave unticked if it is not sold there.</p>
        <div className="mt-3 space-y-3">
          {PLATFORMS.map((pl) => {
            const cur = marketplaces.find((m) => m.platform === pl.key);
            return (
              <div key={pl.key} className="grid items-center gap-2 sm:grid-cols-[150px_1fr]">
                <label className="flex items-center gap-2 text-sm font-medium"><input type="checkbox" name={`mp_${pl.key}`} defaultChecked={Boolean(cur)} /> {pl.label}</label>
                <input name={`mpurl_${pl.key}`} defaultValue={cur?.url ?? ''} placeholder={pl.example} maxLength={600} inputMode="url" aria-label={`${pl.label} product link`} className="field" />
              </div>
            );
          })}
        </div>
      </fieldset>
      <div className="flex flex-wrap gap-6 text-sm"><label className="flex items-center gap-2"><input type="checkbox" name="isActive" defaultChecked={p.isActive ?? true} /> Visible on site</label><label className="flex items-center gap-2"><input type="checkbox" name="isFeatured" defaultChecked={p.isFeatured ?? false} /> Show first in lists</label><label className="flex items-center gap-2"><input type="checkbox" name="isBestseller" defaultChecked={p.isBestseller ?? false} /> Best seller (home page)</label></div>
      <button className="btn btn-primary">{submit}</button>
    </form>
  );
}
