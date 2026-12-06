// What the checkout page (/puja/registration/<package>) books, from Divy Darshan's own
// database. The saved pages send devotees to /puja/registration/<package slug>; that slug
// is the old site's and one package can belong to several pujas, so
// data/catalog/booking.json (scripts/build-catalog.py) says which pujas / sevas have it,
// and the page the devotee came from (or ?event=) says which one is meant.
//
// In the database (scripts/import-reference.ts): a puja has the page's slug and its
// packages in page order (sortOrder); a bhet offering has the slug "<seva slug>-<name>".
// Prices, availability and dates always come from the database.

import { readFile } from "node:fs/promises";
import path from "node:path";
import { and, asc, eq, gt, inArray } from "drizzle-orm";
import { getDb, schema } from "@/db/client";

type BookingItem = { ext: string; index: number; name: string; nameHi: string | null; image: string | null };
type BookingEvent = {
  section: "puja" | "bhet";
  name: string;
  nameHi: string | null;
  image: string | null;
  temple: string | null;
  city: string | null;
  page: string;
  items: BookingItem[];
};
type BookingCatalog = { packages: Record<string, string[]>; events: Record<string, BookingEvent> };

let catalog: Promise<BookingCatalog> | null = null;
function load(): Promise<BookingCatalog> {
  catalog ??= readFile(path.join(process.cwd(), "data", "catalog", "booking.json"), "utf8").then(
    (text) => JSON.parse(text) as BookingCatalog,
  );
  catalog.catch(() => (catalog = null));
  return catalog;
}

// Same as scripts/import-reference.ts.
const slugify = (s: string) =>
  s
    .normalize("NFKD")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 150) || "item";

export type BookingOption = {
  id: string;
  ext: string | null; // the reference pages' package / offering slug
  index: number;
  name: string;
  image: string | null;
  price: number; // paise
  mrp: number | null;
  maxDevotees: number;
  shipsPrasad: boolean;
};

export type BookingAddOn = {
  id: string;
  name: string;
  description: string | null;
  image: string | null;
  price: number; // paise
  mrp: number | null;
  /** "daan" = dakshina for the pandit ji; the rest are offerings to the deity. */
  kind: "chadhava" | "prasad" | "daan" | "bhet";
};

export type Booking = {
  section: "puja" | "bhet";
  slug: string;
  title: string;
  image: string | null;
  place: string | null;
  backTo: string;
  selected: number; // index of the package / offering the devotee chose
  /** Why it cannot be booked now, or null. */
  closed: null | "not_found" | "not_open" | "no_dates";
  options: BookingOption[];
  dates: { id: string; startsAt: string; occasion: string | null }[];
  /** Puja: offerings that can be added to it (the "Bhet" step). */
  addOns: BookingAddOn[];
  deity: string | null;
};

/** The puja / seva slug meant by a package slug: ?event=, else the page it was chosen on, else the first. */
function pickEvent(cat: BookingCatalog, ext: string, event?: string, referer?: string | null): string | null {
  const owners = cat.packages[ext] ?? [];
  if (event && owners.includes(event)) return event;
  if (referer) {
    try {
      const last = new URL(referer).pathname.split("/").filter(Boolean).pop();
      if (last && owners.includes(decodeURIComponent(last))) return decodeURIComponent(last);
    } catch {}
  }
  return owners[0] ?? null;
}

export async function resolveBooking(
  ext: string,
  opts: { event?: string; referer?: string | null; lang: string },
): Promise<Booking | null> {
  const cat = await load();
  const slug = pickEvent(cat, ext, opts.event, opts.referer);
  if (slug) return resolveFrom(slug, cat.events[slug]!, ext, opts);
  return ownPuja(ext, opts);
}

/**
 * A puja made in the admin panel has no saved page, so its booking link is
 * /puja/registration/<puja slug>: everything comes from the database.
 */
async function ownPuja(slug: string, opts: { lang: string }): Promise<Booking | null> {
  const db = await getDb();
  const [row] = await db
    .select({ puja: schema.pujas, temple: schema.temples })
    .from(schema.pujas)
    .leftJoin(schema.temples, eq(schema.temples.id, schema.pujas.templeId))
    .where(eq(schema.pujas.slug, slug))
    .limit(1);
  if (!row) return null;
  const ev: BookingEvent = {
    section: "puja",
    name: row.puja.title,
    nameHi: null,
    image: row.puja.images[0] ?? null,
    temple: row.temple?.name ?? null,
    city: row.temple?.city ?? null,
    page: "/puja",
    items: [],
  };
  return resolveFrom(slug, ev, slug, opts);
}

async function resolveFrom(
  slug: string,
  ev: BookingEvent,
  ext: string,
  opts: { lang: string },
): Promise<Booking> {
  const hi = opts.lang === "hi";
  const selected = ev.items.find((i) => i.ext === ext)?.index ?? 0;
  const base: Booking = {
    section: ev.section,
    slug,
    title: (hi && ev.nameHi) || ev.name,
    image: ev.image,
    place: [ev.temple, ev.city].filter(Boolean).join(", ") || null,
    backTo: (opts.lang === "en" ? "" : `/${opts.lang}`) + ev.page,
    selected,
    closed: null,
    options: [],
    dates: [],
    addOns: [],
    deity: null,
  };
  // The Hindi pages sometimes give every package the same name (the group's); use the
  // Hindi names only when they tell the packages apart.
  const hiNames = ev.items.map((i) => i.nameHi);
  const useHi = hi && hiNames.every(Boolean) && new Set(hiNames).size === hiNames.length;
  const label = (item: BookingItem | undefined, dbName: string) => (useHi && item?.nameHi) || dbName;
  const db = await getDb();

  if (ev.section === "puja") {
    const [puja] = await db.select().from(schema.pujas).where(eq(schema.pujas.slug, slug)).limit(1);
    if (!puja) return { ...base, closed: "not_found" };
    const [packages, dates, addOns, deity] = await Promise.all([
      db
        .select()
        .from(schema.pujaPackages)
        .where(and(eq(schema.pujaPackages.pujaId, puja.id), eq(schema.pujaPackages.isActive, true)))
        .orderBy(asc(schema.pujaPackages.sortOrder)),
      db
        .select()
        .from(schema.pujaEvents)
        .where(
          and(
            eq(schema.pujaEvents.pujaId, puja.id),
            eq(schema.pujaEvents.status, "scheduled"),
            gt(schema.pujaEvents.bookingClosesAt, new Date()),
          ),
        )
        .orderBy(asc(schema.pujaEvents.startsAt))
        .limit(12),
      db
        .select()
        .from(schema.offerings)
        .where(and(eq(schema.offerings.pujaId, puja.id), eq(schema.offerings.isActive, true)))
        .orderBy(asc(schema.offerings.sortOrder), asc(schema.offerings.name)),
      puja.deityId
        ? db.select({ name: schema.deities.name }).from(schema.deities).where(eq(schema.deities.id, puja.deityId)).limit(1)
        : [],
    ]);
    const options = packages.map((p) => {
      const item = ev.items.find((i) => i.index === p.sortOrder);
      return {
        id: p.id,
        ext: item?.ext ?? null,
        index: p.sortOrder,
        name: label(item, p.name),
        image: item?.image ?? null,
        price: p.price,
        mrp: p.mrp,
        maxDevotees: p.maxDevotees,
        shipsPrasad: p.includesPrasad,
      };
    });
    const open = dates.filter((d) => d.capacity === null || d.bookedCount < d.capacity);
    return {
      ...base,
      title: (hi && ev.nameHi) || puja.title,
      closed: !puja.isActive || options.length === 0 ? "not_open" : open.length === 0 ? "no_dates" : null,
      options,
      dates: open.map((d) => ({ id: d.id, startsAt: d.startsAt.toISOString(), occasion: d.occasion })),
      addOns: addOns.map((o) => ({
        id: o.id,
        name: o.name,
        description: o.description,
        image: o.image,
        price: o.price,
        mrp: o.mrp,
        kind: o.kind,
      })),
      deity: deity[0]?.name ?? null,
    };
  }

  // Bhet: the seva's offerings.
  const bySlug = new Map(ev.items.map((i) => [slugify(`${slug}-${i.name}`), i]));
  const rows = bySlug.size
    ? await db
        .select()
        .from(schema.offerings)
        .where(and(inArray(schema.offerings.slug, [...bySlug.keys()]), eq(schema.offerings.isActive, true)))
    : [];
  const options = rows
    .map((o) => {
      const item = bySlug.get(o.slug);
      return {
        id: o.id,
        ext: item?.ext ?? null,
        index: item?.index ?? o.sortOrder,
        name: label(item, o.name),
        image: o.image ?? item?.image ?? null,
        price: o.price,
        mrp: o.mrp,
        maxDevotees: 20,
        shipsPrasad: o.requiresShipping,
      };
    })
    .sort((a, b) => a.index - b.index);
  return { ...base, closed: options.length === 0 ? "not_open" : null, options };
}
