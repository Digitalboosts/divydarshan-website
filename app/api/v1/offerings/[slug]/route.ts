import { and, eq } from "drizzle-orm";
import { getDb, schema } from "@/db/client";
import { json, notFound, route } from "@/lib/http";
import { localize, requestLanguage } from "@/lib/i18n";

const { offerings, temples } = schema;
type Ctx = { params: Promise<{ slug: string }> };

/** GET /api/v1/offerings/:slug */
export const GET = route<Ctx>(async (req, ctx) => {
  const { slug } = await ctx.params;
  const lang = requestLanguage(req);
  const db = await getDb();
  const [row] = await db
    .select({ offering: offerings, temple: temples })
    .from(offerings)
    .leftJoin(temples, eq(temples.id, offerings.templeId))
    .where(and(eq(offerings.slug, slug), eq(offerings.isActive, true)))
    .limit(1);
  if (!row) throw notFound("Offering not found.");
  return json({ offering: localize(row.offering, lang), temple: row.temple ? localize(row.temple, lang) : null });
});
