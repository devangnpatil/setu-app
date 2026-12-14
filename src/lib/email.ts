import nodemailer from "nodemailer";

export async function sendPasswordResetEmail(email: string, token: string) {
  const host = process.env.SMTP_HOST;
  const port = Number(process.env.SMTP_PORT ?? "587");
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASSWORD;
  const from = process.env.EMAIL_FROM;
  const appUrl = process.env.APP_URL;

  if (!host || !user || !pass || !from || !appUrl) {
    throw new Error("SMTP environment variables are not configured");
  }

  const transporter = nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    auth: { user, pass },
  });

  const resetUrl = `${appUrl}/reset-password?token=${encodeURIComponent(token)}`;

  await transporter.sendMail({
    from,
    to: email,
    subject: "Reset your Setu password",
    text: `Reset your Setu password using this link: ${resetUrl}\n\nThis link expires in 30 minutes.`,
    html: `<p>Reset your Setu password using this link:</p><p><a href="${resetUrl}">${resetUrl}</a></p><p>This link expires in 30 minutes.</p>`,
  });
}

