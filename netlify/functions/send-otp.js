const nodemailer = require('nodemailer');

exports.handler = async (event) => {
  if (event.httpMethod !== 'POST') {
    return { statusCode: 405, body: JSON.stringify({ error: 'Method not allowed' }) };
  }

  try {
    const { email, code } = JSON.parse(event.body || '{}');
    if (!email || !code) {
      return { statusCode: 400, body: JSON.stringify({ error: 'Email and code are required' }) };
    }

    const port = Number(process.env.SMTP_PORT || 465);
    const transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST || 'smtp.gmail.com',
      port,
      secure: port === 465,
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS,
      },
    });

    await transporter.sendMail({
      from: `"NEROX_shop" <${process.env.SMTP_USER}>`,
      to: email,
      subject: `Your NEROX_shop Verification Code: ${code}`,
      text: `Your 6-digit verification code is: ${code}`,
      html: `<div style="font-family:sans-serif;padding:24px;background:#0a0a0f;color:#ffffff;border-radius:10px;max-width:420px;margin:auto;">
        <h2 style="margin:0 0 12px;color:#38bdf8;">NEROX_shop</h2>
        <p style="margin:0 0 16px;color:#cbd5e1;">Your 6-digit verification code is:</p>
        <div style="font-size:32px;font-weight:bold;letter-spacing:8px;color:#ffffff;background:#111827;padding:14px;text-align:center;border-radius:8px;border:1px solid #334155;">${code}</div>
      </div>`,
    });

    return { statusCode: 200, body: JSON.stringify({ success: true }) };
  } catch (err) {
    return { statusCode: 500, body: JSON.stringify({ error: err.message }) };
  }
};
