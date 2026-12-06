// Payment gateway. PAYMENT_PROVIDER chooses:
//   mock      development only: no money moves; a payment is "confirmed" with the
//             signature "mock_signature".
//   razorpay  Razorpay Orders API + Checkout. The browser opens Razorpay Checkout with
//             the returned keyId/providerOrderId, then sends the result to
//             POST /api/v1/payments/verify. Razorpay also calls the webhook.

import { randomUUID } from "node:crypto";
import { hmacSha256Hex, safeEqual } from "./crypto";
import { env } from "./env";
import { ApiError } from "./http";

export type CreatedPayment = {
  provider: "mock" | "razorpay";
  providerOrderId: string;
  amount: number; // paise
  currency: string;
  keyId?: string; // Razorpay public key for Checkout
};

export type RefundResult = { refundId: string; status: string };

function razorpayAuth(): string {
  const { keyId, keySecret } = env.razorpay();
  return "Basic " + Buffer.from(`${keyId}:${keySecret}`).toString("base64");
}

async function razorpay<T>(path: string, body: unknown): Promise<T> {
  const res = await fetch(`https://api.razorpay.com/v1/${path}`, {
    method: "POST",
    headers: { authorization: razorpayAuth(), "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = (await res.json().catch(() => ({}))) as T & { error?: { description?: string } };
  if (!res.ok) throw new Error(`Razorpay ${path} failed: ${data.error?.description ?? res.status}`);
  return data;
}

export const payments = {
  provider(): "mock" | "razorpay" {
    return env.paymentProvider();
  },

  async createOrder(input: {
    amount: number;
    currency: string;
    receipt: string;
    notes?: Record<string, string>;
  }): Promise<CreatedPayment> {
    const provider = env.paymentProvider();
    if (provider === "mock") {
      return { provider, providerOrderId: `mock_order_${randomUUID()}`, amount: input.amount, currency: input.currency };
    }
    const order = await razorpay<{ id: string; amount: number; currency: string }>("orders", {
      amount: input.amount,
      currency: input.currency,
      receipt: input.receipt.slice(0, 40),
      notes: input.notes,
    });
    return {
      provider,
      providerOrderId: order.id,
      amount: order.amount,
      currency: order.currency,
      keyId: env.razorpay().keyId,
    };
  },

  /** Checks the signature Checkout returns after a successful payment. */
  verifyCheckout(input: { providerOrderId: string; paymentId: string; signature: string }): boolean {
    const provider = env.paymentProvider();
    if (provider === "mock") return input.signature === "mock_signature";
    const expected = hmacSha256Hex(env.razorpay().keySecret, `${input.providerOrderId}|${input.paymentId}`);
    return safeEqual(expected, input.signature);
  },

  /** Checks the X-Razorpay-Signature header of a webhook against the raw body. */
  verifyWebhook(rawBody: string, signature: string | null): boolean {
    const secret = process.env.RAZORPAY_WEBHOOK_SECRET;
    if (!secret) throw new ApiError(503, "not_configured", "RAZORPAY_WEBHOOK_SECRET is not set.");
    if (!signature) return false;
    const expected = hmacSha256Hex(secret, rawBody);
    return safeEqual(expected, signature);
  },

  async refund(input: { paymentId: string; amount: number; notes?: Record<string, string> }): Promise<RefundResult> {
    const provider = env.paymentProvider();
    if (provider === "mock") return { refundId: `mock_refund_${randomUUID()}`, status: "processed" };
    const refund = await razorpay<{ id: string; status: string }>(`payments/${input.paymentId}/refund`, {
      amount: input.amount,
      notes: input.notes,
    });
    return { refundId: refund.id, status: refund.status };
  },
};
