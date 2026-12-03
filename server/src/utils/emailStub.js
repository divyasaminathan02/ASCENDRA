import { env } from '../config/env.js';
import { logger } from './logger.js';

function wrapEmailLayout({ title, preheader, bodyHtml }) {
  return `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <title>${title} — ASCENDRA</title>
  </head>
  <body style="margin:0;padding:0;background:#f8fafc;font-family:'Plus Jakarta Sans',Inter,Segoe UI,Arial,sans-serif;color:#0f172a;">
    <span style="display:none;max-height:0;overflow:hidden;">${preheader}</span>
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="padding:32px 16px;">
      <tr>
        <td align="center">
          <table role="presentation" width="560" cellspacing="0" cellpadding="0" style="background:#ffffff;border-radius:16px;border:1px solid #e2e8f0;overflow:hidden;">
            <tr>
              <td style="padding:24px 32px;background:linear-gradient(135deg,#4f46e5,#7c3aed);color:#ffffff;">
                <div style="font-size:20px;font-weight:800;letter-spacing:0.04em;">ASCENDRA</div>
                <div style="font-size:13px;opacity:0.9;margin-top:2px;">Rise ready.</div>
              </td>
            </tr>
            <tr>
              <td style="padding:32px;">
                ${bodyHtml}
              </td>
            </tr>
            <tr>
              <td style="padding:20px 32px;background:#f1f5f9;font-size:12px;color:#475569;">
                ASCENDRA — AI-Powered Placement Preparation &bull; Rise ready.<br />
                If you did not request this email, you can safely ignore it.
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;
}

export async function sendVerificationEmailStub({ to, name, token }) {
  const verifyUrl = `${env.CLIENT_URL}/verify-email?token=${encodeURIComponent(token)}`;
  const subject = 'Verify your ASCENDRA email — Rise ready.';
  const text = `Hi ${name},\n\nWelcome to ASCENDRA — Rise ready.\nConfirm your email address using this link (expires in 24 hours):\n${verifyUrl}\n\nYour placement prep workspace is waiting for you!`;
  const html = wrapEmailLayout({
    title: 'Verify your email',
    preheader: 'Confirm your ASCENDRA email address and rise ready.',
    bodyHtml: `
      <h1 style="margin:0 0 12px;font-size:22px;color:#0f172a;">Welcome to ASCENDRA, ${name}!</h1>
      <p style="margin:0 0 20px;font-size:15px;line-height:1.6;color:#334155;">
        You're one click away from your personalized placement prep workspace. Confirm your email so your college placement team and study tools stay connected.
      </p>
      <a href="${verifyUrl}" style="display:inline-block;padding:12px 24px;border-radius:12px;background:#4f46e5;color:#ffffff;font-weight:600;text-decoration:none;">
        Verify email address
      </a>
      <p style="margin:20px 0 0;font-size:13px;color:#64748b;">
        Or copy this link: <br /><span style="word-break:break-all;color:#4f46e5;">${verifyUrl}</span>
      </p>
    `,
  });

  logger.info(
    { emailStub: true, type: 'email_verification', to, subject, verifyUrl },
    '[ASCENDRA Email Stub] Verification email prepared'
  );

  return { delivered: true, stub: true, to, subject, text, html, previewUrl: verifyUrl };
}

export async function sendPasswordResetEmailStub({ to, name, token }) {
  const resetUrl = `${env.CLIENT_URL}/reset-password?token=${encodeURIComponent(token)}`;
  const subject = 'Reset your ASCENDRA password — Rise ready.';
  const text = `Hi ${name},\n\nWe received a request to reset your ASCENDRA password.\nUse this link within 30 minutes:\n${resetUrl}\n\nKeep rising,\nThe ASCENDRA Team`;
  const html = wrapEmailLayout({
    title: 'Reset your password',
    preheader: 'Reset your ASCENDRA password to get back to preparing.',
    bodyHtml: `
      <h1 style="margin:0 0 12px;font-size:22px;color:#0f172a;">Reset your password</h1>
      <p style="margin:0 0 20px;font-size:15px;line-height:1.6;color:#334155;">
        Hi ${name}, we received a request to reset your ASCENDRA password. This link stays valid for 30 minutes.
      </p>
      <a href="${resetUrl}" style="display:inline-block;padding:12px 24px;border-radius:12px;background:#4f46e5;color:#ffffff;font-weight:600;text-decoration:none;">
        Choose a new password
      </a>
      <p style="margin:20px 0 0;font-size:13px;color:#64748b;">
        Or copy this link: <br /><span style="word-break:break-all;color:#4f46e5;">${resetUrl}</span>
      </p>
    `,
  });

  logger.info(
    { emailStub: true, type: 'password_reset', to, subject, resetUrl },
    '[ASCENDRA Email Stub] Password reset email prepared'
  );

  return { delivered: true, stub: true, to, subject, text, html, previewUrl: resetUrl };
}
