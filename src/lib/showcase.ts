// Shared facts about the 3D showcase (pure, safe to import on server, client and in tests).
export const MODEL_KEYS = ['bed', 'sofa', 'dining', 'wardrobe', 'coffee-table', 'stool'] as const;
export type ModelKey = (typeof MODEL_KEYS)[number];

export const MODEL_LABEL: Record<ModelKey, string> = {
  bed: 'Bed',
  sofa: 'Sofa',
  dining: 'Dining set',
  wardrobe: 'Wardrobe',
  'coffee-table': 'Coffee table',
  stool: 'Stool',
};

export const isModelKey = (v: string): v is ModelKey => (MODEL_KEYS as readonly string[]).includes(v);

/** Still image rendered from the model (see scripts/render-assets.mjs). */
export const renderUrl = (m: ModelKey) => `/renders/${m}.webp`;

export const MIN_SHOWCASE = 2;
export const MAX_SHOWCASE = 5;

/** Which built-in model fits a category, used for fallbacks and for category tiles. */
export function modelForCategory(slug: string): ModelKey {
  if (slug.includes('bed')) return 'bed';
  if (slug.includes('sofa')) return 'sofa';
  if (slug.includes('dining')) return 'dining';
  if (slug.includes('wardrobe') || slug.includes('storage')) return 'wardrobe';
  if (slug.includes('chair') || slug.includes('stool')) return 'stool';
  return 'coffee-table';
}
