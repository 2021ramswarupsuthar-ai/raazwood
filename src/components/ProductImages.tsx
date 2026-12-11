import ImageUploader from './ImageUploader';
import { IMAGE_TYPES, MAX_PRODUCT_IMAGES } from '@/lib/product';
import { moveProductImageAction, removeProductImageAction, saveImageAltAction } from '@/app/admin/manage-actions';

type Meta = { id: string; alt: string; imageType: string };

const TYPE_LABEL: Record<string, string> = { main: 'Main', angle: 'Another angle', detail: 'Close-up detail', dimension: 'Dimension drawing', room: 'In a room' };

/** Admin gallery: upload, reorder (first = main picture), describe and remove. */
export default function ProductImages({ productId, images, meta }: { productId: string; images: string[]; meta: Meta[] }) {
  return (
    <section id="images" className="mt-12 scroll-mt-6" aria-labelledby="img-h">
      <h2 id="img-h">Photos <span className="text-sm font-normal text-ink/65">({images.length}/{MAX_PRODUCT_IMAGES})</span></h2>
      <p className="text-sm text-ink/70">The first picture is the main one; the second appears when shoppers hover a product card. Landscape photos (4:3) look best.</p>
      <ul className="mt-4 grid gap-3 sm:grid-cols-2">
        {images.map((url, n) => {
          const id = /^\/media\/([a-z0-9]+)$/.exec(url)?.[1];
          const m = meta.find((x) => x.id === id);
          return (
            <li key={url} className="card p-3">
              {/* eslint-disable-next-line @next/next/no-img-element -- admin preview */}
              <img src={url} alt={m?.alt || `Photo ${n + 1}`} className="aspect-[4/3] w-full rounded-lg bg-sand object-contain" />
              <p className="mt-2 text-xs text-ink/70">{n === 0 ? 'Main picture' : `Photo ${n + 1}`}{url.startsWith('/renders/') ? ' · illustrative render' : ''}</p>
              {id && (
                <form action={saveImageAltAction.bind(null, productId, id)} className="mt-2 grid gap-2">
                  <input name="alt" defaultValue={m?.alt ?? ''} maxLength={120} placeholder="Describe the picture" aria-label={`Description of photo ${n + 1}`} className="field" />
                  <div className="flex gap-2">
                    <select name="imageType" defaultValue={m?.imageType || 'angle'} className="field" aria-label={`Type of photo ${n + 1}`}>{IMAGE_TYPES.map((t) => <option key={t} value={t}>{TYPE_LABEL[t]}</option>)}</select>
                    <button className="btn btn-ghost">Save</button>
                  </div>
                </form>
              )}
              <div className="mt-2 flex items-center gap-2">
                <form action={moveProductImageAction.bind(null, productId, url, 'up')}><button className="btn btn-ghost !px-3" disabled={n === 0} aria-label={`Move photo ${n + 1} earlier`}>←</button></form>
                <form action={moveProductImageAction.bind(null, productId, url, 'down')}><button className="btn btn-ghost !px-3" disabled={n === images.length - 1} aria-label={`Move photo ${n + 1} later`}>→</button></form>
                <form action={removeProductImageAction.bind(null, productId, url)} className="ml-auto"><button className="text-sm text-red-700 underline">Remove</button></form>
              </div>
            </li>
          );
        })}
      </ul>
      <div className="mt-4"><ImageUploader fields={{ target: 'PRODUCT', productId }} slotsLeft={MAX_PRODUCT_IMAGES - images.length} label="Upload photos" /></div>
    </section>
  );
}
