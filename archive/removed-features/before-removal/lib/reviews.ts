// Reviews for pujas and products. Only devotees with a paid order for the item can
// review it, once; reviews are shown after an admin approves them.

import { and, count, desc, eq, inArray } from "drizzle-orm";
import type { NextRequest } from "next/server";
import { z } from "zod";
import { getDb, schema } from "@/db/client";
import { requireUser } from "./auth";
import { conflict, forbidden, paged, paginationQuery, readJson, readQuery } from "./http";

const { reviews, orders, orderItems } = schema;

type Target = { pujaId: string } | { productId: string };

export const reviewInput = z.object({
  rating: z.number().int().min(1).max(5),
  text: z.string().trim().max(2000).optional(),
  displayName: z.string().trim().min(1).max(80).optional(),
  city: z.string().trim().max(80).optional(),
});

const publicFields = {
  id: reviews.id,
  displayName: reviews.displayName,
  city: reviews.city,
  rating: reviews.rating,
  text: reviews.text,
  createdAt: reviews.createdAt,
};

function targetWhere(t: Target) {
  return "pujaId" in t ? eq(reviews.pujaId, t.pujaId) : eq(reviews.productId, t.productId);
}

export async function listReviews(req: NextRequest, target: Target) {
  const q = readQuery(req, z.object(paginationQuery));
  const db = await getDb();
  const where = and(targetWhere(target), eq(reviews.isApproved, true));
  const [rows, [{ total }]] = await Promise.all([
    db.select(publicFields).from(reviews).where(where).orderBy(desc(reviews.createdAt)).limit(q.limit).offset((q.page - 1) * q.limit),
    db.select({ total: count() }).from(reviews).where(where),
  ]);
  return paged(rows, q.page, q.limit, total);
}

export async function createReview(req: NextRequest, target: Target) {
  const user = await requireUser(req);
  const body = await readJson(req, reviewInput);
  const db = await getDb();

  const itemMatch =
    "pujaId" in target
      ? and(eq(orderItems.itemType, "puja"), eq(orderItems.pujaId, target.pujaId))
      : and(eq(orderItems.itemType, "product"), eq(orderItems.refId, target.productId));
  const [purchase] = await db
    .select({ orderId: orders.id })
    .from(orderItems)
    .innerJoin(orders, eq(orders.id, orderItems.orderId))
    .where(and(eq(orders.userId, user.id), inArray(orders.status, ["paid", "processing", "completed"]), itemMatch))
    .limit(1);
  if (!purchase) throw forbidden("You can review this after booking or buying it.");

  const [existing] = await db
    .select({ id: reviews.id })
    .from(reviews)
    .where(and(eq(reviews.userId, user.id), targetWhere(target)))
    .limit(1);
  if (existing) throw conflict("You have already reviewed this.");

  const [row] = await db
    .insert(reviews)
    .values({
      userId: user.id,
      orderId: purchase.orderId,
      ...("pujaId" in target ? { pujaId: target.pujaId } : { productId: target.productId }),
      rating: body.rating,
      text: body.text ?? null,
      displayName: body.displayName ?? user.name ?? "Devotee",
      city: body.city ?? null,
    })
    .returning();
  return { review: row!, message: "Thank you! Your review will appear after it is checked." };
}
