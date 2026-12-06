import { and, asc, count, eq, ilike, type SQL } from "drizzle-orm";
import { z } from "zod";
import { getDb, schema } from "@/db/client";
import { json, likePattern, paged, paginationQuery, readQuery, route } from "@/lib/http";
import { localize, requestLanguage } from "@/lib/i18n";

const { gyanArticles, deities } = schema;

/** GET /api/v1/gyan?type=aarti|chalisa|stotra|mantra|dharmik_gyan|katha&deity=&q=&page=&limit= (no body). */
export const GET = route(async (req) => {
  const q = readQuery(
    req,
    z.object({
      ...paginationQuery,
      type: z.enum(["aarti", "chalisa", "stotra", "mantra", "dharmik_gyan", "katha"]).optional(),
      deity: z.string().max(160).optional(),
      q: z.string().trim().max(100).optional(),
    }),
  );
  const where: SQL[] = [eq(gyanArticles.status, "published")];
  if (q.type) where.push(eq(gyanArticles.type, q.type));
  if (q.deity) where.push(eq(deities.slug, q.deity));
  if (q.q) where.push(ilike(gyanArticles.title, likePattern(q.q)));
  const lang = requestLanguage(req);
  const db = await getDb();
  const [rows, [{ total }]] = await Promise.all([
    db
      .select({
        article: {
          id: gyanArticles.id,
          slug: gyanArticles.slug,
          type: gyanArticles.type,
          title: gyanArticles.title,
          image: gyanArticles.image,
          publishedAt: gyanArticles.publishedAt,
          translations: gyanArticles.translations,
        },
        deity: { slug: deities.slug, name: deities.name, translations: deities.translations },
      })
      .from(gyanArticles)
      .leftJoin(deities, eq(deities.id, gyanArticles.deityId))
      .where(and(...where))
      .orderBy(asc(gyanArticles.title))
      .limit(q.limit)
      .offset((q.page - 1) * q.limit),
    db.select({ total: count() }).from(gyanArticles).leftJoin(deities, eq(deities.id, gyanArticles.deityId)).where(and(...where)),
  ]);
  const data = rows.map((r) => ({ ...localize(r.article, lang), deity: r.deity?.slug ? localize(r.deity, lang) : null }));
  return json(paged(data, q.page, q.limit, total));
});
