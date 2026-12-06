import { NextResponse } from "next/server";
import { z } from "zod";
import { createSession, publicUser, setSessionCookie, verifyOtp } from "@/lib/auth";
import { readJson, route } from "@/lib/http";
import { normalizeIndianPhone } from "@/lib/phone";

/**
 * POST /api/v1/auth/otp/verify  { phone, code, name? }
 * Logs in (creating the account on first login). Sets the session cookie and also
 * returns the token for apps that use `Authorization: Bearer`.
 */
export const POST = route(async (req) => {
  const body = await readJson(
    req,
    z.object({
      phone: z.string().min(10).max(20),
      code: z.string().regex(/^\d{6}$/, "Enter the 6-digit code."),
      name: z.string().trim().min(1).max(80).optional(),
    }),
  );
  const phone = normalizeIndianPhone(body.phone);
  const user = await verifyOtp(phone, body.code, body.name);
  const { token, expiresAt } = await createSession(user.id, req);
  const res = NextResponse.json({ user: publicUser(user), token, expiresAt });
  return setSessionCookie(res, token, expiresAt);
});
