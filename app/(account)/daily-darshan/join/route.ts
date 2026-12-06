import { NextResponse, type NextRequest } from "next/server";
import { env } from "@/lib/env";
import { langOf, withLang } from "../../_lib/text";

/**
 * GET /daily-darshan/join[?lang=]: every "Join" button on the site comes here, so the
 * WhatsApp community link is set in one place (WHATSAPP_COMMUNITY_URL). Until it is set,
 * back to the Daily Darshan page, which then says the link is coming soon.
 */
export function GET(req: NextRequest) {
  const url = env.whatsappCommunityUrl();
  if (url) return NextResponse.redirect(url, 302);
  const lang = langOf(req.nextUrl.searchParams.get("lang") ?? undefined);
  return NextResponse.redirect(new URL(withLang("/daily-darshan", lang) + "#join", req.url), 302);
}
