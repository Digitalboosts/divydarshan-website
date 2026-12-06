import { and, asc, desc, eq, gt } from "drizzle-orm";
import { getDb, schema } from "@/db/client";
import { ratingSummary } from "@/lib/catalog";
import { json, notFound, route } from "@/lib/http";
import { localize, localizeAll, requestLanguage } from "@/lib/i18n";

const { pujas, pujaPackages, pujaEvents, deities, temples, pujaCategories, offerings, reviews } = schema;
type Ctx = { params: Promise<{ slug: string }> };

/**
 * GET /api/v1/pujas/:slug — everything the puja page and booking form need:
 * packages, bookable dates (with seats left), add-on offerings, rating and reviews.
 */
export const GET = route<Ctx>(async (req, ctx) => {
  const { slug } = await ctx.params;
  const lang = requestLanguage(req);
  const db = await getDb();
  const [row] = await db
    .select({ puja: pujas, deity: deities, temple: temples, category: pujaCategories })
    .from(pujas)
    .leftJoin(deities, eq(deities.id, pujas.deityId))
    .leftJoin(temples, eq(temples.id, pujas.templeId))
    .leftJoin(pujaCategories, eq(pujaCategories.id, pujas.categoryId))
    .where(and(eq(pujas.slug, slug), eq(pujas.isActive, true)))
    .limit(1);
  if (!row) throw notFound("Puja not found.");
  const pujaId = row.puja.id;

  const [packages, events, addOns, rating, recentReviews] = await Promise.all([
    db
      .select()
      .from(pujaPackages)
      .where(and(eq(pujaPackages.pujaId, pujaId), eq(pujaPackages.isActive, true)))
      .orderBy(asc(pujaPackages.sortOrder), asc(pujaPackages.price)),
    db
      .select()
      .from(pujaEvents)
      .where(and(eq(pujaEvents.pujaId, pujaId), eq(pujaEvents.status, "scheduled"), gt(pujaEvents.bookingClosesAt, new Date())))
      .orderBy(asc(pujaEvents.startsAt))
      .limit(12),
    db
      .select()
      .from(offerings)
      .where(and(eq(offerings.pujaId, pujaId), eq(offerings.isActive, true)))
      .orderBy(asc(offerings.sortOrder)),
    ratingSummary(db, { pujaId }),
    db
      .select({ id: reviews.id, displayName: reviews.displayName, city: reviews.city, rating: reviews.rating, text: reviews.text, createdAt: reviews.createdAt })
      .from(reviews)
      .where(and(eq(reviews.pujaId, pujaId), eq(reviews.isApproved, true)))
      .orderBy(desc(reviews.createdAt))
      .limit(5),
  ]);

  return json({
    puja: localize(row.puja, lang),
    deity: row.deity ? localize(row.deity, lang) : null,
    temple: row.temple ? localize(row.temple, lang) : null,
    category: row.category ? localize(row.category, lang) : null,
    packages: localizeAll(packages, lang),
    events: events.map(({ videoUrl: _videoUrl, note: _note, ...e }) => ({
      ...e,
      seatsLeft: e.capacity === null ? null : Math.max(e.capacity - e.bookedCount, 0),
    })),
    addOns: localizeAll(addOns, lang),
    rating,
    reviews: recentReviews,
  });
});
