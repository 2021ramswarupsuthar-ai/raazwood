export type Faq = { q: string; a: string };

export const MAX_FAQS = 12;

/**
 * Admin writes FAQs as plain text: a line starting "Q:" then the answer on the following lines
 * (optionally starting "A:"). Blank lines between pairs are optional.
 */
export function parseFaqText(text: string): Faq[] {
  const out: Faq[] = [];
  let cur: { q: string; a: string[] } | null = null;
  const push = () => {
    if (cur && cur.q && cur.a.join(' ').trim()) out.push({ q: cur.q.slice(0, 200), a: cur.a.join('\n').trim().slice(0, 1200) });
  };
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    const q = /^q\s*[:.)-]\s*(.+)$/i.exec(line);
    if (q) { push(); cur = { q: q[1].trim(), a: [] }; continue; }
    if (!cur || !line) continue;
    cur.a.push(line.replace(/^a\s*[:.)-]\s*/i, ''));
  }
  push();
  return out.slice(0, MAX_FAQS);
}

export function faqsToText(faqs: Faq[]): string {
  return faqs.map((f) => `Q: ${f.q}\nA: ${f.a}`).join('\n\n');
}

/** Whatever is stored in the Json column, cleaned to a safe list. */
export function readFaqs(value: unknown): Faq[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((x): x is Faq => Boolean(x) && typeof (x as Faq).q === 'string' && typeof (x as Faq).a === 'string' && (x as Faq).q.trim() !== '' && (x as Faq).a.trim() !== '')
    .slice(0, MAX_FAQS);
}
