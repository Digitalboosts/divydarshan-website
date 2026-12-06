import { eq } from "drizzle-orm";
import { getDb, schema } from "@/db/client";
import { json, route } from "@/lib/http";
import { markOrderPaid, markPaymentFailed } from "@/lib/orders";
import { payments } from "@/lib/payments";

type RazorpayPayment = { id: string; order_id: string; amount: number; status: string };
type RazorpayEvent = {
  event: string;
  payload?: { payment?: { entity?: RazorpayPayment } };
};

/**
 * POST /api/v1/payments/webhook — Razorpay webhook (set the URL and secret in the
 * Razorpay dashboard; events: payment.captured, order.paid, payment.failed).
 * Confirms payments even when the devotee closes the browser before returning.
 */
export const POST = route(async (req) => {
  const raw = await req.text();
  if (!payments.verifyWebhook(raw, req.headers.get("x-razorpay-signature"))) {
    return json({ error: { code: "invalid_signature", message: "Signature mismatch." } }, { status: 400 });
  }
  const event = JSON.parse(raw) as RazorpayEvent;
  const payment = event.payload?.payment?.entity;
  if (!payment?.order_id) return json({ ok: true, ignored: event.event });

  if (event.event === "payment.captured" || event.event === "order.paid") {
    const db = await getDb();
    const [order] = await db
      .select({ id: schema.orders.id })
      .from(schema.orders)
      .where(eq(schema.orders.providerOrderId, payment.order_id))
      .limit(1);
    if (!order) return json({ ok: true, ignored: "unknown order" });
    await markOrderPaid({
      orderId: order.id,
      provider: "razorpay",
      providerOrderId: payment.order_id,
      paymentId: payment.id,
      amount: payment.amount,
      raw: event,
    });
  } else if (event.event === "payment.failed") {
    await markPaymentFailed(payment.order_id, payment.id, event);
  }
  return json({ ok: true });
});
