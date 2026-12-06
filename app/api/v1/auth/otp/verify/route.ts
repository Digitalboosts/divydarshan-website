import { NextResponse } from "next/server";
import { z } from "zod";
import { createSession, normalizeEmail, publicUser, setSessionCookie, verifyOtp } from "@/lib/auth";
import { readJson, route } from "@/lib/http";

/**
 * POST /api/v1/auth/otp/verify  { email, code, name? }
 * Logs in (creating the account on first login). Sets the session cookie and also
 * returns the token for apps that use `Authorization: Bearer`.
 */
export const POST = route(async (req) => {
  const body = await readJson(
    req,
    z.object({
      email: z.string().min(3).max(254),
      code: z.string().regex(/^\d{6}$/, "Enter the 6-digit code."),
      name: z.string().trim().min(1).max(80).optional(),
    }),
  );
  const user = await verifyOtp(normalizeEmail(body.email), body.code, body.name);
  const { token, expiresAt } = await createSession(user.id, req);
  const res = NextResponse.json({ user: publicUser(user), token, expiresAt });
  return setSessionCookie(res, token, expiresAt);
});
