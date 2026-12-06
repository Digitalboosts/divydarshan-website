// Logout from the old JavaScript: ends the session (as /api/v1/auth/logout).
import { NextResponse } from "next/server";
import { clearSessionCookie, endSession } from "@/lib/auth";
import { legacyRoute } from "@/lib/legacy";

export const POST = legacyRoute(async (req) => {
  await endSession(req);
  return clearSessionCookie(NextResponse.json({ response: { loggedOut: true }, status: 200 }));
});
