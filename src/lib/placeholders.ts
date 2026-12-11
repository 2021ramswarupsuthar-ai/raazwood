// "No placeholder text in production" (README §3C.8). Used by the e2e scan of rendered pages.

const RULES: { name: string; pattern: RegExp }[] = [
  { name: 'lorem ipsum', pattern: /lorem ipsum/i },
  { name: 'square-bracket blank', pattern: /\[(?:X\b|Add\b|Name\b|Describe\b|State\b|List\b|Your\b|Insert\b|placeholder\b|all states)[^\]\n]{0,160}\]/i },
  { name: 'template company name', pattern: /\b(MyCompany|YourCompany|Company Name)\b/ },
  { name: 'empty template block', pattern: /Dynamic Snippet|\{\{[^}]*\}\}/ },
  { name: 'unfinished marker', pattern: /\b(TODO|TBD|FIXME)\b/ },
  { name: 'dummy phone number', pattern: /\+?91[\s-]?00000[\s-]?00000/ },
  { name: 'dummy email domain', pattern: /@[a-z0-9.-]+\.example\b/i },
];

/** Visible text of an HTML page: scripts, styles and tags removed. */
export function visibleText(html: string): string {
  return html
    .replace(/<(script|style|template)[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&#x27;|&#39;/g, "'")
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ');
}

export function findPlaceholders(text: string): string[] {
  return RULES.flatMap(({ name, pattern }) => {
    const m = pattern.exec(text);
    return m ? [`${name}: "${m[0].slice(0, 80)}"`] : [];
  });
}
