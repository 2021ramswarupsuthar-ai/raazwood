// UI quality: layout at phone / tablet / desktop widths, hero not overlapping, accessibility and placeholders.
// Needs a running app with the seeded SAMPLE data.
import AxeBuilder from '@axe-core/playwright';
import { test, expect, type Page } from '@playwright/test';
import { findPlaceholders, visibleText } from '../../src/lib/placeholders.ts';

const SIZES = [
  { name: 'phone', width: 375, height: 812 },
  { name: 'tablet', width: 768, height: 1024 },
  { name: 'desktop', width: 1440, height: 900 },
];

const PAGES = ['/', '/shop', '/c/beds', '/product/sample-sheesham-king-bed', '/cart', '/checkout', '/offers', '/custom-furniture', '/account/login', '/warranty', '/track-order'];

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => { try { localStorage.setItem('rw_consent_v1', 'essential'); } catch { /* ignore */ } });
});

const overflow = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

test.describe('layout', () => {
  test.skip(({ isMobile }) => isMobile, 'viewport sizes are set explicitly below');

  for (const size of SIZES) {
    test(`no sideways scrolling on any key page (${size.name})`, async ({ page }) => {
      await page.setViewportSize(size);
      for (const path of PAGES) {
        await page.goto(path);
        await expect(page.locator('main')).toBeVisible();
        expect(await overflow(page), `${path} at ${size.width}px`).toBeLessThanOrEqual(0);
      }
    });

    test(`hero: headline, product and actions never overlap (${size.name})`, async ({ page }) => {
      await page.setViewportSize(size);
      await page.goto('/');
      const hero = page.getByRole('region', { name: 'Featured furniture' });
      const headline = (await hero.getByRole('heading', { level: 1 }).boundingBox())!;
      const stage = (await hero.locator('canvas').boundingBox())!;
      const action = (await hero.getByRole('link', { name: 'View product' }).boundingBox())!;
      expect(headline.y + headline.height).toBeLessThanOrEqual(stage.y);
      expect(stage.y + stage.height).toBeLessThanOrEqual(action.y);
      // the product is the big thing: at least a third of the screen height and centred
      expect(stage.height).toBeGreaterThanOrEqual(size.height / 3 - 1);
      expect(Math.abs(stage.x + stage.width / 2 - (await page.evaluate(() => document.documentElement.clientWidth)) / 2)).toBeLessThanOrEqual(2);
    });
  }

  test('home page has each section once', async ({ page }) => {
    await page.goto('/');
    for (const name of ['Shop by category', 'Best sellers', 'New launches', 'Best offers', 'Krishana Art Palace', 'What buyers say', 'Custom size, or furnishing a hotel?', 'Buying guides']) {
      await expect(page.getByRole('heading', { level: 2, name, exact: true }), name).toHaveCount(1);
    }
    await expect(page.getByRole('list', { name: 'What you get' })).toHaveCount(1);
  });

  test('headings use the simple font; only the hero headline uses the decorative one', async ({ page }) => {
    await page.goto('/');
    const fonts = await page.evaluate(() => ({
      h1: getComputedStyle(document.querySelector('h1')!).fontFamily,
      h2: [...document.querySelectorAll('h2')].map((h) => getComputedStyle(h).fontFamily),
      body: getComputedStyle(document.body).fontFamily,
    }));
    expect(fonts.h1).toContain('Cormorant');
    for (const f of fonts.h2) expect(f).toBe(fonts.body);
  });
});

test('pause button stops the showcase from changing product', async ({ page }) => {
  await page.goto('/');
  const hero = page.getByRole('region', { name: 'Featured furniture' });
  await hero.getByRole('button', { name: 'Pause animation' }).click();
  const name = await hero.getByRole('listitem').first().getByRole('button').getAttribute('aria-current');
  expect(name).toBe('true');
  await page.waitForTimeout(8000);
  await expect(hero.getByRole('listitem').first().getByRole('button')).toHaveAttribute('aria-current', 'true');
});

test.describe('accessibility (axe, WCAG 2.1 A/AA)', () => {
  for (const path of ['/', '/shop', '/product/sample-sheesham-king-bed', '/cart', '/checkout', '/custom-furniture', '/track-order', '/offers']) {
    test(`no serious violations on ${path}`, async ({ page }) => {
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.goto(path);
      await page.waitForLoadState('networkidle');
      const result = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
      const bad = result.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => `${v.id}: ${v.nodes.slice(0, 3).map((n) => n.target.join(' ')).join(', ')}`);
      expect(bad).toEqual([]);
    });
  }
});

test('no placeholder text on any public page', async ({ request, isMobile }) => {
  test.skip(isMobile, 'server-rendered text is the same on every device');
  test.setTimeout(180_000);
  const xml = await (await request.get('/sitemap.xml')).text();
  const paths = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => new URL(m[1]).pathname);
  const extra = ['/offers', '/warranty', '/payment-policy', '/care-guide', '/grievance', '/custom-furniture', '/bulk-orders', '/track-order', '/cart', '/checkout'];
  const bad: string[] = [];
  for (const path of [...new Set([...paths, ...extra])]) {
    const res = await request.get(path);
    expect(res.status(), path).toBe(200);
    for (const hit of findPlaceholders(visibleText(await res.text()))) bad.push(`${path}: ${hit}`);
  }
  expect(bad).toEqual([]);
});
