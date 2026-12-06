import { and, count, desc, eq, ilike, isNotNull, or, type SQL } from "drizzle-orm";
import { z } from "zod";
import { getDb, schema } from "@/db/client";
import { requireAdmin } from "@/lib/auth";
import { json, likePattern, paged, paginationQuery, readQuery, route } from "@/lib/http";

const { orders, users } = schema;

/**
 * GET /api/v1/admin/orders?status=&q=&attention=true&page=&limit=
 * q matches order number, contact phone or customer name.
 */
export const GET = route(async (req) => {
  await requireAdmin(req);
  const q = readQuery(
    req,
    z.object({
      ...paginationQuery,
      limit: z.coerce.number().int().min(1).max(200).default(50),
      status: z.enum(["pending_payment", "paid", "processing", "completed", "cancelled", "refunded", "failed"]).optional(),
      q: z.string().trim().max(100).optional(),
      attention: z.enum(["true", "false"]).optional(),
    }),
  );
  const where: SQL[] = [];
  if (q.status) where.push(eq(orders.status, q.status));
  if (q.attention === "true") where.push(isNotNull(orders.needsAttention));
  if (q.q) {
    const p = likePattern(q.q);
    where.push(or(ilike(orders.orderNumber, p), ilike(orders.contactPhone, p), ilike(users.name, p), ilike(users.email, p))!);
  }
  const db = await getDb();
  const cond = where.length ? and(...where) : undefined;
  const [rows, [{ total }]] = await Promise.all([
    db
      .select({ order: orders, customer: { id: users.id, name: users.name, email: users.email, phone: users.phone } })
      .from(orders)
      .innerJoin(users, eq(users.id, orders.userId))
      .where(cond)
      .orderBy(desc(orders.createdAt))
      .limit(q.limit)
      .offset((q.page - 1) * q.limit),
    db.select({ total: count() }).from(orders).innerJoin(users, eq(users.id, orders.userId)).where(cond),
  ]);
  return json(paged(rows.map((r) => ({ ...r.order, customer: r.customer })), q.page, q.limit, total));
});
