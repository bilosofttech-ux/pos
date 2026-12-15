/**
 * Real-Time Email Service via Resend API (domain: bilosofttech.com)
 */

const RESEND_FROM_EMAIL = process.env.RESEND_FROM_EMAIL || 'CloudPOS <noreply@bilosofttech.com>';

async function sendEmail({ to, subject, html, text }) {
  const apiKey = (process.env.RESEND_API_KEY || '').trim();
  if (!apiKey) {
    throw new Error('RESEND_API_KEY is not configured in environment variables.');
  }
  if (!to) {
    throw new Error('Recipient email address is required.');
  }

  const sendViaResend = async (fromAddr) => {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: fromAddr,
        to: Array.isArray(to) ? to : [to],
        subject,
        html,
        text,
      }),
    });
    const data = await response.json().catch(() => ({}));
    return { ok: response.ok, status: response.status, data };
  };

  let result = await sendViaResend(RESEND_FROM_EMAIL);
  if (!result.ok) {
    const msg = String(result.data?.message || result.data?.error || '');
    const isDomainErr =
      result.status === 403 ||
      msg.toLowerCase().includes('domain') ||
      msg.toLowerCase().includes('not verified');

    if (isDomainErr && !RESEND_FROM_EMAIL.includes('onboarding@resend.dev')) {
      const fallback = await sendViaResend('CloudPOS <onboarding@resend.dev>');
      if (fallback.ok) {
        return fallback.data;
      }
      const fbMsg = String(fallback.data?.message || fallback.data?.error || '');
      throw new Error(
        `Email delivery via Resend requires verifying domain DNS records for bilosofttech.com in Resend (${fbMsg || msg}).`
      );
    }

    throw new Error(msg || `Resend API error (${result.status})`);
  }

  return result.data;
}

async function sendOtpEmail({ to, code, purpose = 'register', fullName = '' }) {
  const isReset = purpose === 'forgot_password';
  const isLogin = purpose === 'login_verify';
  const isGoogle = purpose === 'google_verify';

  const subject = isReset
    ? `Password Reset OTP: ${code} — CloudPOS & ERP`
    : isLogin
      ? `Sign-In Verification OTP: ${code} — CloudPOS & ERP`
      : isGoogle
        ? `Google Sign-In Verification OTP: ${code} — CloudPOS & ERP`
        : `Verify Your Gmail OTP: ${code} — CloudPOS & ERP`;

  const title = isReset
    ? 'Password Reset Verification'
    : isLogin
      ? 'Sign-In Gmail Verification'
      : isGoogle
        ? 'Google Account Verification'
        : 'Verify Your Gmail Address';

  const intro = isReset
    ? 'We received a request to reset your CloudPOS & ERP account password. Use the 6-digit verification code below to set a new password:'
    : isLogin
      ? 'A sign-in attempt was made to your CloudPOS & ERP account. Enter the 6-digit verification code below to verify your Gmail and unlock your session:'
      : isGoogle
        ? 'Please enter the 6-digit verification code below to verify your Gmail address and sign in to your CloudPOS & ERP account:'
        : 'Welcome to CloudPOS & ERP! Use the 6-digit verification code below to verify your Gmail address and complete your account registration:';

  const expiryText = isReset ? '15 minutes' : '10 minutes';

  const html = `
    <div style="font-family: 'Segoe UI', Arial, sans-serif; max-width: 520px; margin: 0 auto; background: #0b1020; color: #f8fafc; border-radius: 16px; overflow: hidden; border: 1px solid #1e293b;">
      <div style="background: linear-gradient(135deg, #4f46e5, #06b6d4); padding: 24px 28px; text-align: center;">
        <h1 style="margin: 0; font-size: 20px; font-weight: 800; color: #ffffff; letter-spacing: 0.5px;">CloudPOS &amp; ERP</h1>
        <p style="margin: 4px 0 0; font-size: 12px; color: #e0f2fe;">bilosofttech.com</p>
      </div>
      <div style="padding: 28px;">
        <h2 style="margin: 0 0 12px; font-size: 18px; color: #ffffff;">${title}</h2>
        ${fullName ? `<p style="margin: 0 0 12px; font-size: 14px; color: #cbd5e1;">Hi <strong>${fullName}</strong>,</p>` : ''}
        <p style="margin: 0 0 20px; font-size: 14px; line-height: 1.6; color: #cbd5e1;">${intro}</p>
        <div style="background: #111827; border: 2px dashed #06b6d4; border-radius: 12px; padding: 18px; text-align: center; margin: 0 0 20px;">
          <div style="font-size: 11px; text-transform: uppercase; letter-spacing: 1.5px; color: #94a3b8; margin-bottom: 6px;">Your Verification Code</div>
          <div style="font-size: 34px; font-weight: 900; letter-spacing: 8px; color: #22d3ee; font-family: monospace;">${code}</div>
        </div>
        <p style="margin: 0 0 8px; font-size: 12px; color: #94a3b8;">This code will expire in <strong>${expiryText}</strong>.</p>
        <p style="margin: 0; font-size: 12px; color: #64748b;">If you did not request this, you can safely ignore this email.</p>
      </div>
      <div style="background: #060913; padding: 14px 28px; text-align: center; font-size: 11px; color: #64748b; border-top: 1px solid #1e293b;">
        &copy; ${new Date().getFullYear()} BiloSoft Tech (bilosofttech.com). All rights reserved.
      </div>
    </div>
  `;

  const text = `${title}\n\nYour verification code is: ${code}\nThis code expires in ${expiryText}.\n\n- CloudPOS & ERP (bilosofttech.com)`;

  return sendEmail({ to, subject, html, text });
}

module.exports = {
  sendEmail,
  sendOtpEmail,
};
