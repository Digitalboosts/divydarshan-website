import { z } from "zod";
import { normalizeEmail, sendOtp } from "@/lib/auth";
import { env } from "@/lib/env";
import { clientIp, json, readJson, route } from "@/lib/http";

/**
 * POST /api/v1/auth/otp/send  { email, lang?, next? }
 * Emails a 6-digit login code (in Hindi for lang "hi"), with a button to /user/login that
 * fills it in and then goes to `next` (a path on this site). With EMAIL_PROVIDER=console
 * (development) the response also contains `devCode`.
 */
export const POST = route(async (req) => {
  const body = await readJson(
    req,
    z.object({
      email: z.string().min(3).max(254),
      lang: z.string().max(5).optional(),
      next: z.string().max(500).optional(),
    }),
  );
  const email = normalizeEmail(body.email);
  const next = body.next && /^\/(?![/\\])/.test(body.next) ? body.next : undefined;
  const result = await sendOtp(email, clientIp(req), {
    lang: body.lang,
    next,
    origin: env.siteUrl() ?? req.nextUrl.origin,
  });
  return json({ sent: true, email, ...result });
});
