// Sends OTP codes by SMS. Provider is chosen with SMS_PROVIDER:
//   console  development only: the code is printed to the server log
//   msg91    MSG91 OTP API (DLT-approved template with an ##OTP## variable)

import { env } from "./env";

export async function sendOtpSms(phoneE164: string, code: string): Promise<void> {
  const provider = env.smsProvider();

  if (provider === "console") {
    console.info(`[sms:console] OTP for ${phoneE164}: ${code}`);
    return;
  }

  const { authKey, templateId } = env.msg91();
  const url = new URL("https://control.msg91.com/api/v5/otp");
  url.searchParams.set("template_id", templateId);
  url.searchParams.set("mobile", phoneE164.replace(/^\+/, ""));
  url.searchParams.set("otp", code);
  const res = await fetch(url, {
    method: "POST",
    headers: { authkey: authKey, "content-type": "application/json" },
    body: JSON.stringify({}),
  });
  const body = (await res.json().catch(() => ({}))) as { type?: string; message?: string };
  if (!res.ok || body.type === "error") {
    throw new Error(`MSG91 rejected the OTP request: ${body.message ?? res.status}`);
  }
}
