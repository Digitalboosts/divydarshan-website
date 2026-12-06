// Read-side queries shared by several public endpoints.

import { and, asc, count, desc, eq, exists, gt, ilike, inArray, or, sql, type SQL } from "drizzle-orm";
import type { Db } from "@/db/client";
import { schema } from "@/db/client";
import { likePattern } from "./http";
import { localize, type Language } from "./i18n";

const { pujas, pujaPackages, pujaEvents, deities, temples, pujaCategories, reviews } = schema;

export type PujaFilters = {
  q?: string;
  deity?: string;
  temple?: string;
  category?: string;
  featured?: boolean;
  upcoming?: boolean;
};

const nullableNumber = (v: unknown) => (v === null || v === undefined ? null : Number(v));

const openEvent = (now: Date) =>
  and(eq(pujaEvents.pujaId, pujas.id), eq(pujaEvents.status, "scheduled"), gt(pujaEvents.bookingClosesAt, now));

export async function listPujas(db: Db, lang: Language, filters: PujaFilters, page: number, limit: number) {
  const now = new Date();
  const where: SQL[] = [eq(pujas.isActive, true)];
  if (filters.q) {
    const p = likePattern(filters.q);
    where.push(or(ilike(pujas.title, p), ilike(pujas.subtitle, p), ilike(temples.name, p))!);
  }
  if (filters.deity) where.push(eq(deities.slug, filters.deity));
  if (filters.temple) where.push(eq(temples.slug, filters.temple));
  if (filters.category) where.push(eq(pujaCategories.slug, filters.category));
  if (filters.featured) where.push(eq(pujas.isFeatured, true));
  if (filters.upcoming) where.push(exists(db.select({ one: sql`1` }).from(pujaEvents).where(openEvent(now))));

  const nextStart = sql<Date | null>`(select min(${pujaEvents.startsAt}) from ${pujaEvents}
    where ${pujaEvents.pujaId} = ${pujas.id} and ${pujaEvents.status} = 'scheduled'
    and ${pujaEvents.bookingClosesAt} > ${now})`;

  const base = () =>
    db
      .select({
        puja: pujas,
        deity: { slug: deities.slug, name: deities.name, translations: deities.translations },
        temple: { slug: temples.slug, name: temples.name, city: temples.city, translations: temples.translations },
        category: { slug: pujaCategories.slug, name: pujaCategories.name, translations: pujaCategories.translations },
        startingPrice: sql<number | null>`(select min(${pujaPackages.price}) from ${pujaPackages}
          where ${pujaPackages.pujaId} = ${pujas.id} and ${pujaPackages.isActive})`.mapWith(nullableNumber),
        devoteesBooked: sql<number>`(select coalesce(sum(${pujaEvents.bookedCount}), 0) from ${pujaEvents}
          where ${pujaEvents.pujaId} = ${pujas.id})`.mapWith(Number),
      })
      .from(pujas)
      .leftJoin(deities, eq(deities.id, pujas.deityId))
      .leftJoin(temples, eq(temples.id, pujas.templeId))
      .leftJoin(pujaCategories, eq(pujaCategories.id, pujas.categoryId));

  const [rows, [{ total }]] = await Promise.all([
    base()
      .where(and(...where))
      .orderBy(sql`${nextStart} asc nulls last`, desc(pujas.isFeatured), desc(pujas.createdAt))
      .limit(limit)
      .offset((page - 1) * limit),
    db
      .select({ total: count() })
      .from(pujas)
      .leftJoin(deities, eq(deities.id, pujas.deityId))
      .leftJoin(temples, eq(temples.id, pujas.templeId))
      .leftJoin(pujaCategories, eq(pujaCategories.id, pujas.categoryId))
      .where(and(...where)),
  ]);

  const ids = rows.map((r) => r.puja.id);
  const nextEvents = ids.length
    ? await db
        .selectDistinctOn([pujaEvents.pujaId], {
          pujaId: pujaEvents.pujaId,
          id: pujaEvents.id,
          startsAt: pujaEvents.startsAt,
          bookingClosesAt: pujaEvents.bookingClosesAt,
          occasion: pujaEvents.occasion,
        })
        .from(pujaEvents)
        .where(
          and(inArray(pujaEvents.pujaId, ids), eq(pujaEvents.status, "scheduled"), gt(pujaEvents.bookingClosesAt, now)),
        )
        .orderBy(pujaEvents.pujaId, asc(pujaEvents.startsAt))
    : [];
  const nextByPuja = new Map(nextEvents.map(({ pujaId, ...e }) => [pujaId, e]));

  const data = rows.map((r) => {
    const p = localize(r.puja, lang);
    return {
      id: p.id,
      slug: p.slug,
      title: p.title,
      subtitle: p.subtitle,
      image: p.images[0] ?? null,
      tags: p.tags,
      isFeatured: p.isFeatured,
      deity: r.deity?.slug ? localize(r.deity, lang) : null,
      temple: r.temple?.slug ? localize(r.temple, lang) : null,
      category: r.category?.slug ? localize(r.category, lang) : null,
      startingPrice: r.startingPrice,
      devoteesBooked: r.devoteesBooked,
      nextEvent: nextByPuja.get(p.id) ?? null,
    };
  });
  return { data, total };
}

export async function ratingSummary(db: Db, where: { pujaId?: string; productId?: string }) {
  const cond = where.pujaId ? eq(reviews.pujaId, where.pujaId) : eq(reviews.productId, where.productId!);
  const [row] = await db
    .select({
      count: count(),
      average: sql<number | null>`round(avg(${reviews.rating})::numeric, 2)`.mapWith(nullableNumber),
    })
    .from(reviews)
    .where(and(cond, eq(reviews.isApproved, true)));
  return { count: row?.count ?? 0, average: row?.average ?? null };
}

