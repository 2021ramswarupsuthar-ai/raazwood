// Crawl a running site and fail on broken links, server errors and leftover placeholder text.
//   npm run check:site                       (defaults to http://localhost:3000)
//   BASE_URL=https://www.example.in npm run check:site
import { findPlaceholders, internalLinks } from '../src/lib/quality.ts';

const BASE = (process.env.BASE_URL ?? 'http://localhost:3000').replace(/\/$/, '');
const LIMIT = Number(process.env.CHECK_LIMIT ?? 150);
const origin = new URL(BASE).origin;

async function get(path: string) {
  const res = await fetch(origin + path, { redirect: 'follow', headers: { 'user-agent': 'raazwood-site-check' } });
  const type = res.headers.get('content-type') ?? '';
  return { status: res.status, html: type.includes('html') ? await res.text() : '' };
}

async function main() {
  const queue = ['/', '/shop', '/offers', '/blog', '/customer-stories', '/catalogue', '/privacy-policy'];
  const sm = await fetch(origin + '/sitemap.xml').then((r) => r.text()).catch(() => '');
  for (const m of sm.matchAll(/<loc>([^<]+)<\/loc>/g)) { try { const u = new URL(m[1]); queue.push(u.pathname + u.search); } catch { /* skip */ } }
  const seen = new Set<string>();
  const problems: string[] = [];
  let checked = 0;
  while (queue.length && checked < LIMIT) {
    const path = queue.shift()!;
    if (seen.has(path)) continue;
    seen.add(path);
    checked++;
    try {
      const { status, html } = await get(path);
      if (status >= 400) { problems.push(`${status}  ${path}`); continue; }
      for (const label of findPlaceholders(html)) problems.push(`placeholder (${label})  ${path}`);
      for (const l of internalLinks(html, origin)) if (!seen.has(l)) queue.push(l);
    } catch (e) {
      problems.push(`unreachable  ${path}  ${(e as Error).message}`);
    }
  }
  console.log(`Checked ${checked} pages on ${origin}.`);
  if (problems.length) { console.log(`\n${problems.length} problem(s):\n` + problems.map((p) => '  ' + p).join('\n')); process.exit(1); }
  console.log('No broken links or placeholder text found.');
}
main();
