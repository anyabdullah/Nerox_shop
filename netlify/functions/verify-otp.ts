import crypto from 'node:crypto';

const OTP_SIGNING_SECRET =
  process.env.OTP_SECRET || process.env.SESSION_SECRET || 'nerox-dev-secret';

export async function handler(event: { httpMethod?: string; body?: string }) {
  if (event.httpMethod !== 'POST') {
    return {
      statusCode: 405,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ok: false, error: 'Method not allowed' }),
    };
  }

  let body: { email?: unknown; code?: unknown; challengeToken?: unknown } = {};
  try {
    body = event.body ? JSON.parse(event.body) : {};
  } catch {
    return {
      statusCode: 400,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ok: false, error: 'Invalid JSON body' }),
    };
  }

  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  const code = typeof body.code === 'string' ? body.code.replace(/\D/g, '').slice(0, 6) : '';
  const token = typeof body.challengeToken === 'string' ? body.challengeToken.trim() : '';

  if (!email || code.length !== 6 || !token.includes('.')) {
    return {
      statusCode: 400,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ok: false, verified: false, error: 'Invalid verification request.' }),
    };
  }

  const [encoded, sig] = token.split('.');
  const expectedSig = crypto
    .createHmac('sha256', OTP_SIGNING_SECRET)
    .update(encoded)
    .digest('base64url');

  if (sig !== expectedSig) {
    return {
      statusCode: 401,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ok: false, verified: false, error: 'Invalid or tampered token.' }),
    };
  }

  let payload: { email?: string; salt?: string; hash?: string; exp?: number };
  try {
    payload = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8'));
  } catch {
    return {
      statusCode: 400,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ok: false, verified: false, error: 'Malformed verification token.' }),
    };
  }

  if (!payload.exp || Date.now() > payload.exp) {
    return {
      statusCode: 400,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ok: false, verified: false, error: 'Code expired. Please request a new one.' }),
    };
  }

  const expectedHash = crypto
    .createHmac('sha256', OTP_SIGNING_SECRET)
    .update(`${payload.salt}:${email}:${code}`)
    .digest('hex');

  if (payload.email !== email || payload.hash !== expectedHash) {
    return {
      statusCode: 400,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ok: false, verified: false, error: 'Incorrect verification code.' }),
    };
  }

  return {
    statusCode: 200,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ok: true, verified: true }),
  };
}
