import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express, { type Request, type Response } from 'express';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI } from '@google/genai';
import nodemailer from 'nodemailer';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function readCliArg(flag: string): string | undefined {
  const idx = process.argv.indexOf(flag);
  if (idx >= 0 && idx + 1 < process.argv.length) return process.argv[idx + 1];
  const prefix = `${flag}=`;
  const match = process.argv.find((arg) => arg.startsWith(prefix));
  return match ? match.slice(prefix.length) : undefined;
}

const cliPort = Number(readCliArg('--port'));
const PORT =
  Number.isFinite(cliPort) && cliPort > 0
    ? cliPort
    : Number(process.env.PORT) || 3000;
const HOST = readCliArg('--host') || process.env.HOST || '0.0.0.0';
const IS_PROD = process.env.NODE_ENV === 'production';

// Ephemeral fallback signing key when OTP_SECRET is not provided in env
const OTP_SIGNING_SECRET = process.env.OTP_SECRET || process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');
const SENDER_NAME = 'nerox-shop-newgen';
const SENDER_DOMAIN = 'nerox-shop-newgen.netlify.app';
const DEFAULT_FROM = process.env.EMAIL_FROM || `${SENDER_NAME} <onboarding@resend.dev>`;
const OTP_TTL_MS = 10 * 60 * 1000; // 10 minutes
const SEND_COOLDOWN_MS = 10 * 1000; // 10 seconds between resends per email
const MAX_VERIFY_ATTEMPTS = 5;

const lastSentByEmail = new Map<string, number>();
const verifyAttemptsByNonce = new Map<string, number>();
const consumedNonces = new Set<string>();

function normalizeEmail(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw.trim().toLowerCase().slice(0, 160);
}

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email);
}

function sanitizeLabel(raw: unknown, fallback: string): string {
  if (typeof raw !== 'string') return fallback;
  const cleaned = raw
    .replace(/<[^>]*>/g, '')
    .replace(/[\u0000-\u001F\u007F]/g, '')
    .trim()
    .slice(0, 80);
  return cleaned || fallback;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function hashCode(salt: string, email: string, code: string): string {
  return crypto
    .createHmac('sha256', OTP_SIGNING_SECRET)
    .update(`${salt}:${email}:${code}`)
    .digest('hex');
}

interface ChallengePayload {
  email: string;
  purpose: string;
  salt: string;
  nonce: string;
  hash: string;
  exp: number;
}

function signChallenge(payload: ChallengePayload): string {
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', OTP_SIGNING_SECRET)
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${sig}`;
}

function verifyChallengeToken(token: string): ChallengePayload | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, providedSig] = parts;
  if (!encoded || !providedSig) return null;

  const expectedSig = crypto
    .createHmac('sha256', OTP_SIGNING_SECRET)
    .update(encoded)
    .digest('base64url');

  const a = Buffer.from(providedSig, 'utf8');
  const b = Buffer.from(expectedSig, 'utf8');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return null;
  }

  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as ChallengePayload;
    if (!parsed || typeof parsed.email !== 'string' || typeof parsed.exp !== 'number' || typeof parsed.nonce !== 'string') {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function pruneBoundedMaps() {
  const now = Date.now();
  if (lastSentByEmail.size > 2000) {
    for (const [k, t] of lastSentByEmail.entries()) {
      if (now - t > OTP_TTL_MS) lastSentByEmail.delete(k);
    }
  }
  if (consumedNonces.size > 5000) {
    consumedNonces.clear();
  }
  if (verifyAttemptsByNonce.size > 5000) {
    verifyAttemptsByNonce.clear();
  }
}

function buildOtpEmailContent(code: string, purpose: string): { subject: string; html: string; text: string } {
  const safePurpose = escapeHtml(purpose);
  const safeCode = escapeHtml(code);
  const subject = `${code} is your ${SENDER_NAME} verification code`;

  // Clean light-card transactional HTML (minimizes Gmail Spam/Promotions penalties)
  const html = `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width,initial-scale=1.0" />
    <title>${safeCode} is your ${SENDER_NAME} verification code</title>
  </head>
  <body style="margin:0;padding:32px 16px;background-color:#F8FAFC;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#0F172A;">
    <table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="max-width:480px;margin:0 auto;">
      <tr>
        <td style="background-color:#FFFFFF;border:1px solid #E2E8F0;border-radius:12px;padding:32px 28px;">
          <p style="margin:0 0 18px;font-size:15px;font-weight:700;letter-spacing:-0.01em;color:#0F172A;">${SENDER_NAME}</p>
          <h1 style="margin:0 0 10px;font-size:20px;font-weight:600;line-height:1.3;color:#0F172A;">${safePurpose}</h1>
          <p style="margin:0 0 22px;font-size:14px;line-height:1.6;color:#475569;">
            Enter the 6-digit verification code below to verify your email address on <strong>${SENDER_DOMAIN}</strong>. This code expires in 10 minutes.
          </p>
          <div style="background-color:#F1F5F9;border:1px solid #CBD5E1;border-radius:10px;padding:18px 16px;text-align:center;margin:0 0 22px;">
            <span style="font-family:ui-monospace,SFMono-Regular,Menlo,Monaco,Consolas,monospace;font-size:30px;font-weight:700;letter-spacing:0.28em;color:#0F172A;">${safeCode}</span>
          </div>
          <p style="margin:0;font-size:13px;line-height:1.5;color:#64748B;">
            If you did not request this code, you can safely ignore this email. Do not share this code with anyone.
          </p>
          <hr style="margin:24px 0 16px;border:none;border-top:1px solid #E2E8F0;" />
          <p style="margin:0;font-size:12px;color:#94A3B8;">Sent by ${SENDER_NAME} (${SENDER_DOMAIN})</p>
        </td>
      </tr>
    </table>
  </body>
</html>`;

  const text = `${SENDER_NAME}\n\n${purpose}\n\nYour 6-digit verification code is: ${code}\n\nThis code expires in 10 minutes. If you did not request this code, you can safely ignore this email.\n\nSent by ${SENDER_NAME} (${SENDER_DOMAIN})`;

  return { subject, html, text };
}

function getSmtpConfig() {
  const user = (process.env.SMTP_USER || process.env.GMAIL_USER || '').trim();
  const pass = (process.env.SMTP_PASS || process.env.GMAIL_APP_PASSWORD || '').replace(/\s+/g, '').trim();
  const host = (process.env.SMTP_HOST || 'smtp.gmail.com').trim();
  const port = Number(process.env.SMTP_PORT) || 465;
  const from = (process.env.EMAIL_FROM || (user ? `${SENDER_NAME} <${user}>` : DEFAULT_FROM)).trim();
  return { configured: Boolean(user && pass), user, pass, host, port, from };
}

async function sendEmailViaSmtp(
  to: string,
  code: string,
  purpose: string
): Promise<{ sent: boolean; sender?: string; error?: string }> {
  const cfg = getSmtpConfig();
  if (!cfg.configured) {
    return { sent: false };
  }

  const { subject, html, text } = buildOtpEmailContent(code, purpose);
  const replyTo = (process.env.EMAIL_REPLY_TO || '').trim() || undefined;

  try {
    const transporter = nodemailer.createTransport({
      host: cfg.host,
      port: cfg.port,
      secure: cfg.port === 465,
      auth: {
        user: cfg.user,
        pass: cfg.pass,
      },
      connectionTimeout: 9000,
      greetingTimeout: 9000,
      socketTimeout: 12000,
    });

    await transporter.sendMail({
      from: cfg.from,
      to,
      replyTo,
      subject,
      html,
      text,
      headers: {
        'X-Entity-Ref-ID': crypto.randomUUID(),
      },
    });

    return { sent: true, sender: SENDER_NAME };
  } catch {
    return {
      sent: false,
      error: 'Could not deliver the verification email right now. Please sign in with Password or Google.',
    };
  }
}

async function sendEmailViaResend(
  to: string,
  code: string,
  purpose: string
): Promise<{ sent: boolean; status?: number; sender?: string; sandboxRestricted?: boolean; error?: string }> {
  const apiKey = (process.env.RESEND_API_KEY || '').trim();
  if (!apiKey) {
    return { sent: false, status: 503, error: 'Email verification codes are temporarily unavailable. Please sign in with Password or Google.' };
  }

  const { subject, html, text } = buildOtpEmailContent(code, purpose);
  const primaryFrom = (process.env.EMAIL_FROM || DEFAULT_FROM).trim();
  const replyTo = (process.env.EMAIL_REPLY_TO || '').trim();
  const entityRefId = crypto.randomUUID();

  const candidateSenders = Array.from(
    new Set([
      primaryFrom,
      `${SENDER_NAME} <onboarding@resend.dev>`,
      'onboarding@resend.dev',
    ])
  );

  let lastStatus = 502;
  let sandboxRestricted = false;
  let lastError = 'Could not deliver the verification email right now. Please sign in with Password or Google.';

  for (const fromAddress of candidateSenders) {
    const body: Record<string, unknown> = {
      from: fromAddress,
      to: [to],
      subject,
      html,
      text,
      headers: {
        'X-Entity-Ref-ID': entityRefId,
      },
    };
    if (replyTo) {
      body.reply_to = replyTo;
    }

    try {
      const resp = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(8000),
      });

      if (resp.ok) {
        return { sent: true, sender: fromAddress };
      }

      lastStatus = resp.status;
      const errText = await resp.text().catch(() => '');
      const isSandboxError =
        resp.status === 403 ||
        /testing emails|your own email address|verify a domain|validation_error/i.test(errText);

      // Never expose raw provider messages or owner email addresses to clients.
      if (isSandboxError) {
        sandboxRestricted = true;
        lastError =
          'Email verification codes require SMTP or a verified sending domain. Please sign in with Password or Google instead.';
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
      lastStatus = 502;
      lastError = 'Email service connection timed out. Please sign in with Password or Google.';
      break;
    }
  }

  return { sent: false, status: lastStatus, sandboxRestricted, error: lastError };
}

async function deliverOtpEmail(
  to: string,
  code: string,
  purpose: string
): Promise<{ sent: boolean; status?: number; sender?: string; sandboxRestricted?: boolean; provider?: 'smtp' | 'resend'; error?: string }> {
  // Prefer direct SMTP (e.g., Gmail App Password — delivers to ANY recipient globally with zero custom domain!)
  const smtpCfg = getSmtpConfig();
  if (smtpCfg.configured) {
    const smtpRes = await sendEmailViaSmtp(to, code, purpose);
    if (smtpRes.sent) {
      return { sent: true, sender: smtpRes.sender, provider: 'smtp' };
    }
    // If Resend is also configured, try it as fallback
    if ((process.env.RESEND_API_KEY || '').trim()) {
      const resendRes = await sendEmailViaResend(to, code, purpose);
      return { ...resendRes, provider: 'resend' };
    }
    return { sent: false, status: 502, error: smtpRes.error };
  }

  const resendRes = await sendEmailViaResend(to, code, purpose);
  return { ...resendRes, provider: 'resend' };
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.disable('x-powered-by');
  app.use(express.json({ limit: '16kb' }));

  // Health endpoint
  app.get('/api/health', (_req: Request, res: Response) => {
    const smtpConfigured = getSmtpConfig().configured;
    const resendConfigured = Boolean((process.env.RESEND_API_KEY || '').trim());
    res.json({
      ok: true,
      smtpConfigured,
      emailProviderConfigured: smtpConfigured || resendConfigured,
      supportAiConfigured: Boolean((process.env.GEMINI_API_KEY || '').trim()),
      senderDomain: SENDER_DOMAIN,
    });
  });

  // 24/7 Customer Support AI Assistant (grounded in live catalog without importing Vite image assets)
  function loadCatalogSummary(): { count: number; categories: string[]; brief: string } {
    try {
      const sourcePath = path.resolve(__dirname, 'src/data/products.ts');
      const raw = fs.readFileSync(sourcePath, 'utf8');
      const startMarker = 'export const INITIAL_PRODUCTS: Product[] = [';
      const endMarker = 'export const INITIAL_PROMO_CODES';
      const startIdx = raw.indexOf(startMarker);
      const endIdx = raw.indexOf(endMarker);
      const section = startIdx >= 0 && endIdx > startIdx ? raw.slice(startIdx + startMarker.length, endIdx) : raw;

      const blocks = section.split(/\n  \{\n    id:\s*'/).slice(1);
      const categoriesSet = new Set<string>();
      const lines: string[] = [];

      for (const block of blocks) {
        const nameMatch = block.match(/name:\s*'((?:\\'|[^'])*)'/);
        const catMatch = block.match(/category:\s*'((?:\\'|[^'])*)'/);
        const priceMatch = block.match(/price:\s*(\d+(?:\.\d+)?)/);
        const stockMatch = block.match(/stock:\s*(\d+)/);
        const specsBlock = block.match(/specs:\s*\[([\s\S]*?)\]/);

        const name = nameMatch ? nameMatch[1].replace(/\\'/g, "'") : '';
        const category = catMatch ? catMatch[1].replace(/\\'/g, "'") : '';
        const price = priceMatch ? priceMatch[1] : '0';
        const stock = stockMatch ? Number(stockMatch[1]) : 0;

        if (!name || !category) continue;
        categoriesSet.add(category);

        const specValues: string[] = [];
        if (specsBlock) {
          const valRegex = /value:\s*'((?:\\'|[^'])*)'/g;
          let m: RegExpExecArray | null;
          while ((m = valRegex.exec(specsBlock[1])) !== null && specValues.length < 2) {
            specValues.push(m[1].replace(/\\'/g, "'"));
          }
        }
        lines.push(`- ${name} ($${price}, ${category}, ${stock > 0 ? 'In Stock' : 'Out of Stock'}): ${specValues.join(', ')}`);
      }

      return {
        count: lines.length,
        categories: Array.from(categoriesSet),
        brief: lines.join('\n'),
      };
    } catch {
      return {
        count: 0,
        categories: [],
        brief: 'Catalog details are temporarily unavailable.',
      };
    }
  }

  const catalogSummary = loadCatalogSummary();
  const SUPPORT_SYSTEM_INSTRUCTION = `You are the 24/7 Customer Support Specialist for Nerox_shop (nerox-shop-newgen.netlify.app), a premium dark-mode tech hardware store.
Be concise, warm, helpful, and direct (2-4 sentences or short bullet list). Never invent products, prices, or policies outside this context.

Store Policies & Facts:
- Catalog: ${catalogSummary.count} curated hardware products across ${catalogSummary.categories.length} categories (${catalogSummary.categories.join(', ')}).
- Shipping: Free express shipping on orders over $500 (otherwise $18 flat rate). Same-day dispatch via DHL, FedEx, UPS, TCS, and Leopards with live map drop-pin checkout.
- Warranty & Returns: 2-year official warranty and 30-day hassle-free returns.
- Promo codes: NEROX10 (10% off), STUDIO15 (15% off), WELCOME5 (5% off).
- Account & Orders: Users sign in at Account (/account), can reset forgotten passwords via "Forgot password?", view order history, wishlist, and track delivery status at Track Order (/track).
- Payments: Visa, Mastercard, Amex, Apple Pay, Google Pay, PayPal, and Cash on Delivery (COD).
- Security: Order confirmations are queued automatically from our database; never ask for passwords or card numbers.

Catalog Reference (${catalogSummary.count} products):
${catalogSummary.brief}`;

  app.post('/api/support', async (req: Request, res: Response) => {
    const apiKey = (process.env.GEMINI_API_KEY || '').trim();
    if (!apiKey) {
      res.status(503).json({
        ok: false,
        error: 'Live support assistant is temporarily unavailable while the server key is configured.',
      });
      return;
    }

    const rawMessages = Array.isArray(req.body?.messages) ? req.body.messages : [];
    const safeHistory = rawMessages
      .slice(-8)
      .map((m: { role?: unknown; text?: unknown }) => ({
        role: m?.role === 'assistant' ? 'model' : 'user',
        text: typeof m?.text === 'string' ? m.text.replace(/[\u0000-\u0008\u000B-\u001F\u007F]/g, '').trim().slice(0, 600) : '',
      }))
      .filter((m: { role: string; text: string }) => m.text.length > 0);

    const lastUserMsg = [...safeHistory].reverse().find((m: { role: string }) => m.role === 'user');
    if (!lastUserMsg) {
      res.status(400).json({ ok: false, error: 'Please type a question first.' });
      return;
    }

    const conversationPrompt = safeHistory
      .map((m: { role: string; text: string }) => `${m.role === 'model' ? 'Support' : 'Customer'}: ${m.text}`)
      .join('\n');

    try {
      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
      });
      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        input: conversationPrompt,
        system_instruction: SUPPORT_SYSTEM_INSTRUCTION,
        generation_config: {
          thinking_level: 'low',
        },
        store: false,
      });

      const replyText =
        typeof interaction?.output_text === 'string' && interaction.output_text.trim()
          ? interaction.output_text.trim()
          : '';

      if (!replyText) {
        res.status(502).json({
          ok: false,
          error: 'Could not generate a response right now. Please try again in a moment.',
        });
        return;
      }

      res.json({ ok: true, reply: replyText });
    } catch {
      res.status(502).json({
        ok: false,
        error: 'Support service is temporarily unavailable. Please try again in a moment.',
      });
    }
  });

  // Send 6-digit email verification code
  app.post('/api/auth/send-otp', async (req: Request, res: Response) => {
    pruneBoundedMaps();
    const email = normalizeEmail(req.body?.email);
    const purpose = sanitizeLabel(req.body?.purpose, 'Sign-In Verification');

    if (!isValidEmail(email)) {
      res.status(400).json({ ok: false, error: 'Please enter a valid email address.' });
      return;
    }

    const now = Date.now();
    const prevSent = lastSentByEmail.get(email) ?? 0;
    if (now - prevSent < SEND_COOLDOWN_MS) {
      const waitSec = Math.ceil((SEND_COOLDOWN_MS - (now - prevSent)) / 1000);
      res.status(429).json({ ok: false, error: `Please wait ${waitSec}s before requesting another code.` });
      return;
    }

    const code = String(crypto.randomInt(100000, 1000000));
    const salt = crypto.randomBytes(16).toString('hex');
    const nonce = crypto.randomBytes(16).toString('hex');
    const exp = now + OTP_TTL_MS;
    const challengeToken = signChallenge({
      email,
      purpose,
      salt,
      nonce,
      hash: hashCode(salt, email, code),
      exp,
    });

    const delivery = await deliverOtpEmail(email, code, purpose);

    if (delivery.sent) {
      lastSentByEmail.set(email, now);
      res.json({
        ok: true,
        sent: true,
        sender: SENDER_NAME,
        senderDomain: SENDER_DOMAIN,
        challengeToken,
        expiresInSeconds: Math.floor(OTP_TTL_MS / 1000),
      });
      return;
    }

    const statusCode = delivery.status === 503 ? 503 : delivery.sandboxRestricted ? 403 : 502;
    res.status(statusCode).json({
      ok: false,
      sent: false,
      sandboxRestricted: Boolean(delivery.sandboxRestricted),
      sender: SENDER_NAME,
      error: delivery.error || 'Could not deliver the verification email right now. Please sign in with Password or Google.',
    });
  });

  // Verify 6-digit email verification code
  app.post('/api/auth/verify-otp', (req: Request, res: Response) => {
    pruneBoundedMaps();
    const email = normalizeEmail(req.body?.email);
    const code = typeof req.body?.code === 'string' ? req.body.code.replace(/\D/g, '').slice(0, 6) : '';
    const challengeToken = typeof req.body?.challengeToken === 'string' ? req.body.challengeToken.trim() : '';

    if (!isValidEmail(email) || code.length !== 6 || !challengeToken) {
      res.status(400).json({ ok: false, error: 'Enter all 6 verification digits.' });
      return;
    }

    const payload = verifyChallengeToken(challengeToken);
    if (!payload) {
      res.status(400).json({ ok: false, error: 'Verification session is invalid. Request a new code.' });
      return;
    }
    if (Date.now() > payload.exp) {
      res.status(400).json({ ok: false, error: 'This code has expired. Request a new verification code.' });
      return;
    }
    if (payload.email !== email) {
      res.status(400).json({ ok: false, error: 'Email address does not match the verification request.' });
      return;
    }
    if (consumedNonces.has(payload.nonce)) {
      res.status(400).json({ ok: false, error: 'This code was already used. Request a new code.' });
      return;
    }

    const attempts = (verifyAttemptsByNonce.get(payload.nonce) ?? 0) + 1;
    verifyAttemptsByNonce.set(payload.nonce, attempts);
    if (attempts > MAX_VERIFY_ATTEMPTS) {
      consumedNonces.add(payload.nonce);
      res.status(429).json({ ok: false, error: 'Too many incorrect attempts. Request a new code.' });
      return;
    }

    const expectedHash = hashCode(payload.salt, email, code);
    const a = Buffer.from(expectedHash, 'hex');
    const b = Buffer.from(payload.hash, 'hex');
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      res.status(400).json({ ok: false, error: 'Incorrect verification code. Please check and try again.' });
      return;
    }

    consumedNonces.add(payload.nonce);
    verifyAttemptsByNonce.delete(payload.nonce);

    res.json({ ok: true, verified: true, email });
  });

  const httpServer = http.createServer(app);
  let viteServer: Awaited<ReturnType<typeof createViteServer>> | null = null;

  if (!IS_PROD) {
    const hmrDisabled = process.env.DISABLE_HMR === 'true';
    viteServer = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: hmrDisabled ? false : undefined,
        ws: hmrDisabled ? false : { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(viteServer.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req: Request, res: Response) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  let shuttingDown = false;
  const shutdown = (signal: string) => {
    if (shuttingDown) return;
    shuttingDown = true;
    const forceTimer = setTimeout(() => process.exit(0), 1000);
    forceTimer.unref();
    Promise.resolve()
      .then(() => viteServer?.close())
      .catch(() => {})
      .finally(() => {
        httpServer.close(() => {
          clearTimeout(forceTimer);
          process.exit(0);
        });
      });
    console.log(`Nerox_shop server shutting down (${signal})`);
  };
  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));

  httpServer.listen(PORT, HOST, () => {
    console.log(`Nerox_shop server listening on http://${HOST}:${PORT}`);
  });
  httpServer.on('error', (err) => {
    console.error('Failed to start Nerox_shop server:', err);
    process.exit(1);
  });
}

startServer().catch((err) => {
  console.error('Fatal error during Nerox_shop startup:', err);
  process.exit(1);
});
