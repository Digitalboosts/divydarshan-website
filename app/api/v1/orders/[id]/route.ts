import { z } from "zod";
import { getDb } from "@/db/client";
import { requireUser } from "@/lib/auth";
import { json, notFound, route } from "@/lib/http";
import { orderWithItems } from "@/lib/orders";

type Ctx = { params: Promise<{ id: string }> };

/** GET /api/v1/orders/:id — order with items (puja video, tracking) and payments: the receipt. */
export const GET = route<Ctx>(async (req, ctx) => {
  const user = await requireUser(req);
  const { id } = await ctx.params;
  if (!z.uuid().safeParse(id).success) throw notFound("Order not found.");
  const db = await getDb();
  const order = await orderWithItems(db, id);
  if (!order || (order.userId !== user.id && user.role !== "admin")) throw notFound("Order not found.");
  const { needsAttention: _internal, ...visible } = order;
  return json({ order: user.role === "admin" ? order : visible });
});
