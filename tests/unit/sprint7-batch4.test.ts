import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkProductionEnv, findPlaceholders, internalLinks, visibleText } from '../../src/lib/quality.ts';
import { buildMerchantFeed } from '../../src/lib/merchant-feed.ts';
import { firstTime, gaItem, rupees, track } from '../../src/lib/analytics.ts';

test('placeholder scan reads visible text only', () => {
  const html = '<script>const TODO = 1; undefined</script><style>.x{}</style><p>Call +91 00000 00000</p><p>SAMPLE Bed &amp; more</p><!-- lorem ipsum -->';
  assert.deepEqual(findPlaceholders(html).sort(), ['SAMPLE (demo product name)', 'placeholder phone number'].sort());
  assert.deepEqual(findPlaceholders('<p>Solid sheesham bed, ₹37,000</p>'), []);
  assert.match(findPlaceholders('<p>Price: NaN</p>')[0], /NaN/);
  assert.ok(!visibleText('<b>a</b><script>x</script>b').includes('x'));
});

test('internal links keep shop pages and drop admin, files, other sites and fragments', () => {
  const html = `<a href="/shop?sort=new">a</a><a href="/product/bed#reviews">b</a><a href="/admin">c</a><a href="/api/x">d</a>
    <a href="https://other.com/x">e</a><a href="mailto:a@b.c">f</a><a href="/x.pdf">g</a><a href='/blog'>h</a><a href="#top">i</a><a href="tel:1">j</a>`;
  assert.deepEqual(internalLinks(html, 'http://localhost:3000').sort(), ['/blog', '/product/bed', '/shop?sort=new']);
});

test('production env check flags samples and test keys', () => {
  const bad = checkProductionEnv({ NEXT_PUBLIC_SITE_URL: 'http://localhost:3000', ADMIN_JWT_SECRET: 'short', RAZORPAY_KEY_ID: 'rzp_test_abc' });
  const keys = bad.filter((i) => i.level === 'must').map((i) => i.key);
  for (const k of ['NEXT_PUBLIC_SITE_URL', 'ADMIN_JWT_SECRET', 'CRON_SECRET', 'SELLER_GSTIN', 'RAZORPAY_KEY_SECRET', 'RAZORPAY_KEY_ID']) assert.ok(keys.includes(k), k);
  const secret = 'x7Qm2vL9pRt4Zk8Wc3Nb6Yh1Jd5Fg0Sa-ok';
  const good = checkProductionEnv({
    NEXT_PUBLIC_SITE_URL: 'https://www.raazwood.in', DATABASE_URL: 'postgres://x', ADMIN_JWT_SECRET: secret, CUSTOMER_JWT_SECRET: secret + '1', CRON_SECRET: secret + '2',
    SELLER_GSTIN: '08ABCDE1234F1Z5', SELLER_STATE_CODE: '08', NEXT_PUBLIC_PHONE: '+91 98290 12345', NEXT_PUBLIC_WHATSAPP: '919829012345', NEXT_PUBLIC_EMAIL: 'a@raazwood.in', NEXT_PUBLIC_ADDRESS: 'Jodhpur',
    UPI_VPA: 'raazwood@upi',
  });
  assert.deepEqual(good.filter((i) => i.level === 'must'), []);
});

test('merchant feed: one item per variant, sale price, escaping, no photo = skipped', () => {
  const xml = buildMerchantFeed([
    { slug: 'bed', name: 'Bed <King>', description: 'Solid & strong', images: ['/uploads/a.webp', 'https://cdn.x/b.webp'], categoryName: 'Beds', material: 'Sheesham', madeToOrder: false,
      variants: [{ sku: 'B1', label: 'King', pricePaise: 3700000, mrpPaise: 4800000, stock: 2 }, { sku: 'B2', label: 'Queen', pricePaise: 3000000, mrpPaise: 3000000, stock: 0 }] },
    { slug: 'nophoto', name: 'No photo', description: '', images: [], categoryName: 'Beds', material: '', madeToOrder: false, variants: [{ sku: 'N1', label: 'x', pricePaise: 100, mrpPaise: 100, stock: 1 }] },
  ], { name: 'Raazwood', description: 'd' });
  assert.equal((xml.match(/<item>/g) ?? []).length, 2);
  assert.match(xml, /Bed &lt;King&gt; - King/);
  assert.match(xml, /<g:price>48000.00 INR<\/g:price>/);
  assert.match(xml, /<g:sale_price>37000.00 INR<\/g:sale_price>/);
  assert.match(xml, /<g:availability>out_of_stock<\/g:availability>/);
  assert.match(xml, /<g:image_link>http:\/\/localhost:3000\/uploads\/a.webp<\/g:image_link>/);
  assert.ok(!xml.includes('N1'));
});

test('analytics helpers are safe without a browser', () => {
  assert.equal(rupees(3700050), 37000.5);
  assert.deepEqual(gaItem({ variantId: 'v', name: 'Bed', label: 'King', pricePaise: 100, qty: 2 }), { item_id: 'v', item_name: 'Bed', item_variant: 'King', price: 1, quantity: 2 });
  assert.doesNotThrow(() => track('view_item'));
  assert.equal(firstTime('x'), true); // no localStorage here: counts, never throws
});
