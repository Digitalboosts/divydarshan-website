// The options of the Filters panel on /puja and /bhet (deities, benefits, tithis, days).
import { filterOptions, languageOf } from "@/lib/listing";

export async function GET(req: Request) {
  const body = await filterOptions(languageOf(req), new URL(req.url).searchParams.get("eventType"));
  return Response.json(body, { headers: { "Cache-Control": "public, max-age=300" } });
}
