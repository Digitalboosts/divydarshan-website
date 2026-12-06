import { NextResponse } from "next/server";
import { clearSessionCookie, endSession } from "@/lib/auth";
import { route } from "@/lib/http";

/** POST /api/v1/auth/logout — ends the current session. */
export const POST = route(async (req) => {
  await endSession(req);
  return clearSessionCookie(NextResponse.json({ loggedOut: true }));
});
