// Sends login codes by email. Provider is chosen with EMAIL_PROVIDER:
//   console  development only: the code is printed to the server log
//   smtp     any SMTP mailbox, e.g. Google Workspace (smtp.gmail.com + an App Password)
//
// The email has the code and a "Log in" button to /user/login with the email and code filled
// in. Email HTML is tables and inline styles (Gmail and Outlook drop most other CSS); the logo
// goes inside the email (cid:), so it shows without a public address for the site.

import { readFile } from "node:fs/promises";
import path from "node:path";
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

let logo: Promise<Buffer | null> | undefined;
const logoPng = () =>
  (logo ??= readFile(path.join(process.cwd(), "lib/email-assets/logo-white.png")).catch(() => null));

const escape = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

const TEXT = {
  en: {
    subject: (code: string) => `${code} is your Divy Darshan login code`,
    preheader: (code: string) => `Your login code is ${code}. It is valid for 5 minutes.`,
    title: "Your login code",
    hello: (name?: string | null) => (name ? `Namaste ${name},` : "Namaste,"),
    intro: "Use this code to log in to Divy Darshan.",
    valid: "Valid for 5 minutes",
    button: "Log in to Divy Darshan",
    or: "or tap the button to log in with the code filled in",
    safeTitle: "Keep this code to yourself",
    safe: "Divy Darshan will never ask for this code by phone, WhatsApp or email.",
    ignore: "Didn't try to log in? You can ignore this email; your account is safe.",
    tagline: "Puja & Bhet at famous temples, from your home",
    puja: "Puja",
    bhet: "Bhet",
    auto: "This is an automated email for your login. Please do not reply.",
  },
  hi: {
    subject: (code: string) => `${code} आपका दिव्य दर्शन लॉगिन कोड है`,
    preheader: (code: string) => `आपका लॉगिन कोड ${code} है। यह 5 मिनट तक मान्य है।`,
    title: "आपका लॉगिन कोड",
    hello: (name?: string | null) => (name ? `नमस्ते ${name},` : "नमस्ते,"),
    intro: "दिव्य दर्शन में लॉगिन करने के लिए यह कोड डालें।",
    valid: "5 मिनट तक मान्य",
    button: "दिव्य दर्शन में लॉगिन करें",
    or: "या बटन दबाएँ, कोड अपने आप भर जाएगा",
    safeTitle: "यह कोड किसी को न बताएँ",
    safe: "दिव्य दर्शन कभी भी फ़ोन, WhatsApp या ईमेल पर यह कोड नहीं माँगता।",
    ignore: "आपने लॉगिन नहीं किया? इस ईमेल को अनदेखा करें, आपका खाता सुरक्षित है।",
    tagline: "प्रसिद्ध मंदिरों में पूजा और भेंट, अपने घर से",
    puja: "पूजा",
    bhet: "भेंट",
    auto: "यह आपके लॉगिन के लिए अपने आप भेजा गया ईमेल है। कृपया इसका जवाब न दें।",
  },
};

export type OtpEmail = {
  name?: string | null;
  lang?: string;
  /** Site address for the button and footer links, e.g. https://divydarshan.in */
  origin: string;
  /** Where to go after logging in from the button (a path on the site). */
  next?: string;
};

function loginLink(email: string, code: string, o: OtpEmail, lang: "en" | "hi") {
  const url = new URL("/user/login", o.origin);
  url.searchParams.set("email", email);
  url.searchParams.set("code", code);
  if (lang !== "en") url.searchParams.set("lang", lang);
  if (o.next) url.searchParams.set("next", o.next);
  return url.toString();
}

function html(code: string, link: string, o: OtpEmail, t: (typeof TEXT)["en"], lang: string, hasLogo: boolean) {
  const site = (p: string) => escape(new URL((lang === "hi" ? "/hi" : "") + p, o.origin).toString());
  const font = "'Segoe UI',Roboto,Helvetica,Arial,sans-serif";
  const heading = "Georgia,'Times New Roman',serif";
  return `<!DOCTYPE html>
<html lang="${lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light only">
<title>${escape(t.subject(code))}</title>
</head>
<body style="margin:0;padding:0;background:#f4ede4;">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;">${escape(t.preheader(code))}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#f4ede4;">
<tr><td align="center" style="padding:32px 12px;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:560px;background:#ffffff;border-radius:18px;overflow:hidden;box-shadow:0 6px 24px rgba(43,29,20,0.08);">
    <tr><td align="center" bgcolor="#b8361a" style="padding:28px 24px;background:#b8361a;background-image:linear-gradient(135deg,#2c2f7a 0%,#b8361a 62%,#e0552b 100%);">
      ${
        hasLogo
          ? `<img src="cid:ddlogo" width="184" height="40" alt="Divy Darshan" style="display:block;border:0;width:184px;height:40px;color:#ffffff;font:bold 22px ${heading};">`
          : `<div style="color:#ffffff;font:bold 24px ${heading};">Divy Darshan</div>`
      }
    </td></tr>
    <tr><td style="padding:36px 40px 8px;font-family:${font};color:#2b1d14;">
      <h1 style="margin:0 0 18px;font:bold 24px ${heading};color:#2b1d14;">${escape(t.title)}</h1>
      <p style="margin:0 0 6px;font-size:16px;line-height:1.5;">${escape(t.hello(o.name))}</p>
      <p style="margin:0 0 24px;font-size:16px;line-height:1.5;color:#5c4a3d;">${escape(t.intro)}</p>
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
        <tr><td align="center" style="background:#fff6ea;border:1px dashed #e5a27c;border-radius:14px;padding:22px 12px;">
          <div style="font:bold 38px ${font};letter-spacing:12px;color:#2b1d14;padding-left:12px;">${code}</div>
          <div style="margin-top:8px;font-size:13px;color:#9a6a4c;">&#9202; ${escape(t.valid)}</div>
        </td></tr>
      </table>
      <table role="presentation" cellpadding="0" cellspacing="0" border="0" align="center" style="margin:28px auto 10px;">
        <tr><td align="center" bgcolor="#e0552b" style="border-radius:999px;background:#e0552b;">
          <a href="${escape(link)}" target="_blank" style="display:inline-block;padding:15px 36px;font:bold 16px ${font};color:#ffffff;text-decoration:none;border-radius:999px;">${escape(t.button)} &rarr;</a>
        </td></tr>
      </table>
      <p style="margin:0 0 28px;text-align:center;font-size:13px;color:#9a8574;">${escape(t.or)}</p>
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
        <tr><td style="background:#f7f5fb;border-left:4px solid #2c2f7a;border-radius:10px;padding:14px 16px;font-size:14px;line-height:1.5;color:#3d3a52;">
          <b style="color:#1b1f4b;">&#128274; ${escape(t.safeTitle)}</b><br>${escape(t.safe)}
        </td></tr>
      </table>
      <p style="margin:20px 0 28px;font-size:13px;line-height:1.5;color:#9a8574;">${escape(t.ignore)}</p>
    </td></tr>
    <tr><td align="center" bgcolor="#1b1f4b" style="background:#1b1f4b;padding:22px 24px;font-family:${font};">
      <div style="font:bold 16px ${heading};color:#ecc56a;">Divy Darshan</div>
      <div style="margin:4px 0 12px;font-size:13px;color:#c9cbe8;">${escape(t.tagline)}</div>
      <div style="font-size:13px;">
        <a href="${site("/puja")}" style="color:#ffffff;text-decoration:none;">${escape(t.puja)}</a>
        <span style="color:#6b6fa8;">&nbsp;&middot;&nbsp;</span>
        <a href="${site("/bhet")}" style="color:#ffffff;text-decoration:none;">${escape(t.bhet)}</a>
      </div>
    </td></tr>
  </table>
  <p style="margin:16px 0 0;font:12px ${font};color:#a8968a;">${escape(t.auto)}</p>
</td></tr>
</table>
</body>
</html>`;
}

export async function sendOtpEmail(email: string, code: string, o: OtpEmail): Promise<void> {
  if (env.emailProvider() === "console") {
    console.info(`[email:console] OTP for ${email}: ${code}`);
    return;
  }
  const lang = o.lang === "hi" ? "hi" : "en";
  const t = TEXT[lang];
  const link = loginLink(email, code, o, lang);
  const png = await logoPng();
  await smtp().sendMail({
    from: env.smtp().from,
    to: email,
    subject: t.subject(code),
    text: [
      t.hello(o.name),
      "",
      `${t.intro}`,
      "",
      `    ${code}`,
      `    (${t.valid})`,
      "",
      `${t.button}: ${link}`,
      "",
      `${t.safeTitle}. ${t.safe}`,
      t.ignore,
      "",
      "— Divy Darshan",
    ].join("\n"),
    html: html(code, link, o, t, lang, !!png),
    attachments: png ? [{ filename: "divy-darshan.png", content: png, cid: "ddlogo", contentDisposition: "inline" }] : [],
  });
}
