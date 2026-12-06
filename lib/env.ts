// Server configuration from environment variables (see .env.example for every key).
// Read lazily so a missing optional key only matters to the feature that needs it.

const isProd = process.env.NODE_ENV === "production";

function list(value: string | undefined): string[] {
  return (value ?? "")
    .split(",")
    .map((v) => v.trim())
    .filter(Boolean);
}

function int(value: string | undefined, fallback: number): number {
  const n = Number.parseInt(value ?? "", 10);
  return Number.isFinite(n) ? n : fallback;
}

function required(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is not set (see .env.example).`);
  return value;
}

// The Daily Darshan WhatsApp channel (public link); WHATSAPP_COMMUNITY_URL overrides it.
const DEFAULT_WHATSAPP_COMMUNITY_URL = "https://whatsapp.com/channel/0029Vb9haw0JJhzf7VlFQO1J";

export const env = {
  isProd,

  /** Secret used to hash OTP codes. Any long random string. */
  otpSecret(): string {
    const value = process.env.OTP_SECRET;
    if (value) return value;
    if (isProd) throw new Error("OTP_SECRET is not set (see .env.example).");
    return "dev-only-otp-secret";
  },

  /** Email addresses (any case) that become admins when they log in. */
  adminEmails(): string[] {
    return list(process.env.ADMIN_EMAILS).map((e) => e.toLowerCase());
  },

  /** "console" (dev: code printed to the server log) or "smtp". */
  emailProvider(): "console" | "smtp" {
    const value = (process.env.EMAIL_PROVIDER ?? "console").toLowerCase();
    if (value !== "console" && value !== "smtp") throw new Error(`Unknown EMAIL_PROVIDER "${value}".`);
    if (isProd && value === "console") {
      throw new Error('EMAIL_PROVIDER must be "smtp" in production; "console" only logs the code.');
    }
    return value;
  },
  smtp(): { host: string; port: number; user: string; pass: string; from: string } {
    const user = required("SMTP_USER");
    return {
      host: process.env.SMTP_HOST || "smtp.gmail.com",
      port: int(process.env.SMTP_PORT, 465),
      user,
      // Google shows App Passwords in groups of four ("abcd efgh ijkl mnop").
      pass: required("SMTP_PASS").replace(/\s+/g, ""),
      from: process.env.EMAIL_FROM || `Divy Darshan <${user}>`,
    };
  },

  /** "mock" (dev: no real money) or "razorpay". */
  paymentProvider(): "mock" | "razorpay" {
    const value = (process.env.PAYMENT_PROVIDER ?? "mock").toLowerCase();
    if (value !== "mock" && value !== "razorpay") throw new Error(`Unknown PAYMENT_PROVIDER "${value}".`);
    if (isProd && value === "mock") {
      throw new Error('PAYMENT_PROVIDER must be "razorpay" in production; "mock" accepts any payment.');
    }
    return value;
  },
  razorpay(): { keyId: string; keySecret: string; webhookSecret: string } {
    return {
      keyId: required("RAZORPAY_KEY_ID"),
      keySecret: required("RAZORPAY_KEY_SECRET"),
      webhookSecret: required("RAZORPAY_WEBHOOK_SECRET"),
    };
  },

  /** Shipping charge in paise for orders with physical items, and the free-shipping threshold. */
  shippingFee(): number {
    return int(process.env.SHIPPING_FEE_PAISE, 0);
  },
  freeShippingAbove(): number {
    return int(process.env.FREE_SHIPPING_ABOVE_PAISE, 0);
  },

  /** Invite link of the WhatsApp community (Daily Darshan), e.g. https://chat.whatsapp.com/… */
  whatsappCommunityUrl(): string | undefined {
    const url = process.env.WHATSAPP_COMMUNITY_URL?.trim() || DEFAULT_WHATSAPP_COMMUNITY_URL;
    return /^https:\/\//.test(url) ? url : undefined;
  },

  /** Public address of the site (SITE_URL, else Vercel's production domain), if known. */
  siteUrl(): string | undefined {
    const url =
      process.env.SITE_URL ||
      (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "");
    return url ? url.replace(/\/+$/, "") : undefined;
  },

  /** Vercel Cron sends `Authorization: Bearer $CRON_SECRET`. */
  cronSecret(): string | undefined {
    return process.env.CRON_SECRET;
  },
};
