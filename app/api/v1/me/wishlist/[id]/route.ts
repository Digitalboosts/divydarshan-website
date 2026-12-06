import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { getDb, schema } from "@/db/client";
import { requireUser } from "@/lib/auth";
import { json, notFound, route } from "@/lib/http";

type Ctx = { params: Promise<{ id: string }> };

/** DELETE /api/v1/me/wishlist/:id */
export const DELETE = route<Ctx>(async (req, ctx) => {
  const user = await requireUser(req);
  const { id } = await ctx.params;
  z.uuid().parse(id);
  const db = await getDb();
  const deleted = await db
    .delete(schema.wishlist)
    .where(and(eq(schema.wishlist.id, id), eq(schema.wishlist.userId, user.id)))
    .returning({ id: schema.wishlist.id });
  if (deleted.length === 0) throw notFound("Not in your wishlist.");
  return json({ deleted: true });
});
