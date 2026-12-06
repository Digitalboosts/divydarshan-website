import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { getDb, schema } from "@/db/client";
import { addressInput } from "@/lib/addresses";
import { requireUser } from "@/lib/auth";
import { json, notFound, readJson, route } from "@/lib/http";

const { addresses } = schema;
type Ctx = { params: Promise<{ id: string }> };

/** PATCH /api/v1/me/addresses/:id */
export const PATCH = route<Ctx>(async (req, ctx) => {
  const user = await requireUser(req);
  const { id } = await ctx.params;
  z.uuid().parse(id);
  const body = await readJson(req, addressInput.partial());
  const db = await getDb();
  const updated = await db.transaction(async (tx) => {
    if (body.isDefault) {
      await tx.update(addresses).set({ isDefault: false }).where(eq(addresses.userId, user.id));
    }
    const [row] = await tx
      .update(addresses)
      .set(body)
      .where(and(eq(addresses.id, id), eq(addresses.userId, user.id)))
      .returning();
    return row;
  });
  if (!updated) throw notFound("Address not found.");
  return json({ address: updated });
});

/** DELETE /api/v1/me/addresses/:id */
export const DELETE = route<Ctx>(async (req, ctx) => {
  const user = await requireUser(req);
  const { id } = await ctx.params;
  z.uuid().parse(id);
  const db = await getDb();
  const deleted = await db
    .delete(addresses)
    .where(and(eq(addresses.id, id), eq(addresses.userId, user.id)))
    .returning({ id: addresses.id });
  if (deleted.length === 0) throw notFound("Address not found.");
  return json({ deleted: true });
});
