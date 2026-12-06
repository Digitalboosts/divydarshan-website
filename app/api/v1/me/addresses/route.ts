import { and, desc, eq } from "drizzle-orm";
import { getDb, schema } from "@/db/client";
import { addressInput } from "@/lib/addresses";
import { requireUser } from "@/lib/auth";
import { json, readJson, route } from "@/lib/http";

const { addresses } = schema;

/** GET /api/v1/me/addresses */
export const GET = route(async (req) => {
  const user = await requireUser(req);
  const db = await getDb();
  const rows = await db
    .select()
    .from(addresses)
    .where(eq(addresses.userId, user.id))
    .orderBy(desc(addresses.isDefault), desc(addresses.createdAt));
  return json({ data: rows });
});

/** POST /api/v1/me/addresses — the first address becomes the default. */
export const POST = route(async (req) => {
  const user = await requireUser(req);
  const body = await readJson(req, addressInput);
  const db = await getDb();
  const created = await db.transaction(async (tx) => {
    const existing = await tx.select({ id: addresses.id }).from(addresses).where(eq(addresses.userId, user.id)).limit(1);
    const isDefault = body.isDefault ?? existing.length === 0;
    if (isDefault) {
      await tx.update(addresses).set({ isDefault: false }).where(and(eq(addresses.userId, user.id), eq(addresses.isDefault, true)));
    }
    const [row] = await tx.insert(addresses).values({ ...body, isDefault, userId: user.id }).returning();
    return row!;
  });
  return json({ address: created }, { status: 201 });
});
