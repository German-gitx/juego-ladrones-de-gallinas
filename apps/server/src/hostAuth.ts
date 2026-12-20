import crypto from 'node:crypto';

const TOKEN_TTL_MS = 12 * 60 * 60 * 1000; // 12 horas

export function getConfiguredHostPassword(env: NodeJS.ProcessEnv = process.env): string {
  return (env.HOST_PASSWORD ?? '').trim();
}

export function isHostAuthEnabled(env: NodeJS.ProcessEnv = process.env): boolean {
  return getConfiguredHostPassword(env).length > 0;
}

export function verifyHostPassword(candidate: string, expectedPassword: string): boolean {
  if (!expectedPassword) return true;
  const a = Buffer.from(candidate.trim(), 'utf8');
  const b = Buffer.from(expectedPassword, 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function signHostToken(password: string, nowMs = Date.now()): string {
  const payload = String(nowMs);
  const sig = crypto
    .createHmac('sha256', password)
    .update(`chicken-heist-host:${payload}`)
    .digest('hex');
  return `${payload}.${sig}`;
}

export function verifyHostToken(
  token: string | undefined,
  expectedPassword: string,
  nowMs = Date.now()
): boolean {
  if (!expectedPassword) return true;
  if (!token) return false;
  const parts = token.split('.');
  if (parts.length !== 2) return false;
  const [issuedRaw, sig] = parts;
  const issuedAt = Number(issuedRaw);
  if (!Number.isFinite(issuedAt) || nowMs - issuedAt > TOKEN_TTL_MS || issuedAt > nowMs + 60_000) {
    return false;
  }
  const expectedSig = crypto
    .createHmac('sha256', expectedPassword)
    .update(`chicken-heist-host:${issuedRaw}`)
    .digest('hex');
  const a = Buffer.from(sig ?? '', 'utf8');
  const b = Buffer.from(expectedSig, 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function parseCookieValue(cookieHeader: string | undefined, name: string): string | undefined {
  if (!cookieHeader) return undefined;
  for (const part of cookieHeader.split(';')) {
    const [rawKey, ...rest] = part.trim().split('=');
    if (rawKey === name) {
      try {
        return decodeURIComponent(rest.join('='));
      } catch {
        return undefined;
      }
    }
  }
  return undefined;
}
