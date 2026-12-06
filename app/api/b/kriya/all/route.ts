// The puja and bhet lists asked for by the site's own JS (filters, chips, search, more).
import { languageOf, listEvents } from "@/lib/listing";

export async function GET(req: Request) {
  const body = await listEvents(languageOf(req), new URL(req.url).searchParams);
  return Response.json(body, { headers: { "Cache-Control": "public, max-age=300" } });
}
