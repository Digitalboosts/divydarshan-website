import { eq } from "drizzle-orm";
import { z } from "zod";
import { getDb, schema } from "@/db/client";
import { requireAdmin } from "@/lib/auth";
import { badRequest, conflict, json, notFound, readJson, route } from "@/lib/http";
import { orderWithItems } from "@/lib/orders";

const { orders, users } = schema;
type Ctx = { params: Promise<{ id: string }> };

async function orderId(ctx: Ctx) {
  const { id } = await ctx.params;
  if (!z.uuid().safeParse(id).success) throw notFound("Order not found.");
  return id;
}

/** GET /api/v1/admin/orders/:id — order, items, payments and customer. */
export const GET = route<Ctx>(async (req, ctx) => {
  await requireAdmin(req);
  const id = await orderId(ctx);
  const db = await getDb();
  const order = await orderWithItems(db, id);
  if (!order) throw notFound("Order not found.");
  const [customer] = await db
    .select({ id: users.id, name: users.name, phone: users.phone, email: users.email })
    .from(users)
    .where(eq(users.id, order.userId));
  return json({ order, customer });
});

// Allowed manual status changes. Payment and refund have their own flows.
const NEXT: Record<string, string[]> = {
  paid: ["processing", "completed"],
  processing: ["completed"],
  pending_payment: ["cancelled"],
};

/** PATCH /api/v1/admin/orders/:id  { status?, notes?, clearAttention? } */
export const PATCH = route<Ctx>(async (req, ctx) => {
  await requireAdmin(req);
  const id = await orderId(ctx);
  const body = await readJson(
    req,
    z.object({
      status: z.enum(["processing", "completed", "cancelled"]).optional(),
      notes: z.string().max(2000).nullable().optional(),
      clearAttention: z.boolean().optional(),
    }),
  );
  const db = await getDb();
  const [order] = await db.select().from(orders).where(eq(orders.id, id));
  if (!order) throw notFound("Order not found.");
  const patch: Partial<typeof orders.$inferInsert> = {};
  if (body.status && body.status !== order.status) {
    if (!(NEXT[order.status] ?? []).includes(body.status)) {
      throw conflict(`An order that is ${order.status} cannot be set to ${body.status}. Use refund for paid orders.`);
    }
    patch.status = body.status;
    if (body.status === "cancelled") patch.cancelledAt = new Date();
  }
  if (body.notes !== undefined) patch.notes = body.notes;
  if (body.clearAttention) patch.needsAttention = null;
  if (Object.keys(patch).length === 0) throw badRequest("Nothing to update.");
  const [updated] = await db.update(orders).set(patch).where(eq(orders.id, id)).returning();
  return json({ order: updated });
});
