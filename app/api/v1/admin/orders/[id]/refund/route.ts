import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { json, notFound, readJson, route } from "@/lib/http";
import { refundOrder } from "@/lib/orders";

type Ctx = { params: Promise<{ id: string }> };

/** POST /api/v1/admin/orders/:id/refund  { reason } — full refund through the payment gateway. */
export const POST = route<Ctx>(async (req, ctx) => {
  await requireAdmin(req);
  const { id } = await ctx.params;
  if (!z.uuid().safeParse(id).success) throw notFound("Order not found.");
  const body = await readJson(req, z.object({ reason: z.string().trim().min(3).max(500) }));
  const order = await refundOrder(id, body.reason);
  return json({ order });
});
