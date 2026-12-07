// Answers for the reference pages' own JavaScript (the login modal and user state), which
// calls the old backend's paths and reads the old backend's answer shapes. These routes
// (app/api/authentication/*, app/api/user/*) run on Divy Darshan's own login: the same
// OTP codes, users and session cookie as /api/v1/auth.
//
// Shapes the old JavaScript reads:
//   success  { response: ... } with HTTP 200 (201 for user/register/v2)
//   error    { error: "<message>", message: "<message>" }: the message must be a string;
//            the login modal looks for "expired" / "incorrect" in it, and for HTTP 429.

import { eq } from "drizzle-orm";
import { ZodError } from "zod";
import { getDb, schema } from "@/db/client";
import type { SessionUser } from "./auth";
import { ApiError } from "./http";

/** Old backend's id for phone login (authType). */
export const AUTH_TYPE_PHONE = "1766";

type Handler = (req: import("next/server").NextRequest) => Promise<Response>;

export function legacyRoute(fn: Handler): Handler {
  return async (req) => {
    try {
      return await fn(req);
    } catch (err) {
      return legacyError(err);
    }
  };
}

export function legacyError(err: unknown): Response {
  let status = 500;
  let message = "Something went wrong. Please try again.";
  if (err instanceof ApiError) {
    status = err.status;
    message = err.message;
  } else if (err instanceof ZodError) {
    status = 400;
    message = err.issues[0]?.message ?? "Some fields are missing or invalid.";
  } else {
    console.error("[legacy api] unexpected error", err);
  }
  return Response.json({ error: message, message }, { status, headers: { "Cache-Control": "no-store" } });
}

export function legacyJson(response: unknown, status = 200): Response {
  return Response.json({ response, status }, { status, headers: { "Cache-Control": "no-store" } });
}

async function savedAddresses(userId: string) {
  const db = await getDb();
  const rows = await db.select().from(schema.addresses).where(eq(schema.addresses.userId, userId));
  rows.sort((a, b) => Number(b.isDefault) - Number(a.isDefault));
  return rows.map((a) => ({
    userSavedAddID: a.id,
    alias: null,
    address: [a.line1, a.line2, a.landmark].filter(Boolean).join(", "),
    city: a.city,
    state: a.state,
    pin: a.pincode,
    country: "India",
  }));
}

/** The user in the old backend's shape: { authType, authID, isLoggedIn, User, User_Config }. */
export async function legacyUserAuth(user: SessionUser) {
  return {
    authType: AUTH_TYPE_PHONE,
    authID: user.email ?? user.phone,
    isLoggedIn: true,
    User: legacyUser(user),
    User_Config: {
      uid: user.id,
      UserSavedAddresses: await savedAddresses(user.id),
      preferredUPIApp: null,
      UserMetric: {},
    },
  };
}

export function legacyUser(user: SessionUser) {
  return {
    name: user.name,
    gotra: user.gotra,
    offeringNames: [],
    dp: null,
    altContact: null,
    language: user.language,
  };
}
