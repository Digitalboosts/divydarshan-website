import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { getDb, schema } from "@/db/client";
import { requireUser } from "@/lib/auth";
import { badRequest, conflict, json, notFound, readJson, route } from "@/lib/http";
import { markOrderPaid } from "@/lib/orders";
import { payments } from "@/lib/payments";

/**
 * POST /api/v1/payments/verify  { orderId, providerOrderId, paymentId, signature }
 * Called by the browser after Razorpay Checkout succeeds (razorpay_order_id,
 * razorpay_payment_id, razorpay_signature). With PAYMENT_PROVIDER=mock (development)
 * use any paymentId and signature "mock_signature".
 */
export const POST = route(async (req) => {
  const user = await requireUser(req);
  const body = await readJson(
    req,
    z.object({
      orderId: z.uuid(),
      providerOrderId: z.string().min(1).max(100),
      paymentId: z.string().min(1).max(100),
      signature: z.string().min(1).max(200),
    }),
  );
  const db = await getDb();
  const [order] = await db
    .select()
    .from(schema.orders)
    .where(and(eq(schema.orders.id, body.orderId), eq(schema.orders.userId, user.id)))
    .limit(1);
  if (!order) throw notFound("Order not found.");
  if (order.providerOrderId !== body.providerOrderId) throw badRequest("This payment does not belong to this order.");
  if (!payments.verifyCheckout(body)) throw badRequest("Payment could not be verified.");
  if (order.status !== "pending_payment" && order.status !== "paid") {
    throw conflict(`This order is ${order.status}. If money was taken, please contact support.`);
  }

  const paid = await markOrderPaid({
    orderId: order.id,
    provider: order.paymentProvider ?? payments.provider(),
    providerOrderId: body.providerOrderId,
    paymentId: body.paymentId,
    amount: order.total, // the signature proves Razorpay captured this order's amount
  });
  const { needsAttention: _internal, ...visible } = paid;
  return json({ order: visible });
});
