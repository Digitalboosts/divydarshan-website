// Login modal, step 2: check the OTP and log in (session cookie, as /api/v1/auth/otp/verify).
// Body { contact, otp, requestId, ... }. Answer for a user with a name:
// { response: { userAuth: { authType, authID, isLoggedIn, User, User_Config } } };
// for a new user (no name yet): { response: { newUserAuth: { accessToken } } }, after which
// the modal asks for the name and sends it to /api/user/register/v2.
import { NextResponse } from "next/server";
import { z } from "zod";
import { createSession, setSessionCookie, verifyOtp } from "@/lib/auth";
import { ApiError, readJson } from "@/lib/http";
import { legacyRoute, legacyUserAuth } from "@/lib/legacy";
import { normalizeIndianPhone } from "@/lib/phone";

export const POST = legacyRoute(async (req) => {
  const body = await readJson(req, z.object({ contact: z.string().min(10).max(20), otp: z.string().trim() }));
  const phone = normalizeIndianPhone(body.contact);
  if (!/^\d{6}$/.test(body.otp)) throw new ApiError(400, "bad_request", "The OTP is incorrect.");
  let user;
  try {
    user = await verifyOtp(phone, body.otp);
  } catch (err) {
    // The modal recognises "incorrect" (and "expired", and HTTP 429).
    if (err instanceof ApiError && /not correct/.test(err.message)) {
      throw new ApiError(400, err.code, "The OTP is incorrect.");
    }
    throw err;
  }
  const { token, expiresAt } = await createSession(user.id, req);
  const response = user.name
    ? { userAuth: await legacyUserAuth(user) }
    : { newUserAuth: { accessToken: token } };
  const res = NextResponse.json({ response, status: 200 }, { headers: { "Cache-Control": "no-store" } });
  return setSessionCookie(res, token, expiresAt);
});
