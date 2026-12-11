// Checks used before going live: leftover placeholder text on pages, broken links, and missing settings.

const PLACEHOLDERS: [RegExp, string][] = [
  [/lorem ipsum/i, 'Lorem ipsum'],
  [/\bTODO\b|\bTBD\b|\bFIXME\b/, 'TODO / TBD'],
  [/\bSAMPLE\b/, 'SAMPLE (demo product name)'],
  [/00000 00000|\+91\s?0{10}/, 'placeholder phone number'],
  [/@example\.(com|org)|your-?(email|domain|name|store)\b|yourdomain/i, 'placeholder email or domain'],
  [/\[(?:your|insert|add)[^\]]*\]/i, 'bracketed [insert ...] text'],
  [/ABCDE1234F|22AAAAA0000A1Z5|27AAAAA0000A1Z5/, 'sample GSTIN or PAN'],
  [/\bundefined\b|\[object Object\]|\bNaN\b/, 'undefined / [object Object] / NaN shown on the page'],
];

/** Visible text only: scripts, styles and JSON-LD are removed first so code is not reported. */
export function visibleText(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>|<noscript[\s\S]*?<\/noscript>|<!--[\s\S]*?-->/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ');
}

export function findPlaceholders(html: string): string[] {
  const t = visibleText(html);
  return PLACEHOLDERS.filter(([re]) => re.test(t)).map(([, label]) => label);
}

/** Same-site links from an HTML page, without fragments, mailto/tel/javascript links, files and admin/api paths. */
export function internalLinks(html: string, origin: string): string[] {
  const out = new Set<string>();
  for (const m of html.matchAll(/<a\s[^>]*?href=(?:"([^"]*)"|'([^']*)')/gi)) {
    const href = (m[1] ?? m[2] ?? '').trim();
    if (!href || /^(mailto:|tel:|javascript:|sms:|whatsapp:|#)/i.test(href)) continue;
    let u: URL;
    try { u = new URL(href, origin); } catch { continue; }
    if (u.origin !== origin) continue;
    if (/^\/(admin|api|_next|account|cart|checkout|order|invoice)(\/|$)/.test(u.pathname)) continue;
    if (/\.(png|jpe?g|webp|svg|gif|ico|pdf|xml|txt|css|js|woff2?)$/i.test(u.pathname)) continue;
    u.hash = '';
    out.add(u.pathname + u.search);
  }
  return [...out];
}

export type EnvIssue = { level: 'must' | 'should'; key: string; why: string };

const SECRET_MIN = 32;

/** What has to be set before real customers use the site. Pass process.env (or any map). */
export function checkProductionEnv(env: Record<string, string | undefined>): EnvIssue[] {
  const issues: EnvIssue[] = [];
  const must = (key: string, why: string) => { if (!env[key]?.trim()) issues.push({ level: 'must', key, why }); };
  const should = (key: string, why: string) => { if (!env[key]?.trim()) issues.push({ level: 'should', key, why }); };

  const site = env.NEXT_PUBLIC_SITE_URL ?? '';
  if (!/^https:\/\/[^/]+$/.test(site) || /localhost|127\.0\.0\.1/.test(site)) issues.push({ level: 'must', key: 'NEXT_PUBLIC_SITE_URL', why: 'must be the live https address with no trailing slash (used in sitemap, invoices, feeds and links in messages)' });
  must('DATABASE_URL', 'database connection');
  for (const k of ['ADMIN_JWT_SECRET', 'CUSTOMER_JWT_SECRET', 'CRON_SECRET']) {
    const v = env[k] ?? '';
    if (v.length < SECRET_MIN || /change|secret-secret|ci-only|example/i.test(v)) issues.push({ level: 'must', key: k, why: `needs a random value of at least ${SECRET_MIN} characters (not the sample one)` });
  }
  if (!/^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/.test(env.SELLER_GSTIN ?? '') || /AAAAA0000A/.test(env.SELLER_GSTIN ?? '')) issues.push({ level: 'must', key: 'SELLER_GSTIN', why: 'the real 15-character GSTIN printed on every tax invoice' });
  must('SELLER_STATE_CODE', 'decides CGST+SGST versus IGST');
  if (!env.NEXT_PUBLIC_PHONE || /00000 00000/.test(env.NEXT_PUBLIC_PHONE)) issues.push({ level: 'must', key: 'NEXT_PUBLIC_PHONE', why: 'real phone number (footer, invoices, offline page)' });
  must('NEXT_PUBLIC_WHATSAPP', 'WhatsApp chat number');
  must('NEXT_PUBLIC_EMAIL', 'contact email');
  must('NEXT_PUBLIC_ADDRESS', 'registered address on invoices');

  if (!env.RAZORPAY_KEY_ID && !env.UPI_VPA) issues.push({ level: 'must', key: 'RAZORPAY_KEY_ID / UPI_VPA', why: 'at least one way to take payment' });
  if (env.RAZORPAY_KEY_ID) {
    must('RAZORPAY_KEY_SECRET', 'needed with the key id');
    must('RAZORPAY_WEBHOOK_SECRET', 'payments are confirmed by webhook');
    if (/^rzp_test_/.test(env.RAZORPAY_KEY_ID)) issues.push({ level: 'must', key: 'RAZORPAY_KEY_ID', why: 'this is a TEST key: no real money will be collected' });
  }
  if (env.ADMIN_SEED_PASSWORD && /ci-password|admin123|password/i.test(env.ADMIN_SEED_PASSWORD)) issues.push({ level: 'must', key: 'ADMIN_SEED_PASSWORD', why: 'sample admin password: change it after the first login and remove it from the environment' });

  should('RESEND_API_KEY', 'order emails are only logged without it');
  should('EMAIL_FROM', 'sender address for order emails');
  should('OWNER_NOTIFY_EMAIL', 'new claims, enquiries and low-stock alerts');
  should('NEXT_PUBLIC_GA_ID', 'analytics (events are sent only after a visitor accepts cookies)');
  should('TURNSTILE_SECRET_KEY', 'spam protection on forms');
  should('WHATSAPP_TOKEN', 'order updates on WhatsApp');
  return issues;
}
