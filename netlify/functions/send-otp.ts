import crypto from 'node:crypto';

const SENDER_NAME = 'nerox-shop-newgen';
const SENDER_DOMAIN = 'nerox-shop-newgen.netlify.app';
const DEFAULT_FROM = process.env.EMAIL_FROM || `${SENDER_NAME} <onboarding@resend.dev>`;
const OTP_TTL_MS = 10 * 60 * 1000;
const OTP_SIGNING_SECRET = process.env.OTP_SECRET || process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email);
}

function sanitizeLabel(raw: unknown, fallback: string): string {
  if (typeof raw !== 'string') return fallback;
  return raw.replace(/<[^>]*>/g, '').replace(/[\u0000-\u001F\u007F]/g, '').trim().slice(0, 80) || fallback;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function signChallenge(payload: Record<string, unknown>): string {
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', OTP_SIGNING_SECRET).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

export async function handler(event: { httpMethod?: string; body?: string }) {
  if (event.httpMethod !== 'POST') {
    return { statusCode: 405, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ok: false, error: 'Method not allowed' }) };
  }

  let body: { email?: unknown; purpose?: unknown } = {};
  try {
    body = event.body ? JSON.parse(event.body) : {};
  } catch {
    return { statusCode: 400, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ok: false, error: 'Invalid JSON payload' }) };
  }

  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase().slice(0, 160) : '';
  const purpose = sanitizeLabel(body.purpose, 'Email Verification');

  if (!isValidEmail(email)) {
    return { statusCode: 400, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ok: false, error: 'Please enter a valid email address.' }) };
  }

  const apiKey = (process.env.RESEND_API_KEY || '').trim();
  if (!apiKey) {
    return {
      statusCode: 503,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ok: false, sent: false, sender: SENDER_NAME, error: 'Email delivery service is not configured on the server.' }),
    };
  }

  const code = String(crypto.randomInt(100000, 1000000));
  const salt = crypto.randomBytes(16).toString('hex');
  const nonce = crypto.randomBytes(16).toString('hex');
  const hash = crypto.createHmac('sha256', OTP_SIGNING_SECRET).update(`${salt}:${email}:${code}`).digest('hex');
  const challengeToken = signChallenge({ email, purpose, salt, nonce, hash, exp: Date.now() + OTP_TTL_MS });

  const safePurpose = escapeHtml(purpose);
  const safeCode = escapeHtml(code);
  const replyTo = (process.env.EMAIL_REPLY_TO || '').trim();
  const entityRefId = crypto.randomUUID();

  const html = `<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8" /><meta name="viewport" content="width=device-width,initial-scale=1.0" /><title>${safeCode} is your ${SENDER_NAME} verification code</title></head><body style="margin:0;padding:32px 16px;background-color:#F8FAFC;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#0F172A;"><table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="max-width:480px;margin:0 auto;"><tr><td style="background-color:#FFFFFF;border:1px solid #E2E8F0;border-radius:12px;padding:32px 28px;"><p style="margin:0 0 18px;font-size:15px;font-weight:700;letter-spacing:-0.01em;color:#0F172A;">${SENDER_NAME}</p><h1 style="margin:0 0 10px;font-size:20px;font-weight:600;line-height:1.3;color:#0F172A;">${safePurpose}</h1><p style="margin:0 0 22px;font-size:14px;line-height:1.6;color:#475569;">Enter the 6-digit verification code below to verify your email address on <strong>${SENDER_DOMAIN}</strong>. This code expires in 10 minutes.</p><div style="background-color:#F1F5F9;border:1px solid #CBD5E1;border-radius:10px;padding:18px 16px;text-align:center;margin:0 0 22px;"><span style="font-family:ui-monospace,SFMono-Regular,Menlo,Monaco,Consolas,monospace;font-size:30px;font-weight:700;letter-spacing:0.28em;color:#0F172A;">${safeCode}</span></div><p style="margin:0;font-size:13px;line-height:1.5;color:#64748B;">If you did not request this code, you can safely ignore this email. Do not share this code with anyone.</p><hr style="margin:24px 0 16px;border:none;border-top:1px solid #E2E8F0;" /><p style="margin:0;font-size:12px;color:#94A3B8;">Sent by ${SENDER_NAME} (${SENDER_DOMAIN})</p></td></tr></table></body></html>`;
  const text = `${SENDER_NAME}\n\n${purpose}\n\nYour 6-digit verification code is: ${code}\n\nThis code expires in 10 minutes. If you did not request this code, you can safely ignore this email.\n\nSent by ${SENDER_NAME} (${SENDER_DOMAIN})`;

  const candidateSenders = Array.from(
    new Set([DEFAULT_FROM.trim(), `${SENDER_NAME} <onboarding@resend.dev>`, 'onboarding@resend.dev'])
  );

  let lastError = 'Could not deliver the verification email right now. Please sign in with Password or Google.';
  let sandboxRestricted = false;

  for (const fromAddress of candidateSenders) {
    const payload: Record<string, unknown> = {
      from: fromAddress,
      to: [email],
      subject: `${code} is your ${SENDER_NAME} verification code`,
      html,
      text,
      headers: { 'X-Entity-Ref-ID': entityRefId },
    };
    if (replyTo) payload.reply_to = replyTo;

    try {
      const resp = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(8000),
      });
      if (resp.ok) {
        return {
          statusCode: 200,
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            ok: true,
            sent: true,
            sender: SENDER_NAME,
            senderDomain: SENDER_DOMAIN,
            challengeToken,
            expiresInSeconds: 600,
          }),
        };
      }
      const errText = await resp.text().catch(() => '');
      const isSandboxError =
        resp.status === 403 ||
        /testing emails|your own email address|verify a domain|validation_error/i.test(errText);

      // Never expose raw provider messages or owner email addresses to clients.
      if (isSandboxError) {
        sandboxRestricted = true;
        lastError =
          'Email verification codes require a verified sending domain. Please sign in with Password or Google instead.';
        if (/testing emails|your own email address/i.test(errText)) {
          break;
        }
      } else if (resp.status === 429) {
        lastError = 'Too many verification requests right now. Please wait a moment or sign in with Password.';
        break;
      } else {
        lastError = 'Could not deliver the verification email right now. Please sign in with Password or Google.';
        if (resp.status !== 422) {
          break;
        }
      }
    } catch {
      lastError = 'Email service connection timed out. Please sign in with Password or Google.';
      break;
    }
  }

  return {
    statusCode: sandboxRestricted ? 403 : 502,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      ok: false,
      sent: false,
      sandboxRestricted,
      sender: SENDER_NAME,
      error: lastError,
    }),
  };
}
