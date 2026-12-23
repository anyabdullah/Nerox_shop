import crypto from 'node:crypto';
import nodemailer from 'nodemailer';

const SENDER_NAME = 'nerox-shop-newgen';
const OTP_TTL_MS = 10 * 60 * 1000;
const OTP_SIGNING_SECRET =
  process.env.OTP_SECRET || process.env.SESSION_SECRET || 'nerox-dev-secret';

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
  const sig = crypto
    .createHmac('sha256', OTP_SIGNING_SECRET)
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${sig}`;
}

export async function handler(event: { httpMethod?: string; body?: string }) {
  if (event.httpMethod !== 'POST') {
    return {
      statusCode: 405,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ok: false, error: 'Method not allowed' }),
    };
  }

  let body: { email?: unknown; purpose?: unknown } = {};
  try {
    body = event.body ? JSON.parse(event.body) : {};
  } catch {
    return {
      statusCode: 400,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ok: false, error: 'Invalid JSON body' }),
    };
  }

  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase().slice(0, 160) : '';
  const purpose = sanitizeLabel(body.purpose, 'Email Verification');

  if (!isValidEmail(email)) {
    return {
      statusCode: 400,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ok: false, error: 'Please enter a valid email address.' }),
    };
  }

  const smtpUser = (process.env.SMTP_USER || '').trim();
  const smtpPass = (process.env.SMTP_PASS || '').trim();
  if (!smtpUser || !smtpPass) {
    return {
      statusCode: 503,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ok: false,
        sent: false,
        sender: SENDER_NAME,
        error: 'Email delivery service is not configured (missing SMTP_USER or SMTP_PASS).',
      }),
    };
  }

  const code = String(crypto.randomInt(100000, 1000000));
  const salt = crypto.randomBytes(16).toString('hex');
  const nonce = crypto.randomBytes(16).toString('hex');
  const hash = crypto
    .createHmac('sha256', OTP_SIGNING_SECRET)
    .update(`${salt}:${email}:${code}`)
    .digest('hex');

  const challengeToken = signChallenge({
    email,
    salt,
    nonce,
    hash,
    code,
    exp: Date.now() + OTP_TTL_MS,
  });

  try {
    const port = Number(process.env.SMTP_PORT || 465);
    const transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST || 'smtp.gmail.com',
      port,
      secure: port === 465,
      auth: {
        user: smtpUser,
        pass: smtpPass,
      },
    });

    await transporter.sendMail({
      from: `"${SENDER_NAME}" <${smtpUser}>`,
      to: email,
      subject: `Your ${SENDER_NAME} Verification Code: ${code}`,
      text: `${purpose}\nYour 6-digit verification code is: ${code}\nIt expires in 10 minutes.`,
      html: `<div style="font-family:sans-serif;padding:24px;background:#0a0a0f;color:#ffffff;border-radius:10px;max-width:420px;margin:auto;">
        <h2 style="margin:0 0 12px;color:#38bdf8;">${SENDER_NAME}</h2>
        <p style="margin:0 0 16px;color:#cbd5e1;">${escapeHtml(purpose)} — your 6-digit verification code is:</p>
        <div style="font-size:32px;font-weight:bold;letter-spacing:8px;color:#ffffff;background:#111827;padding:14px;text-align:center;border-radius:8px;border:1px solid #334155;">${code}</div>
        <p style="margin:16px 0 0;font-size:12px;color:#94a3b8;">This code expires in 10 minutes.</p>
      </div>`,
    });

    return {
      statusCode: 200,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ok: true,
        sent: true,
        sender: SENDER_NAME,
        challengeToken,
      }),
    };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to send OTP email';
    return {
      statusCode: 500,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ok: false, sent: false, sender: SENDER_NAME, error: message }),
    };
  }
}
