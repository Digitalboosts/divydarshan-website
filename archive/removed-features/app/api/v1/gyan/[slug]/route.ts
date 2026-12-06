import { and, eq } from "drizzle-orm";
import { getDb, schema } from "@/db/client";
import { json, notFound, route } from "@/lib/http";
import { localize, requestLanguage } from "@/lib/i18n";

const { gyanArticles, deities } = schema;
type Ctx = { params: Promise<{ slug: string }> };

/** GET /api/v1/gyan/:slug — the full aarti / chalisa / stotra / mantra. */
export const GET = route<Ctx>(async (req, ctx) => {
  const { slug } = await ctx.params;
  const lang = requestLanguage(req);
  const db = await getDb();
  const [row] = await db
    .select({ article: gyanArticles, deity: deities })
    .from(gyanArticles)
    .leftJoin(deities, eq(deities.id, gyanArticles.deityId))
    .where(and(eq(gyanArticles.slug, slug), eq(gyanArticles.status, "published")))
    .limit(1);
  if (!row) throw notFound("Article not found.");
  return json({ article: localize(row.article, lang), deity: row.deity ? localize(row.deity, lang) : null });
});
