import { and, eq } from "drizzle-orm";
import { getDb, schema } from "@/db/client";
import { json, notFound, route } from "@/lib/http";
import { localize, requestLanguage } from "@/lib/i18n";

const { festivals, deities } = schema;
type Ctx = { params: Promise<{ slug: string }> };

/** GET /api/v1/festivals/:slug */
export const GET = route<Ctx>(async (req, ctx) => {
  const { slug } = await ctx.params;
  const lang = requestLanguage(req);
  const db = await getDb();
  const [row] = await db
    .select({ festival: festivals, deity: deities })
    .from(festivals)
    .leftJoin(deities, eq(deities.id, festivals.deityId))
    .where(and(eq(festivals.slug, slug), eq(festivals.isActive, true)))
    .limit(1);
  if (!row) throw notFound("Festival not found.");
  return json({ festival: localize(row.festival, lang), deity: row.deity ? localize(row.deity, lang) : null });
});
