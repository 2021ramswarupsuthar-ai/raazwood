import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_HERO, cleanHeroLink, effectiveMode, normalizeHero } from '../../src/lib/hero.ts';

test('hero links: site paths and https only', () => {
  assert.equal(cleanHeroLink('/c/beds'), '/c/beds');
  assert.equal(cleanHeroLink(''), '');
  assert.equal(cleanHeroLink('https://example.com/sale'), 'https://example.com/sale');
  for (const bad of ['javascript:alert(1)', '//evil.com', '/\\evil.com', 'http://example.com', 'ftp://x.com', 'https://u:p@x.com', 'data:text/html,hi']) assert.equal(cleanHeroLink(bad), null, bad);
});

test('settings are always complete and safe, including ones saved by the old hero', () => {
  assert.deepEqual(normalizeHero(undefined), DEFAULT_HERO);
  assert.deepEqual(normalizeHero('junk'), DEFAULT_HERO);
  assert.equal(normalizeHero({ mode: 'TABLE' }).mode, 'SHOWCASE');
  assert.equal(normalizeHero({ mode: 'PRODUCTS' }).mode, 'SHOWCASE');
  const h = normalizeHero({ mode: 'BANNER', headline: '  Diwali sale  ', ctaHref: 'javascript:alert(1)', ctaLabel: 'x'.repeat(100), speedSec: '99' });
  assert.equal(h.mode, 'BANNER');
  assert.equal(h.headline, 'Diwali sale');
  assert.equal(h.ctaHref, DEFAULT_HERO.ctaHref);
  assert.equal(h.ctaLabel.length, 30);
  assert.equal(h.speedSec, DEFAULT_HERO.speedSec);
  assert.equal(normalizeHero({ speedSec: 10 }).speedSec, 10);
});

test('a mode without enough content falls back to the static hero', () => {
  assert.equal(effectiveMode('BANNER', 0, 5), 'STATIC');
  assert.equal(effectiveMode('BANNER', 1, 0), 'BANNER');
  assert.equal(effectiveMode('SHOWCASE', 3, 1), 'STATIC');
  assert.equal(effectiveMode('SHOWCASE', 0, 2), 'SHOWCASE');
});
