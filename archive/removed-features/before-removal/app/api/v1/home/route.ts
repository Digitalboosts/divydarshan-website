import { and, asc, desc, eq, gte, lte } from "drizzle-orm";
import { getDb, schema } from "@/db/client";
import { listPujas } from "@/lib/catalog";
import { json, route } from "@/lib/http";
import { localizeAll, requestLanguage } from "@/lib/i18n";

const { products, blogs, reviews, festivals, pujas } = schema;

/** GET /api/v1/home — everything the home page shows, in one request. */
export const GET = route(async (req) => {
  const lang = requestLanguage(req);
  const db = await getDb();
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());
  const in30 = new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10);

  const [upcoming, featuredProducts, latestBlogs, testimonials, upcomingFestivals, stats] = await Promise.all([
    listPujas(db, lang, { upcoming: true }, 1, 8),
    db.select().from(products).where(and(eq(products.isActive, true), eq(products.isFeatured, true))).orderBy(desc(products.createdAt)).limit(8),
    db
      .select({ id: blogs.id, slug: blogs.slug, title: blogs.title, excerpt: blogs.excerpt, coverImage: blogs.coverImage, readMinutes: blogs.readMinutes, publishedAt: blogs.publishedAt, translations: blogs.translations })
      .from(blogs)
      .where(and(eq(blogs.status, "published"), lte(blogs.publishedAt, new Date())))
      .orderBy(desc(blogs.publishedAt))
      .limit(6),
    db
      .select({ id: reviews.id, displayName: reviews.displayName, city: reviews.city, rating: reviews.rating, text: reviews.text })
      .from(reviews)
      .where(and(eq(reviews.isApproved, true), eq(reviews.isFeatured, true)))
      .orderBy(desc(reviews.createdAt))
      .limit(10),
    db
      .select()
      .from(festivals)
      .where(and(eq(festivals.isActive, true), gte(festivals.date, today), lte(festivals.date, in30)))
      .orderBy(asc(festivals.date))
      .limit(6),
    db.$count(pujas, eq(pujas.isActive, true)),
  ]);

  return json({
    upcomingPujas: upcoming.data,
    featuredProducts: localizeAll(featuredProducts, lang),
    latestBlogs: localizeAll(latestBlogs, lang),
    testimonials,
    upcomingFestivals: localizeAll(upcomingFestivals, lang),
    stats: { activePujas: stats },
  });
});
