import { getDb } from "@/db/client";
import { requireUser } from "@/lib/auth";
import { badRequest, json, readJson, route } from "@/lib/http";
import { buildQuote, cartSchema } from "@/lib/orders";

/**
 * POST /api/v1/coupons/validate  { couponCode, items: [...] }
 * Checks a coupon against the cart and returns the discount it would give.
 */
export const POST = route(async (req) => {
  const user = await requireUser(req);
  const body = await readJson(req, cartSchema);
  if (!body.couponCode) throw badRequest("Enter a coupon code.");
  const db = await getDb();
  const quote = await buildQuote(db, user.id, body);
  if (quote.couponError) {
    return json({ valid: false, message: quote.couponError }, { status: 422 });
  }
  return json({ valid: true, coupon: quote.coupon, discount: quote.discount, total: quote.total });
});
