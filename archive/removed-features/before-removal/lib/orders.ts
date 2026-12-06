// Orders: pricing (quote), creation, payment confirmation, cancellation, refunds.
//
// Prices always come from the database, never from the client. An order is created
// as `pending_payment`; it becomes `paid` only through markOrderPaid(), which is
// idempotent (Checkout verification and the webhook may both arrive) and runs in a
// transaction that also books the puja slot, reduces stock and counts the coupon.

import { and, count, eq, gte, inArray, isNull, lt, or, sql } from "drizzle-orm";
import { z } from "zod";
import { getDb, schema, type Db, type DbOrTx } from "@/db/client";
import type { AddressSnapshot, Devotee } from "@/db/schema";
import { randomDigits } from "./crypto";
import { env } from "./env";
import { ApiError, badRequest, conflict, notFound } from "./http";
import { payments, type CreatedPayment } from "./payments";

const { orders, orderItems, pujaPackages, pujaEvents, pujas, offerings, products, coupons, addresses } = schema;

// ---------------------------------------------------------------- input

const devotee = z.object({
  name: z.string().trim().min(1).max(80),
  gotra: z.string().trim().max(60).optional(),
});

const pujaLine = z.object({
  type: z.literal("puja"),
  eventId: z.uuid(),
  packageId: z.uuid(),
  devotees: z.array(devotee).min(1).max(20),
  sankalp: z.string().trim().max(500).optional(),
  addOns: z
    .array(z.object({ offeringId: z.uuid(), quantity: z.number().int().min(1).max(20) }))
    .max(20)
    .default([]),
});
const offeringLine = z.object({
  type: z.literal("offering"),
  offeringId: z.uuid(),
  quantity: z.number().int().min(1).max(50),
  devotees: z.array(devotee).max(20).default([]),
});
const productLine = z.object({
  type: z.literal("product"),
  productId: z.uuid(),
  quantity: z.number().int().min(1).max(20),
});

export const cartSchema = z.object({
  items: z.array(z.discriminatedUnion("type", [pujaLine, offeringLine, productLine])).min(1).max(20),
  couponCode: z.string().trim().max(40).optional(),
  addressId: z.uuid().optional(),
  notes: z.string().trim().max(500).optional(),
});
export type CartInput = z.infer<typeof cartSchema>;

// ---------------------------------------------------------------- quote

type ItemType = "puja" | "offering" | "product";

export type QuoteLine = {
  key: string; // temporary id linking add-ons to their puja line
  parentKey?: string;
  itemType: ItemType;
  refId: string;
  pujaId?: string;
  pujaEventId?: string;
  title: string;
  quantity: number;
  unitPrice: number;
  total: number;
  devotees: Devotee[];
  sankalp?: string;
  requiresShipping: boolean;
};

export type Quote = {
  lines: QuoteLine[];
  subtotal: number;
  discount: number;
  shippingFee: number;
  total: number;
  coupon: { id: string; code: string; description: string | null } | null;
  couponError?: string;
  requiresShipping: boolean;
};

function unique<T>(values: T[]): T[] {
  return [...new Set(values)];
}

/** Prices the cart from the database and validates everything that can be checked before payment. */
export async function buildQuote(db: DbOrTx, userId: string, input: CartInput, now = new Date()): Promise<Quote> {
  const pujaItems = input.items.filter((i) => i.type === "puja");
  const offeringIds = unique([
    ...input.items.flatMap((i) => (i.type === "offering" ? [i.offeringId] : [])),
    ...pujaItems.flatMap((i) => i.addOns.map((a) => a.offeringId)),
  ]);
  const productIds = unique(input.items.flatMap((i) => (i.type === "product" ? [i.productId] : [])));
  const packageIds = unique(pujaItems.map((i) => i.packageId));
  const eventIds = unique(pujaItems.map((i) => i.eventId));

  const [packageRows, eventRows, offeringRows, productRows] = await Promise.all([
    packageIds.length
      ? db
          .select({ pkg: pujaPackages, puja: pujas })
          .from(pujaPackages)
          .innerJoin(pujas, eq(pujas.id, pujaPackages.pujaId))
          .where(inArray(pujaPackages.id, packageIds))
      : [],
    eventIds.length ? db.select().from(pujaEvents).where(inArray(pujaEvents.id, eventIds)) : [],
    offeringIds.length ? db.select().from(offerings).where(inArray(offerings.id, offeringIds)) : [],
    productIds.length ? db.select().from(products).where(inArray(products.id, productIds)) : [],
  ]);
  const packagesById = new Map(packageRows.map((r) => [r.pkg.id, r]));
  const eventsById = new Map(eventRows.map((e) => [e.id, e]));
  const offeringsById = new Map(offeringRows.map((o) => [o.id, o]));
  const productsById = new Map(productRows.map((p) => [p.id, p]));

  const lines: QuoteLine[] = [];
  const productQty = new Map<string, number>();

  input.items.forEach((item, index) => {
    const key = `l${index}`;
    if (item.type === "puja") {
      const row = packagesById.get(item.packageId);
      if (!row || !row.pkg.isActive || !row.puja.isActive) throw badRequest("This puja package is no longer available.");
      const { pkg, puja } = row;
      const event = eventsById.get(item.eventId);
      if (!event || event.pujaId !== puja.id) throw badRequest(`Choose a valid date for "${puja.title}".`);
      if (event.status !== "scheduled" || event.bookingClosesAt <= now) {
        throw badRequest(`Booking for "${puja.title}" on this date has closed.`);
      }
      if (event.capacity !== null && event.bookedCount >= event.capacity) {
        throw badRequest(`"${puja.title}" on this date is fully booked.`);
      }
      if (item.devotees.length > pkg.maxDevotees) {
        throw badRequest(`The ${pkg.name} package allows up to ${pkg.maxDevotees} name(s).`);
      }
      lines.push({
        key,
        itemType: "puja",
        refId: pkg.id,
        pujaId: puja.id,
        pujaEventId: event.id,
        title: `${puja.title} — ${pkg.name}`,
        quantity: 1,
        unitPrice: pkg.price,
        total: pkg.price,
        devotees: item.devotees,
        sankalp: item.sankalp,
        requiresShipping: pkg.includesPrasad,
      });
      item.addOns.forEach((addOn, j) => {
        const o = offeringsById.get(addOn.offeringId);
        if (!o || !o.isActive || (o.pujaId !== null && o.pujaId !== puja.id)) {
          throw badRequest(`An add-on for "${puja.title}" is not available.`);
        }
        lines.push({
          key: `${key}a${j}`,
          parentKey: key,
          itemType: "offering",
          refId: o.id,
          pujaId: puja.id,
          pujaEventId: event.id,
          title: o.name,
          quantity: addOn.quantity,
          unitPrice: o.price,
          total: o.price * addOn.quantity,
          devotees: [],
          requiresShipping: o.requiresShipping,
        });
      });
    } else if (item.type === "offering") {
      const o = offeringsById.get(item.offeringId);
      if (!o || !o.isActive) throw badRequest("This offering is no longer available.");
      lines.push({
        key,
        itemType: "offering",
        refId: o.id,
        title: o.name,
        quantity: item.quantity,
        unitPrice: o.price,
        total: o.price * item.quantity,
        devotees: item.devotees,
        requiresShipping: o.requiresShipping,
      });
    } else {
      const p = productsById.get(item.productId);
      if (!p || !p.isActive) throw badRequest("This product is no longer available.");
      const wanted = (productQty.get(p.id) ?? 0) + item.quantity;
      if (wanted > p.stock) throw badRequest(`Only ${p.stock} of "${p.name}" left in stock.`);
      productQty.set(p.id, wanted);
      lines.push({
        key,
        itemType: "product",
        refId: p.id,
        title: p.name,
        quantity: item.quantity,
        unitPrice: p.price,
        total: p.price * item.quantity,
        devotees: [],
        requiresShipping: true,
      });
    }
  });

  const subtotal = lines.reduce((s, l) => s + l.total, 0);
  const requiresShipping = lines.some((l) => l.requiresShipping);

  // Coupon
  let discount = 0;
  let coupon: Quote["coupon"] = null;
  let couponError: string | undefined;
  if (input.couponCode) {
    const code = input.couponCode.toUpperCase();
    const [c] = await db.select().from(coupons).where(eq(coupons.code, code)).limit(1);
    const eligible = c
      ? lines
          .filter((l) => {
            if (c.appliesTo === "all") return true;
            if (c.appliesTo === "puja") return l.itemType === "puja" || l.parentKey !== undefined;
            return l.itemType === c.appliesTo && l.parentKey === undefined;
          })
          .reduce((s, l) => s + l.total, 0)
      : 0;
    if (!c || !c.isActive) couponError = "This coupon code is not valid.";
    else if ((c.startsAt && c.startsAt > now) || (c.endsAt && c.endsAt < now)) couponError = "This coupon has expired.";
    else if (c.usageLimit !== null && c.usedCount >= c.usageLimit) couponError = "This coupon has been fully used.";
    else if (eligible === 0) couponError = "This coupon does not apply to the items in your cart.";
    else if (eligible < c.minOrderAmount) {
      couponError = `This coupon needs a minimum order of ₹${Math.ceil(c.minOrderAmount / 100)}.`;
    } else {
      if (c.perUserLimit !== null) {
        const [{ value: used }] = await db
          .select({ value: count() })
          .from(orders)
          .where(
            and(
              eq(orders.userId, userId),
              eq(orders.couponId, c.id),
              inArray(orders.status, ["paid", "processing", "completed"]),
            ),
          );
        if (used >= c.perUserLimit) couponError = "You have already used this coupon.";
      }
      if (!couponError) {
        discount =
          c.discountType === "percent"
            ? Math.floor((eligible * Math.min(c.discountValue, 100)) / 100)
            : Math.min(c.discountValue, eligible);
        if (c.maxDiscount !== null) discount = Math.min(discount, c.maxDiscount);
        coupon = { id: c.id, code: c.code, description: c.description };
      }
    }
  }

  const afterDiscount = subtotal - discount;
  const freeAbove = env.freeShippingAbove();
  const shippingFee = requiresShipping && !(freeAbove > 0 && afterDiscount >= freeAbove) ? env.shippingFee() : 0;

  return {
    lines,
    subtotal,
    discount,
    shippingFee,
    total: afterDiscount + shippingFee,
    coupon,
    couponError,
    requiresShipping,
  };
}

// ---------------------------------------------------------------- create

function newOrderNumber(now = new Date()): string {
  const d = now.toISOString().slice(2, 10).replace(/-/g, ""); // YYMMDD
  return `DD${d}${randomDigits(6)}`;
}

export async function createOrder(
  userId: string,
  contactPhone: string,
  input: CartInput,
): Promise<{ order: typeof orders.$inferSelect; payment: CreatedPayment | null }> {
  const db = await getDb();

  const created = await db.transaction(async (tx) => {
    const quote = await buildQuote(tx, userId, input);
    if (input.couponCode && quote.couponError) throw badRequest(quote.couponError);

    let shippingAddress: AddressSnapshot | null = null;
    if (quote.requiresShipping) {
      if (!input.addressId) throw badRequest("Add a delivery address for prasad / items that will be shipped.");
      const [a] = await tx
        .select()
        .from(addresses)
        .where(and(eq(addresses.id, input.addressId), eq(addresses.userId, userId)))
        .limit(1);
      if (!a) throw badRequest("The delivery address was not found.");
      shippingAddress = {
        name: a.name,
        phone: a.phone,
        line1: a.line1,
        line2: a.line2,
        landmark: a.landmark,
        city: a.city,
        state: a.state,
        pincode: a.pincode,
      };
    }

    const [order] = await tx
      .insert(orders)
      .values({
        orderNumber: newOrderNumber(),
        userId,
        status: "pending_payment",
        subtotal: quote.subtotal,
        discount: quote.discount,
        shippingFee: quote.shippingFee,
        total: quote.total,
        couponId: quote.coupon?.id ?? null,
        couponCode: quote.coupon?.code ?? null,
        shippingAddress,
        contactPhone,
        notes: input.notes ?? null,
      })
      .returning();

    // Parents first, so add-ons can point at their puja line.
    const idByKey = new Map<string, string>();
    for (const pass of [false, true]) {
      const batch = quote.lines.filter((l) => (l.parentKey !== undefined) === pass);
      if (batch.length === 0) continue;
      const inserted = await tx
        .insert(orderItems)
        .values(
          batch.map((l) => ({
            orderId: order!.id,
            itemType: l.itemType,
            refId: l.refId,
            pujaId: l.pujaId ?? null,
            pujaEventId: l.pujaEventId ?? null,
            parentItemId: l.parentKey ? idByKey.get(l.parentKey)! : null,
            title: l.title,
            quantity: l.quantity,
            unitPrice: l.unitPrice,
            total: l.total,
            devotees: l.devotees,
            sankalp: l.sankalp ?? null,
            requiresShipping: l.requiresShipping,
          })),
        )
        .returning({ id: orderItems.id });
      batch.forEach((l, i) => idByKey.set(l.key, inserted[i]!.id));
    }
    return order!;
  });

  if (created.total === 0) {
    await markOrderPaid({ orderId: created.id, provider: "free", paymentId: `free_${created.id}`, amount: 0 });
    const [fresh] = await db.select().from(orders).where(eq(orders.id, created.id));
    return { order: fresh!, payment: null };
  }

  let payment: CreatedPayment;
  try {
    payment = await payments.createOrder({
      amount: created.total,
      currency: created.currency,
      receipt: created.orderNumber,
      notes: { orderId: created.id, orderNumber: created.orderNumber },
    });
  } catch (err) {
    console.error("[orders] payment gateway error", err);
    await db.update(orders).set({ status: "failed" }).where(eq(orders.id, created.id));
    throw new ApiError(502, "payment_unavailable", "Payment could not be started. Please try again.");
  }
  const [order] = await db
    .update(orders)
    .set({ paymentProvider: payment.provider, providerOrderId: payment.providerOrderId })
    .where(eq(orders.id, created.id))
    .returning();
  return { order: order!, payment };
}

// ---------------------------------------------------------------- payment confirmation

export async function markOrderPaid(input: {
  orderId: string;
  provider: string;
  paymentId: string;
  amount: number;
  providerOrderId?: string;
  raw?: unknown;
}): Promise<typeof orders.$inferSelect> {
  const db = await getDb();
  return db.transaction(async (tx) => {
    const [order] = await tx.select().from(orders).where(eq(orders.id, input.orderId)).for("update");
    if (!order) throw notFound("Order not found.");

    await tx
      .insert(schema.payments)
      .values({
        orderId: order.id,
        provider: input.provider,
        providerOrderId: input.providerOrderId ?? order.providerOrderId,
        providerPaymentId: input.paymentId,
        amount: input.amount,
        status: "captured",
        raw: input.raw ?? null,
      })
      .onConflictDoNothing();

    if (order.status !== "pending_payment") {
      if (order.status === "cancelled" || order.status === "failed") {
        // Money arrived for an order that was given up on: keep it visible for staff.
        const [flagged] = await tx
          .update(orders)
          .set({ needsAttention: `Payment ${input.paymentId} received while order was ${order.status}.` })
          .where(eq(orders.id, order.id))
          .returning();
        return flagged!;
      }
      return order; // already paid: Checkout verification and webhook both arrived
    }

    const problems: string[] = [];
    if (input.amount !== order.total) problems.push(`Paid ${input.amount} paise, order total ${order.total}.`);

    const items = await tx.select().from(orderItems).where(eq(orderItems.orderId, order.id));
    for (const item of items) {
      if (item.itemType === "puja" && item.pujaEventId && item.parentItemId === null) {
        const booked = await tx
          .update(pujaEvents)
          .set({ bookedCount: sql`${pujaEvents.bookedCount} + 1` })
          .where(
            and(
              eq(pujaEvents.id, item.pujaEventId),
              or(isNull(pujaEvents.capacity), lt(pujaEvents.bookedCount, pujaEvents.capacity)),
            ),
          )
          .returning({ id: pujaEvents.id });
        if (booked.length === 0) problems.push(`Puja date for "${item.title}" was full when payment arrived.`);
      }
      if (item.itemType === "product") {
        const updated = await tx
          .update(products)
          .set({ stock: sql`${products.stock} - ${item.quantity}` })
          .where(and(eq(products.id, item.refId), gte(products.stock, item.quantity)))
          .returning({ id: products.id });
        if (updated.length === 0) problems.push(`"${item.title}" was out of stock when payment arrived.`);
      }
    }
    await tx
      .update(orderItems)
      .set({ fulfilmentStatus: "scheduled" })
      .where(and(eq(orderItems.orderId, order.id), eq(orderItems.itemType, "puja")));

    if (order.couponId) {
      await tx
        .update(coupons)
        .set({ usedCount: sql`${coupons.usedCount} + 1` })
        .where(eq(coupons.id, order.couponId));
    }

    const [paid] = await tx
      .update(orders)
      .set({
        status: "paid",
        paidAt: new Date(),
        paymentProvider: order.paymentProvider ?? input.provider,
        needsAttention: problems.length ? problems.join(" ") : null,
      })
      .where(eq(orders.id, order.id))
      .returning();
    return paid!;
  });
}

export async function markPaymentFailed(providerOrderId: string, paymentId: string, raw?: unknown): Promise<void> {
  const db = await getDb();
  const [order] = await db.select().from(orders).where(eq(orders.providerOrderId, providerOrderId)).limit(1);
  if (!order) return;
  await db
    .insert(schema.payments)
    .values({
      orderId: order.id,
      provider: order.paymentProvider ?? "razorpay",
      providerOrderId,
      providerPaymentId: paymentId,
      amount: order.total,
      status: "failed",
      raw: raw ?? null,
    })
    .onConflictDoNothing();
}

// ---------------------------------------------------------------- cancel / expire / refund

export async function cancelPendingOrder(userId: string, orderId: string) {
  const db = await getDb();
  const [order] = await db
    .update(orders)
    .set({ status: "cancelled", cancelledAt: new Date() })
    .where(and(eq(orders.id, orderId), eq(orders.userId, userId), eq(orders.status, "pending_payment")))
    .returning();
  if (!order) {
    const [exists] = await db
      .select({ status: orders.status })
      .from(orders)
      .where(and(eq(orders.id, orderId), eq(orders.userId, userId)));
    if (!exists) throw notFound("Order not found.");
    throw conflict("Only unpaid orders can be cancelled here. For paid orders, please contact support.");
  }
  return order;
}

/** Unpaid orders older than `hours` are marked failed (run from the cron route). */
export async function expirePendingOrders(hours = 24): Promise<number> {
  const db = await getDb();
  const cutoff = new Date(Date.now() - hours * 60 * 60 * 1000);
  const expired = await db
    .update(orders)
    .set({ status: "failed" })
    .where(and(eq(orders.status, "pending_payment"), lt(orders.createdAt, cutoff)))
    .returning({ id: orders.id });
  return expired.length;
}

/** Full refund of a paid order (admin). Gives back the puja slot and product stock. */
export async function refundOrder(orderId: string, reason: string): Promise<typeof orders.$inferSelect> {
  const db = await getDb();
  const [order] = await db.select().from(orders).where(eq(orders.id, orderId));
  if (!order) throw notFound("Order not found.");
  if (!["paid", "processing", "completed"].includes(order.status)) {
    throw conflict(`An order that is ${order.status} cannot be refunded.`);
  }
  const [payment] = await db
    .select()
    .from(schema.payments)
    .where(and(eq(schema.payments.orderId, orderId), eq(schema.payments.status, "captured")))
    .limit(1);

  let refundId: string | null = null;
  if (order.total > 0) {
    if (!payment?.providerPaymentId) throw conflict("No captured payment found for this order.");
    const refund = await payments.refund({
      paymentId: payment.providerPaymentId,
      amount: order.total,
      notes: { orderNumber: order.orderNumber, reason: reason.slice(0, 200) },
    });
    refundId = refund.refundId;
  }

  return db.transaction(async (tx) => {
    if (payment) {
      await tx
        .update(schema.payments)
        .set({ status: "refunded", refundId })
        .where(eq(schema.payments.id, payment.id));
    }
    const items = await tx.select().from(orderItems).where(eq(orderItems.orderId, orderId));
    for (const item of items) {
      if (item.itemType === "puja" && item.pujaEventId && item.parentItemId === null) {
        await tx
          .update(pujaEvents)
          .set({ bookedCount: sql`greatest(${pujaEvents.bookedCount} - 1, 0)` })
          .where(eq(pujaEvents.id, item.pujaEventId));
      }
      if (item.itemType === "product" && item.fulfilmentStatus !== "shipped" && item.fulfilmentStatus !== "delivered") {
        await tx
          .update(products)
          .set({ stock: sql`${products.stock} + ${item.quantity}` })
          .where(eq(products.id, item.refId));
      }
    }
    await tx.update(orderItems).set({ fulfilmentStatus: "cancelled" }).where(eq(orderItems.orderId, orderId));
    const [refunded] = await tx
      .update(orders)
      .set({ status: "refunded", cancelledAt: new Date(), notes: [order.notes, `Refund: ${reason}`].filter(Boolean).join("\n") })
      .where(eq(orders.id, orderId))
      .returning();
    return refunded!;
  });
}

// ---------------------------------------------------------------- read

export async function orderWithItems(db: Db, orderId: string) {
  const [order] = await db.select().from(orders).where(eq(orders.id, orderId));
  if (!order) return null;
  const [items, pays] = await Promise.all([
    db.select().from(orderItems).where(eq(orderItems.orderId, orderId)).orderBy(orderItems.createdAt),
    db
      .select({
        id: schema.payments.id,
        provider: schema.payments.provider,
        providerPaymentId: schema.payments.providerPaymentId,
        amount: schema.payments.amount,
        status: schema.payments.status,
        refundId: schema.payments.refundId,
        createdAt: schema.payments.createdAt,
      })
      .from(schema.payments)
      .where(eq(schema.payments.orderId, orderId)),
  ]);
  return { ...order, items, payments: pays };
}
