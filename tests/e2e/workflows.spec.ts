// Customer + admin workflows and server-side checks (API integration). Needs `npm run dev` (OTP codes are only
// returned in development), the seeded data, ADMIN_SEED_EMAIL / ADMIN_SEED_PASSWORD and UPI_VPA (manual UPI mode).
import { test, expect, type APIRequestContext, type Page } from '@playwright/test';

const ADMIN = { email: process.env.ADMIN_SEED_EMAIL ?? '', password: process.env.ADMIN_SEED_PASSWORD ?? '' };

// one project only: these create real rows
test.skip(({ isMobile }) => isMobile, 'data-creating workflows run once');
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => { try { localStorage.setItem('rw_consent_v1', 'essential'); } catch { /* ignore */ } });
});

const randomPhone = () => `9${String(Math.floor(Math.random() * 1e9)).padStart(9, '0')}`;
const tinyPng = async (page: Page) =>
  Buffer.from((await page.evaluate(() => { const c = document.createElement('canvas'); c.width = 900; c.height = 700; const g = c.getContext('2d')!; g.fillStyle = '#8f5a32'; g.fillRect(0, 0, 900, 700); return c.toDataURL('image/png'); })).split(',')[1], 'base64');

async function adminLogin(page: Page) {
  await page.goto('/admin/login');
  await page.getByLabel('Email').fill(ADMIN.email);
  await page.getByLabel('Password').fill(ADMIN.password);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page).toHaveURL(/\/admin$/, { timeout: 30_000 });
}

async function customerLogin(request: APIRequestContext, phone: string) {
  const sent = await (await request.post('/api/auth/otp/request', { data: { phone } })).json();
  expect(sent.devCode, 'development OTP').toBeTruthy();
  const ok = await request.post('/api/auth/otp/verify', { data: { phone, code: sent.devCode } });
  expect(ok.status()).toBe(200);
}

test.describe('access control and validation', () => {
  test('private routes and admin uploads need a session', async ({ request }) => {
    for (const path of ['/admin', '/admin/claims', '/admin/leads', '/admin/store', '/admin/hero', '/admin/attachment/anything', '/admin/export/subscribers']) {
      const r = await request.get(path, { maxRedirects: 0 });
      expect([307, 401], path).toContain(r.status());
    }
    const up = await request.post('/admin/upload', { multipart: { target: 'BANNER', file: { name: 'a.png', mimeType: 'image/png', buffer: Buffer.from('x') } }, maxRedirects: 0 });
    expect([307, 401]).toContain(up.status());
    const claim = await request.post('/api/claims', { multipart: { publicId: 'abcdefghij', type: 'DAMAGE', description: 'something broke badly' } });
    expect(claim.status()).toBe(401);
  });

  test('forms refuse bad input and cross-site posts', async ({ request }) => {
    const base = { type: 'CUSTOM', name: 'Test Person', phone: '9876501234', productType: 'King bed', quantity: '1' };
    expect((await request.post('/api/leads', { multipart: base })).status(), 'no consent').toBe(400);
    expect((await request.post('/api/leads', { multipart: { ...base, consent: 'on', phone: '123' } })).status(), 'bad phone').toBe(400);
    expect((await request.post('/api/leads', { multipart: { ...base, consent: 'on' }, headers: { origin: 'https://evil.example' } })).status()).toBe(403);
    const fake = await request.post('/api/leads', { multipart: { ...base, consent: 'on', photos: { name: 'x.jpg', mimeType: 'image/jpeg', buffer: Buffer.from('not an image') } } });
    expect(fake.status(), 'not an image').toBe(400);
    expect((await request.post('/api/newsletter', { data: { email: 'a@b.co', consent: false } })).status()).toBe(400);
    expect((await request.post('/api/newsletter', { data: { email: `e2e-${Date.now()}@raazwood.test`, consent: true } })).status()).toBe(200);
  });

  test('wrong reference and phone do not reveal an order', async ({ page }) => {
    await page.goto('/track-order');
    await page.getByLabel('Order reference').fill('AAAAAAAAAAAA');
    await page.getByLabel('Mobile number on the order').fill('9876501234');
    await page.getByRole('button', { name: 'Show my order' }).click();
    await expect(page.getByRole('alert').filter({ hasText: 'could not find' })).toBeVisible({ timeout: 30_000 });
  });
});

test('custom enquiry with a photo reaches the admin inbox', async ({ page }) => {
  test.skip(!ADMIN.password, 'set ADMIN_SEED_EMAIL and ADMIN_SEED_PASSWORD');
  const name = `E2E Enquiry ${Date.now()}`;
  await page.goto('/custom-furniture');
  await page.getByLabel('Type of furniture').fill('Study table');
  await page.getByLabel('Reference photos (optional, up to 4)').setInputFiles({ name: 'ref.png', mimeType: 'image/png', buffer: await tinyPng(page) });
  await page.getByLabel('Full name').fill(name);
  await page.getByLabel('Mobile number').fill(randomPhone());
  await page.getByRole('checkbox', { name: /may contact me/ }).check();
  await page.getByRole('button', { name: 'Send enquiry' }).click();
  await expect(page.getByText('we have your enquiry')).toBeVisible({ timeout: 30_000 });

  await adminLogin(page);
  await page.goto('/admin/leads');
  await page.getByRole('row', { name: new RegExp(name) }).getByRole('link', { name: 'Open' }).click();
  const photo = page.getByRole('img', { name: 'Customer photo 1' });
  await expect(photo).toBeVisible({ timeout: 30_000 });
  await page.getByLabel('Status').selectOption('CONTACTED');
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText('Saved.')).toBeVisible({ timeout: 30_000 });
});

test('order, delivery, damage claim and admin decision', async ({ page, browser, baseURL }) => {
  test.skip(!ADMIN.password || !process.env.UPI_VPA, 'needs admin credentials and manual UPI mode');
  test.setTimeout(180_000);
  const phone = randomPhone();

  // customer orders a made-to-order piece and sends the UPI reference
  await page.goto('/product/sample-sheesham-dining-set-6');
  await page.waitForLoadState('networkidle'); // buttons do nothing until the page is interactive
  await expect(page.getByText('Made to order · 15–20 days to make').first()).toBeVisible();
  await page.getByRole('button', { name: 'Buy now' }).first().click();
  await expect(page).toHaveURL(/\/checkout/, { timeout: 30_000 });
  await page.getByLabel('Full name').fill('E2E Claim Customer');
  await page.getByLabel('Mobile number').fill(phone);
  await page.getByLabel('Address', { exact: true }).fill('7 Workflow Road, Jubilee Hills');
  await page.getByLabel('Pincode').fill('500033');
  await page.getByLabel('City').fill('Hyderabad');
  await expect(page.getByText(/Estimated delivery 22-32 days, including making time/)).toBeVisible({ timeout: 20_000 });
  await page.getByRole('button', { name: /Pay .* by UPI/ }).click();
  await expect(page).toHaveURL(/\/order\//, { timeout: 30_000 });
  const orderUrl = new URL(page.url()).pathname;
  await page.getByLabel(/UTR/).fill(String(Date.now()).slice(-12).padStart(12, '7'));
  await page.getByRole('button', { name: 'I have paid' }).click();
  await expect(page.getByText(/checking your payment/i)).toBeVisible({ timeout: 20_000 });

  // a claim is not possible before delivery
  await expect(page.getByRole('link', { name: 'Report a problem' })).toHaveCount(0);

  // admin confirms the payment and moves the order to delivered
  const admin = await (await browser.newContext({ baseURL })).newPage();
  await adminLogin(admin);
  await admin.goto('/admin/orders?utr=1');
  await admin.getByRole('row', { name: new RegExp(phone) }).getByRole('link', { name: 'Open' }).click();
  await admin.getByRole('button', { name: 'Payment received: mark paid' }).click();
  for (const step of ['Mark as processing', 'Mark as shipped', 'Mark as delivered']) {
    await admin.getByRole('button', { name: step }).click({ timeout: 30_000 });
  }
  await expect(admin.getByText('Delivered', { exact: true }).first()).toBeVisible({ timeout: 30_000 });

  // someone else, logged in with another number, cannot claim on this order
  const other = await browser.newContext({ baseURL });
  await customerLogin(other.request, randomPhone());
  const stolen = await other.request.post('/api/claims', { multipart: { publicId: orderUrl.split('/').pop()!, type: 'DAMAGE', description: 'this is not my order at all' } });
  expect(stolen.status()).toBe(404);
  await other.close();

  // the real customer logs in with the order's number and raises a claim with a photo
  await customerLogin(page.context().request, phone);
  await page.goto(`${orderUrl}/claim`);
  await page.getByLabel('Describe the problem').fill('One chair arrived with a cracked leg.');
  await page.getByLabel('Photos (up to 4)').setInputFiles({ name: 'damage.png', mimeType: 'image/png', buffer: await tinyPng(page) });
  await page.getByRole('button', { name: 'Send claim' }).click();
  const status = page.getByRole('status').filter({ hasText: 'has been received' });
  await expect(status).toBeVisible({ timeout: 30_000 });
  const ref = /CL-[0-9A-F]{8}/.exec((await status.textContent())!)![0];

  // admin approves it, and the customer sees the new status
  await admin.goto('/admin/claims');
  await admin.getByRole('row', { name: new RegExp(ref) }).getByRole('link', { name: 'Open' }).click();
  await expect(admin.getByRole('img', { name: 'Customer photo 1' })).toBeVisible({ timeout: 30_000 });
  await admin.getByLabel('Move to').selectOption('APPROVED');
  await admin.getByRole('button', { name: 'Save' }).click();
  await expect(admin.getByText('Saved.')).toBeVisible({ timeout: 30_000 });
  await page.goto(orderUrl);
  await expect(page.getByRole('listitem').filter({ hasText: ref })).toContainText('Approved');
  await admin.context().close();
});

test('admin uploads a product photo and the shop shows it', async ({ page }) => {
  test.skip(!ADMIN.password, 'set ADMIN_SEED_EMAIL and ADMIN_SEED_PASSWORD');
  await adminLogin(page);
  await page.goto('/admin/products');
  await page.getByRole('row', { name: /SAMPLE Wooden Stool/ }).getByRole('link', { name: 'Edit' }).click();
  const photos = page.getByRole('region', { name: /Photos/ });
  await expect(photos.getByRole('img').first()).toBeVisible({ timeout: 30_000 }); // count() does not wait
  await page.waitForLoadState('networkidle');
  const before = await photos.getByRole('img').count();
  await photos.locator('input[type=file]').setInputFiles({ name: 'stool.png', mimeType: 'image/png', buffer: await tinyPng(page) });
  await expect(photos.getByRole('img')).toHaveCount(before + 1, { timeout: 30_000 });
  const src = (await photos.getByRole('img').last().getAttribute('src'))!;
  expect(src).toMatch(/^\/media\//);
  expect((await page.request.get(src)).headers()['content-type']).toBe('image/webp');
  // clean up so the test can run again
  // the upload status list also has list items, so pick the last photo card
  await photos.getByRole('listitem').filter({ has: page.getByRole('button', { name: 'Remove' }) }).last().getByRole('button', { name: 'Remove' }).click();
  await expect(photos.getByRole('img')).toHaveCount(before, { timeout: 30_000 });
});
