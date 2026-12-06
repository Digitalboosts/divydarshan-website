import { z } from "zod";
import { sendOtp } from "@/lib/auth";
import { clientIp, json, readJson, route } from "@/lib/http";
import { normalizeIndianPhone } from "@/lib/phone";

/**
 * POST /api/v1/auth/otp/send  { phone }
 * Sends a 6-digit login code by SMS. With SMS_PROVIDER=console (development) the
 * response also contains `devCode`.
 */
export const POST = route(async (req) => {
  const body = await readJson(req, z.object({ phone: z.string().min(10).max(20) }));
  const phone = normalizeIndianPhone(body.phone);
  const result = await sendOtp(phone, clientIp(req));
  return json({ sent: true, phone, ...result });
});
