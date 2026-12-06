import { and, eq, inArray } from "drizzle-orm";
import { z } from "zod";
import { getDb, schema } from "@/db/client";
import { requireUser } from "@/lib/auth";
import { badRequest, json, notFound, readJson, route } from "@/lib/http";

type Ctx = { params: Promise<{ id: string }> };

/**
 * POST /api/v1/orders/:id/wish  { sankalp } — the devotee's wish (sankalp) for the pujas of
 * an order, asked for after payment ("Puja Wish"). Allowed until the puja is performed.
 */
export const POST = route<Ctx>(async (req, ctx) => {
  const user = await requireUser(req);
  const { id } = await ctx.params;
  if (!z.uuid().safeParse(id).success) throw notFound("Order not found.");
  const { sankalp } = await readJson(req, z.object({ sankalp: z.string().trim().min(1).max(500) }));
  const db = await getDb();
  const [order] = await db
    .select({ status: schema.orders.status })
    .from(schema.orders)
    .where(and(eq(schema.orders.id, id), eq(schema.orders.userId, user.id)))
    .limit(1);
  if (!order) throw notFound("Order not found.");
  if (order.status !== "paid" && order.status !== "processing") throw badRequest("This order can no longer be changed.");
  const updated = await db
    .update(schema.orderItems)
    .set({ sankalp })
    .where(
      and(
        eq(schema.orderItems.orderId, id),
        eq(schema.orderItems.itemType, "puja"),
        inArray(schema.orderItems.fulfilmentStatus, ["pending", "scheduled"]),
      ),
    )
    .returning({ id: schema.orderItems.id });
  if (updated.length === 0) throw badRequest("The puja has already been performed.");
  return json({ saved: true });
});
