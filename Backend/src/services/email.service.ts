// src/services/email.service.ts
import nodemailer, { Transporter } from 'nodemailer';
import { env } from '../config/env';

// ── Create Reusable Transporter ───────────────────────────────────────────────
// One transporter instance — reused for all emails (connection pooling)
const transporter: Transporter = nodemailer.createTransport({
  host: env.EMAIL_HOST,
  port: env.EMAIL_PORT,
  // If port is 465, use SSL; otherwise use STARTTLS (port 587)
  secure: env.EMAIL_PORT === 465,
  auth: {
    user: env.EMAIL_USER,
    pass: env.EMAIL_PASS,
  },
});

// ── Verify Email Connection on Startup ────────────────────────────────────────
// Logs a warning if email isn't configured properly — doesn't crash the app
transporter.verify((err) => {
  if (err) {
    console.warn('⚠️  Email service not connected:', err.message);
    console.warn('   Password reset and verification emails will not work.');
  } else {
    console.log('✅ Email service connected');
  }
});

// ── Base HTML Email Template ──────────────────────────────────────────────────
// All AURAWEALTH emails share this branded layout
function emailTemplate(title: string, bodyHtml: string): string {
  return `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="UTF-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <title>${title}</title>
    </head>
    <body style="margin:0; padding:0; background-color:#F1F5F9; font-family: Arial, sans-serif;">
      <table width="100%" cellpadding="0" cellspacing="0" style="background:#F1F5F9; padding: 40px 20px;">
        <tr>
          <td align="center">
            <table width="600" cellpadding="0" cellspacing="0" style="background:#FFFFFF; border-radius:12px; overflow:hidden; box-shadow: 0 4px 24px rgba(0,0,0,0.08);">
              
              <!-- Header -->
              <tr>
                <td style="background: linear-gradient(135deg, #1A56DB, #0EA5E9); padding: 32px 40px;">
                  <h1 style="margin:0; color:#FFFFFF; font-size:28px; font-weight:800; letter-spacing:-0.5px;">
                    AURAWEALTH
                  </h1>
                  <p style="margin:4px 0 0; color:rgba(255,255,255,0.8); font-size:13px;">
                    Build habits. Grow wealth.
                  </p>
                </td>
              </tr>

              <!-- Body -->
              <tr>
                <td style="padding: 40px;">
                  ${bodyHtml}
                </td>
              </tr>

              <!-- Footer -->
              <tr>
                <td style="background:#F8FAFC; padding: 24px 40px; border-top: 1px solid #E2E8F0;">
                  <p style="margin:0; color:#94A3B8; font-size:12px; text-align:center;">
                    © ${new Date().getFullYear()} AURAWEALTH. All rights reserved.<br>
                    If you didn't request this email, you can safely ignore it.
                  </p>
                </td>
              </tr>

            </table>
          </td>
        </tr>
      </table>
    </body>
    </html>
  `;
}

// ── Send Password Reset Email ─────────────────────────────────────────────────
export async function sendPasswordResetEmail(
  toEmail: string,
  toName: string,
  resetToken: string         // The raw (unhashed) token to embed in the link
): Promise<void> {
  // The link the user will click — points to the frontend reset page
  const resetUrl = `${env.CLIENT_URL}/auth/reset-password?token=${resetToken}`;

  const bodyHtml = `
    <h2 style="color:#1E293B; margin:0 0 8px;">Reset your password</h2>
    <p style="color:#64748B; margin:0 0 24px; font-size:15px;">
      Hey ${toName}, you requested a password reset for your AURAWEALTH account.
    </p>
    <p style="color:#334155; margin:0 0 24px; font-size:15px;">
      Click the button below to set a new password. This link expires in <strong>1 hour</strong>.
    </p>
    <a href="${resetUrl}" style="display:inline-block; background:#1A56DB; color:#FFFFFF; padding:14px 32px; border-radius:8px; text-decoration:none; font-weight:600; font-size:15px; margin-bottom:24px;">
      Reset Password
    </a>
    <p style="color:#94A3B8; font-size:13px; margin:16px 0 0;">
      Or copy this link: <a href="${resetUrl}" style="color:#1A56DB;">${resetUrl}</a>
    </p>
    <p style="color:#94A3B8; font-size:13px; margin:16px 0 0;">
      If you didn't request this, your account is safe — no changes were made.
    </p>
  `;

  await transporter.sendMail({
    from: `"AURAWEALTH" <${env.EMAIL_FROM}>`,
    to: toEmail,
    subject: '🔐 Reset your AURAWEALTH password',
    html: emailTemplate('Reset your password', bodyHtml),
  });
}

// ── Send Email Verification Email ─────────────────────────────────────────────
export async function sendVerificationEmail(
  toEmail: string,
  toName: string,
  verificationToken: string
): Promise<void> {
  const verifyUrl = `${env.CLIENT_URL}/auth/verify-email?token=${verificationToken}`;

  const bodyHtml = `
    <h2 style="color:#1E293B; margin:0 0 8px;">Verify your email</h2>
    <p style="color:#64748B; margin:0 0 24px; font-size:15px;">
      Welcome to AURAWEALTH, ${toName}! 🎉
    </p>
    <p style="color:#334155; margin:0 0 24px; font-size:15px;">
      Please verify your email address to activate your account and start building wealth.
    </p>
    <a href="${verifyUrl}" style="display:inline-block; background:#1A56DB; color:#FFFFFF; padding:14px 32px; border-radius:8px; text-decoration:none; font-weight:600; font-size:15px; margin-bottom:24px;">
      Verify Email Address
    </a>
    <p style="color:#94A3B8; font-size:13px; margin:16px 0 0;">
      This link expires in <strong>24 hours</strong>.
    </p>
  `;

  await transporter.sendMail({
    from: `"AURAWEALTH" <${env.EMAIL_FROM}>`,
    to: toEmail,
    subject: '✅ Verify your AURAWEALTH email',
    html: emailTemplate('Verify your email', bodyHtml),
  });
}