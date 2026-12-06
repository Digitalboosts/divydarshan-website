import { and, count, eq, gte, inArray, isNotNull, sql, sum } from "drizzle-orm";
import { getDb, schema } from "@/db/client";
import { requireAdmin } from "@/lib/auth";
import { json, route } from "@/lib/http";

const { orders, users, supportTickets, reviews, pujaEvents } = schema;
const PAID = ["paid", "processing", "completed"] as const;

/** GET /api/v1/admin/stats — dashboard numbers (money in paise). */
export const GET = route(async (req) => {
  await requireAdmin(req);
  const db = await getDb();
  const since30 = new Date(Date.now() - 30 * 86400000);
  // Start of today in India (UTC+5:30).
  const istDate = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());
  const today = new Date(`${istDate}T00:00:00+05:30`);

  const [[revenue], [revenue30], [ordersToday], [attention], [usersTotal], [openTickets], [pendingReviews], [upcomingEvents], byStatus] =
    await Promise.all([
      db.select({ value: sum(orders.total) }).from(orders).where(inArray(orders.status, PAID)),
      db.select({ value: sum(orders.total) }).from(orders).where(and(inArray(orders.status, PAID), gte(orders.paidAt, since30))),
      db.select({ value: count() }).from(orders).where(and(inArray(orders.status, PAID), gte(orders.paidAt, today))),
      db.select({ value: count() }).from(orders).where(isNotNull(orders.needsAttention)),
      db.select({ value: count() }).from(users),
      db.select({ value: count() }).from(supportTickets).where(inArray(supportTickets.status, ["open", "in_progress"])),
      db.select({ value: count() }).from(reviews).where(eq(reviews.isApproved, false)),
      db.select({ value: count() }).from(pujaEvents).where(and(eq(pujaEvents.status, "scheduled"), gte(pujaEvents.startsAt, new Date()))),
      db.select({ status: orders.status, value: count() }).from(orders).groupBy(orders.status).orderBy(sql`2 desc`),
    ]);

  return json({
    revenueTotal: Number(revenue?.value ?? 0),
    revenueLast30Days: Number(revenue30?.value ?? 0),
    paidOrdersToday: ordersToday?.value ?? 0,
    ordersNeedingAttention: attention?.value ?? 0,
    users: usersTotal?.value ?? 0,
    openSupportTickets: openTickets?.value ?? 0,
    reviewsAwaitingApproval: pendingReviews?.value ?? 0,
    upcomingPujaEvents: upcomingEvents?.value ?? 0,
    ordersByStatus: Object.fromEntries(byStatus.map((r) => [r.status, r.value])),
  });
});
