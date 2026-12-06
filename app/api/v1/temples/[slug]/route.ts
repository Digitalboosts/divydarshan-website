import { and, asc, eq, isNull } from "drizzle-orm";
import { getDb, schema } from "@/db/client";
import { listPujas } from "@/lib/catalog";
import { json, notFound, route } from "@/lib/http";
import { localize, localizeAll, requestLanguage } from "@/lib/i18n";

const { temples, offerings } = schema;
type Ctx = { params: Promise<{ slug: string }> };

/** GET /api/v1/temples/:slug — temple with its pujas and offerings (chadhava / bhet). */
export const GET = route<Ctx>(async (req, ctx) => {
  const { slug } = await ctx.params;
  const lang = requestLanguage(req);
  const db = await getDb();
  const [temple] = await db
    .select()
    .from(temples)
    .where(and(eq(temples.slug, slug), eq(temples.isActive, true)))
    .limit(1);
  if (!temple) throw notFound("Temple not found.");
  const [pujaList, offeringRows] = await Promise.all([
    listPujas(db, lang, { temple: slug }, 1, 50),
    db
      .select()
      .from(offerings)
      .where(and(eq(offerings.templeId, temple.id), isNull(offerings.pujaId), eq(offerings.isActive, true)))
      .orderBy(asc(offerings.sortOrder)),
  ]);
  return json({ temple: localize(temple, lang), pujas: pujaList.data, offerings: localizeAll(offeringRows, lang) });
});
