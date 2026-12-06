import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { json, notFound, route } from "@/lib/http";
import { cancelPendingOrder } from "@/lib/orders";

type Ctx = { params: Promise<{ id: string }> };

/** POST /api/v1/orders/:id/cancel — cancel an unpaid order. */
export const POST = route<Ctx>(async (req, ctx) => {
  const user = await requireUser(req);
  const { id } = await ctx.params;
  if (!z.uuid().safeParse(id).success) throw notFound("Order not found.");
  const order = await cancelPendingOrder(user.id, id);
  return json({ order });
});
