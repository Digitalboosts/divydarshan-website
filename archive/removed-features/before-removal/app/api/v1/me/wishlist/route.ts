import { and, desc, eq, inArray } from "drizzle-orm";
import { z } from "zod";
import { getDb, schema } from "@/db/client";
import { requireUser } from "@/lib/auth";
import { badRequest, json, readJson, route } from "@/lib/http";
import { localize, requestLanguage } from "@/lib/i18n";

const { wishlist, pujas, products, offerings } = schema;

/** GET /api/v1/me/wishlist — saved pujas, products and offerings. */
export const GET = route(async (req) => {
  const user = await requireUser(req);
  const lang = requestLanguage(req);
  const db = await getDb();
  const rows = await db.select().from(wishlist).where(eq(wishlist.userId, user.id)).orderBy(desc(wishlist.createdAt));
  const ids = (t: string) => rows.filter((r) => r.itemType === t).map((r) => r.refId);
  const [p, pr, o] = await Promise.all([
    ids("puja").length ? db.select().from(pujas).where(inArray(pujas.id, ids("puja"))) : [],
    ids("product").length ? db.select().from(products).where(inArray(products.id, ids("product"))) : [],
    ids("offering").length ? db.select().from(offerings).where(inArray(offerings.id, ids("offering"))) : [],
  ]);
  const byId = new Map<string, { slug: string; title: string; image: string | null; price?: number }>();
  for (const row of p) {
    const l = localize(row, lang);
    byId.set(row.id, { slug: l.slug, title: l.title, image: l.images[0] ?? null });
  }
  for (const row of pr) {
    const l = localize(row, lang);
    byId.set(row.id, { slug: l.slug, title: l.name, image: l.images[0] ?? null, price: l.price });
  }
  for (const row of o) {
    const l = localize(row, lang);
    byId.set(row.id, { slug: l.slug, title: l.name, image: l.image, price: l.price });
  }
  return json({
    data: rows
      .filter((r) => byId.has(r.refId))
      .map((r) => ({ id: r.id, itemType: r.itemType, refId: r.refId, createdAt: r.createdAt, item: byId.get(r.refId) })),
  });
});

/** POST /api/v1/me/wishlist  { itemType: "puja" | "product" | "offering", refId } */
export const POST = route(async (req) => {
  const user = await requireUser(req);
  const body = await readJson(req, z.object({ itemType: z.enum(["puja", "product", "offering"]), refId: z.uuid() }));
  const db = await getDb();
  const table = body.itemType === "puja" ? pujas : body.itemType === "product" ? products : offerings;
  const [exists] = await db.select({ id: table.id }).from(table).where(eq(table.id, body.refId)).limit(1);
  if (!exists) throw badRequest("This item does not exist.");
  const [row] = await db
    .insert(wishlist)
    .values({ userId: user.id, itemType: body.itemType, refId: body.refId })
    .onConflictDoNothing()
    .returning();
  const saved =
    row ??
    (
      await db
        .select()
        .from(wishlist)
        .where(and(eq(wishlist.userId, user.id), eq(wishlist.itemType, body.itemType), eq(wishlist.refId, body.refId)))
    )[0];
  return json({ item: saved }, { status: row ? 201 : 200 });
});
