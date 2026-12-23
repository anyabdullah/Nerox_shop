import crypto from 'node:crypto';

const OTP_SIGNING_SECRET = process.env.OTP_SECRET || process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');

interface ChallengePayload {
  email: string;
  salt: string;
  nonce: string;
  hash: string;
  exp: number;
}

function verifyChallengeToken(token: string): ChallengePayload | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, providedSig] = parts;
  const expectedSig = crypto.createHmac('sha256', OTP_SIGNING_SECRET).update(encoded).digest('base64url');
  const a = Buffer.from(providedSig, 'utf8');
  const b = Buffer.from(expectedSig, 'utf8');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    return JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as ChallengePayload;
  } catch {
    return null;
  }
}

export async function handler(event: { httpMethod?: string; body?: string }) {
  if (event.httpMethod !== 'POST') {
    return { statusCode: 405, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ok: false, error: 'Method not allowed' }) };
  }

  let body: { email?: unknown; code?: unknown; challengeToken?: unknown } = {};
  try {
    body = event.body ? JSON.parse(event.body) : {};
  } catch {
    return { statusCode: 400, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ok: false, error: 'Invalid JSON payload' }) };
  }

  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase().slice(0, 160) : '';
  const code = typeof body.code === 'string' ? body.code.replace(/\D/g, '').slice(0, 6) : '';
  const challengeToken = typeof body.challengeToken === 'string' ? body.challengeToken.trim() : '';

  const payload = verifyChallengeToken(challengeToken);
  if (!payload || !email || code.length !== 6) {
    return { statusCode: 400, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ok: false, error: 'Verification session is invalid. Request a new code.' }) };
  }
  if (Date.now() > payload.exp) {
    return { statusCode: 400, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ok: false, error: 'This code has expired. Request a new code.' }) };
  }
  if (payload.email !== email) {
    return { statusCode: 400, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ok: false, error: 'Email does not match verification request.' }) };
  }

  const expectedHash = crypto.createHmac('sha256', OTP_SIGNING_SECRET).update(`${payload.salt}:${email}:${code}`).digest('hex');
  const a = Buffer.from(expectedHash, 'hex');
  const b = Buffer.from(payload.hash, 'hex');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return { statusCode: 400, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ok: false, error: 'Incorrect verification code.' }) };
  }

  return { statusCode: 200, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ok: true, verified: true, email }) };
}
