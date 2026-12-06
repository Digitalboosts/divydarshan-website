import { z } from "zod";
import { normalizeEmail, sendOtp } from "@/lib/auth";
import { clientIp, json, readJson, route } from "@/lib/http";

/**
 * POST /api/v1/auth/otp/send  { email }
 * Emails a 6-digit login code. With EMAIL_PROVIDER=console (development) the
 * response also contains `devCode`.
 */
export const POST = route(async (req) => {
  const body = await readJson(req, z.object({ email: z.string().min(3).max(254) }));
  const email = normalizeEmail(body.email);
  const result = await sendOtp(email, clientIp(req));
  return json({ sent: true, email, ...result });
});
