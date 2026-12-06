// Sends login codes by email. Provider is chosen with EMAIL_PROVIDER:
//   console  development only: the code is printed to the server log
//   smtp     any SMTP mailbox, e.g. Google Workspace (smtp.gmail.com + an App Password)

import nodemailer, { type Transporter } from "nodemailer";
import { env } from "./env";

let transport: Transporter | undefined;

function smtp(): Transporter {
  if (!transport) {
    const { host, port, user, pass } = env.smtp();
    transport = nodemailer.createTransport({ host, port, secure: port === 465, auth: { user, pass } });
  }
  return transport;
}

const escape = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

export async function sendOtpEmail(email: string, code: string, name?: string | null): Promise<void> {
  if (env.emailProvider() === "console") {
    console.info(`[email:console] OTP for ${email}: ${code}`);
    return;
  }
  const hello = name ? `Namaste ${name},` : "Namaste,";
  await smtp().sendMail({
    from: env.smtp().from,
    to: email,
    subject: `${code} is your Divy Darshan login code`,
    text: `${hello}\n\nYour Divy Darshan login code is ${code}. It is valid for 5 minutes.\n\nIf you did not ask for this code, you can ignore this email.\n\n— Divy Darshan`,
    html: `<div style="font-family:Arial,sans-serif;max-width:480px;margin:auto;padding:24px;color:#2b2118">
  <h2 style="color:#c2410c;margin:0 0 16px">Divy Darshan</h2>
  <p>${escape(hello)}</p>
  <p>Your login code is</p>
  <p style="font-size:32px;font-weight:bold;letter-spacing:8px;margin:8px 0 16px">${code}</p>
  <p style="color:#6b5e52">It is valid for 5 minutes. If you did not ask for this code, you can ignore this email.</p>
</div>`,
  });
}
