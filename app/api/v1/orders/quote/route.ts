import { getDb } from "@/db/client";
import { requireUser } from "@/lib/auth";
import { json, readJson, route } from "@/lib/http";
import { buildQuote, cartSchema } from "@/lib/orders";

/**
 * POST /api/v1/orders/quote — prices a cart without creating an order (checkout
 * summary). Same body as POST /orders. A bad coupon is reported in `couponError`.
 */
export const POST = route(async (req) => {
  const user = await requireUser(req);
  const body = await readJson(req, cartSchema);
  const db = await getDb();
  const quote = await buildQuote(db, user.id, body);
  return json({
    lines: quote.lines.map(({ key: _key, parentKey, ...l }) => ({ ...l, isAddOn: parentKey !== undefined })),
    subtotal: quote.subtotal,
    discount: quote.discount,
    shippingFee: quote.shippingFee,
    total: quote.total,
    coupon: quote.coupon,
    couponError: quote.couponError ?? null,
    requiresShipping: quote.requiresShipping,
  });
});
