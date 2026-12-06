import { and, asc, desc, eq, isNull } from "drizzle-orm";
import { getDb, schema } from "@/db/client";
import { listPujas } from "@/lib/catalog";
import { json, route } from "@/lib/http";
import { localizeAll, requestLanguage } from "@/lib/i18n";

const { reviews, offerings, temples, pujas } = schema;

/** GET /api/v1/home — everything the home page shows, in one request: pujas and bhet. */
export const GET = route(async (req) => {
  const lang = requestLanguage(req);
  const db = await getDb();

  const [upcoming, bhet, testimonials, activePujas, activeBhet] = await Promise.all([
    listPujas(db, lang, { upcoming: true }, 1, 8),
    db
      .select({ offering: offerings, temple: { slug: temples.slug, name: temples.name, city: temples.city } })
      .from(offerings)
      .leftJoin(temples, eq(temples.id, offerings.templeId))
      .where(and(eq(offerings.isActive, true), isNull(offerings.pujaId)))
      .orderBy(asc(offerings.sortOrder), asc(offerings.name))
      .limit(8),
    db
      .select({ id: reviews.id, displayName: reviews.displayName, city: reviews.city, rating: reviews.rating, text: reviews.text })
      .from(reviews)
      .where(and(eq(reviews.isApproved, true), eq(reviews.isFeatured, true)))
      .orderBy(desc(reviews.createdAt))
      .limit(10),
    db.$count(pujas, eq(pujas.isActive, true)),
    db.$count(offerings, and(eq(offerings.isActive, true), isNull(offerings.pujaId))),
  ]);

  const localizedBhet = localizeAll(
    bhet.map((r) => r.offering),
    lang,
  );
  return json({
    upcomingPujas: upcoming.data,
    bhet: localizedBhet.map((o, i) => ({ ...o, temple: bhet[i]!.temple?.slug ? bhet[i]!.temple : null })),
    testimonials,
    stats: { activePujas, activeBhet },
  });
});
