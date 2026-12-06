import { and, asc, count, eq, ilike, or, type SQL } from "drizzle-orm";
import { z } from "zod";
import { getDb, schema } from "@/db/client";
import { json, likePattern, paged, paginationQuery, readQuery, route } from "@/lib/http";
import { localizeAll, requestLanguage } from "@/lib/i18n";

const { temples } = schema;

/** GET /api/v1/temples?q=&state=&page=&limit= */
export const GET = route(async (req) => {
  const q = readQuery(req, z.object({ ...paginationQuery, q: z.string().trim().max(100).optional(), state: z.string().max(80).optional() }));
  const where: SQL[] = [eq(temples.isActive, true)];
  if (q.q) where.push(or(ilike(temples.name, likePattern(q.q)), ilike(temples.city, likePattern(q.q)))!);
  if (q.state) where.push(eq(temples.state, q.state));
  const db = await getDb();
  const [rows, [{ total }]] = await Promise.all([
    db.select().from(temples).where(and(...where)).orderBy(asc(temples.name)).limit(q.limit).offset((q.page - 1) * q.limit),
    db.select({ total: count() }).from(temples).where(and(...where)),
  ]);
  return json(paged(localizeAll(rows, requestLanguage(req)), q.page, q.limit, total));
});
