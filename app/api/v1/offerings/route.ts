import { and, asc, count, eq, ilike, isNull, type SQL } from "drizzle-orm";
import { z } from "zod";
import { getDb, schema } from "@/db/client";
import { json, likePattern, paged, paginationQuery, readQuery, route } from "@/lib/http";
import { localize, requestLanguage } from "@/lib/i18n";

const { offerings, temples } = schema;

/**
 * GET /api/v1/offerings?temple=&kind=&q=&page=&limit= — Bhet: chadhava, prasad and
 * daan that can be offered on their own (puja add-ons are returned with the puja).
 */
export const GET = route(async (req) => {
  const q = readQuery(
    req,
    z.object({
      ...paginationQuery,
      q: z.string().trim().max(100).optional(),
      temple: z.string().max(160).optional(),
      kind: z.enum(["chadhava", "prasad", "daan", "bhet"]).optional(),
    }),
  );
  const where: SQL[] = [eq(offerings.isActive, true), isNull(offerings.pujaId)];
  if (q.q) where.push(ilike(offerings.name, likePattern(q.q)));
  if (q.temple) where.push(eq(temples.slug, q.temple));
  if (q.kind) where.push(eq(offerings.kind, q.kind));
  const lang = requestLanguage(req);
  const db = await getDb();
  const [rows, [{ total }]] = await Promise.all([
    db
      .select({ offering: offerings, temple: { slug: temples.slug, name: temples.name, city: temples.city, translations: temples.translations } })
      .from(offerings)
      .leftJoin(temples, eq(temples.id, offerings.templeId))
      .where(and(...where))
      .orderBy(asc(offerings.sortOrder), asc(offerings.name))
      .limit(q.limit)
      .offset((q.page - 1) * q.limit),
    db.select({ total: count() }).from(offerings).leftJoin(temples, eq(temples.id, offerings.templeId)).where(and(...where)),
  ]);
  const data = rows.map((r) => ({
    ...localize(r.offering, lang),
    temple: r.temple?.slug ? localize(r.temple, lang) : null,
  }));
  return json(paged(data, q.page, q.limit, total));
});
