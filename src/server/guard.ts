import 'server-only';

/** Refuse cross-site form posts: the browser's Origin must be this site. Server-to-server calls send none. */
export function sameOrigin(req: Request): boolean {
  const origin = req.headers.get('origin');
  if (!origin) return true;
  try {
    const host = req.headers.get('x-forwarded-host') ?? req.headers.get('host');
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

/** Cloudflare Turnstile bot check. Switched off until TURNSTILE_SECRET_KEY is set. */
export async function verifyTurnstile(token: string, ip: string): Promise<boolean> {
  const secret = process.env.TURNSTILE_SECRET_KEY;
  if (!secret) return true;
  if (!token || token.length > 2048) return false;
  try {
    const r = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      body: new URLSearchParams({ secret, response: token, ...(ip !== 'unknown' ? { remoteip: ip } : {}) }),
      signal: AbortSignal.timeout(8000),
    });
    return Boolean(((await r.json()) as { success?: boolean }).success);
  } catch {
    return false;
  }
}

/** Largest multipart body accepted for forms with photos. */
export const MAX_FORM_BYTES = 34 * 1024 * 1024;
export const tooLarge = (req: Request) => Number(req.headers.get('content-length') ?? 0) > MAX_FORM_BYTES;
