import nodemailer from "nodemailer";

function createTransport() {
  const host = process.env.SMTP_HOST;
  const port = parseInt(process.env.SMTP_PORT || "587", 10);
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;

  if (!host || !user || !pass) {
    throw new Error("Email not configured. Set SMTP_HOST, SMTP_USER, SMTP_PASS.");
  }

  return nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    auth: { user, pass },
    tls: { rejectUnauthorized: false },
  });
}

export async function sendPasswordResetEmail(to: string, code: string): Promise<void> {
  const transport = createTransport();
  const from = process.env.SMTP_FROM || process.env.SMTP_USER;

  await transport.sendMail({
    from: `"Virox AI" <${from}>`,
    to,
    subject: `Reset your Virox AI password: ${code}`,
    html: `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; max-width: 480px; margin: 0 auto; background: #0f0f0f; color: #ffffff; border-radius: 12px; overflow: hidden;">
        <div style="padding: 32px 32px 24px;">
          <div style="display: flex; align-items: center; gap: 10px; margin-bottom: 24px;">
            <span style="font-size: 16px; font-weight: 600; letter-spacing: -0.3px;">Virox AI</span>
          </div>
          <h2 style="margin: 0 0 8px; font-size: 22px; font-weight: 700;">Reset your password</h2>
          <p style="margin: 0 0 28px; color: #888; font-size: 14px; line-height: 1.5;">
            Use this code to reset your password. It expires in 10 minutes.
          </p>
          <div style="background: #1a1a1a; border: 1px solid #2a2a2a; border-radius: 10px; padding: 20px; text-align: center; margin-bottom: 24px;">
            <span style="font-size: 36px; font-weight: 700; letter-spacing: 10px; font-family: monospace;">${code}</span>
          </div>
          <p style="margin: 0; color: #555; font-size: 12px;">
            If you didn't request a password reset, you can safely ignore this email. Your password won't change.
          </p>
        </div>
        <div style="border-top: 1px solid #1a1a1a; padding: 16px 32px; text-align: center;">
          <p style="margin: 0; color: #444; font-size: 11px;">Made by Gantavya &amp; Team</p>
        </div>
      </div>
    `,
  });
}

export async function sendOtpEmail(to: string, code: string): Promise<void> {
  const transport = createTransport();
  const from = process.env.SMTP_FROM || process.env.SMTP_USER;

  await transport.sendMail({
    from: `"Virox AI" <${from}>`,
    to,
    subject: `Your Virox AI verification code: ${code}`,
    html: `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; max-width: 480px; margin: 0 auto; background: #0f0f0f; color: #ffffff; border-radius: 12px; overflow: hidden;">
        <div style="padding: 32px 32px 24px;">
          <div style="display: flex; align-items: center; gap: 10px; margin-bottom: 24px;">
            <span style="font-size: 16px; font-weight: 600; letter-spacing: -0.3px;">Virox AI</span>
          </div>
          <h2 style="margin: 0 0 8px; font-size: 22px; font-weight: 700;">Verify your email</h2>
          <p style="margin: 0 0 28px; color: #888; font-size: 14px; line-height: 1.5;">
            Enter this code to complete your sign up. It expires in 10 minutes.
          </p>
          <div style="background: #1a1a1a; border: 1px solid #2a2a2a; border-radius: 10px; padding: 20px; text-align: center; margin-bottom: 24px;">
            <span style="font-size: 36px; font-weight: 700; letter-spacing: 10px; font-family: monospace;">${code}</span>
          </div>
          <p style="margin: 0; color: #555; font-size: 12px;">
            If you didn't request this, you can safely ignore this email.
          </p>
        </div>
        <div style="border-top: 1px solid #1a1a1a; padding: 16px 32px; text-align: center;">
          <p style="margin: 0; color: #444; font-size: 11px;">Made by Gantavya &amp; Team</p>
        </div>
      </div>
    `,
  });
}
