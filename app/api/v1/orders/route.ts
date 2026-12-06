import { and, count, desc, eq, inArray } from "drizzle-orm";
import { z } from "zod";
import { getDb, schema } from "@/db/client";
import { requireUser } from "@/lib/auth";
import { badRequest, json, paged, paginationQuery, readJson, readQuery, route } from "@/lib/http";
import { cartSchema, createOrder } from "@/lib/orders";
import { normalizeIndianPhone } from "@/lib/phone";

const { orders, orderItems } = schema;

/**
 * POST /api/v1/orders — create an order and start payment.
 * Body:
 *   items: [
 *     { type: "puja", eventId, packageId, devotees: [{ name, gotra? }], sankalp?, addOns?: [{ offeringId, quantity }] },
 *     { type: "offering", offeringId, quantity, devotees? },
 *     { type: "product", productId, quantity }
 *   ],
 *   couponCode?, addressId? (needed when something is shipped), notes?,
 *   contactPhone (WhatsApp / mobile number for updates; may be left out if the account has one)
 * Returns the order and `payment` ({ provider, providerOrderId, amount, currency, keyId })
 * to open Razorpay Checkout with; `payment` is null when the total is zero.
 */
export const POST = route(async (req) => {
  const user = await requireUser(req);
  const body = await readJson(req, cartSchema);
  const phone = body.contactPhone ? normalizeIndianPhone(body.contactPhone) : user.phone;
  if (!phone) throw badRequest("Enter your WhatsApp number for puja updates.");
  const { order, payment } = await createOrder(user.id, phone, body);
  return json({ order, payment }, { status: 201 });
});

/** GET /api/v1/orders?status=&page=&limit= — the user's orders, newest first. */
export const GET = route(async (req) => {
  const user = await requireUser(req);
  const q = readQuery(
    req,
    z.object({
      ...paginationQuery,
      status: z.enum(["pending_payment", "paid", "processing", "completed", "cancelled", "refunded", "failed"]).optional(),
    }),
  );
  const db = await getDb();
  const where = and(eq(orders.userId, user.id), q.status ? eq(orders.status, q.status) : undefined);
  const [rows, [{ total }]] = await Promise.all([
    db.select().from(orders).where(where).orderBy(desc(orders.createdAt)).limit(q.limit).offset((q.page - 1) * q.limit),
    db.select({ total: count() }).from(orders).where(where),
  ]);
  const items = rows.length
    ? await db
        .select({
          orderId: orderItems.orderId,
          id: orderItems.id,
          itemType: orderItems.itemType,
          title: orderItems.title,
          quantity: orderItems.quantity,
          total: orderItems.total,
          fulfilmentStatus: orderItems.fulfilmentStatus,
          parentItemId: orderItems.parentItemId,
        })
        .from(orderItems)
        .where(inArray(orderItems.orderId, rows.map((r) => r.id)))
    : [];
  const data = rows.map((o) => ({ ...o, items: items.filter((i) => i.orderId === o.id) }));
  return json(paged(data, q.page, q.limit, total));
});
