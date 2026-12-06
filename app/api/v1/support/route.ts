import { and, desc, eq } from "drizzle-orm";
import { z } from "zod";
import { getDb, schema } from "@/db/client";
import { currentUser, requireUser } from "@/lib/auth";
import { badRequest, clientIp, json, readJson, route, tooMany } from "@/lib/http";

const { supportTickets, orders } = schema;

// Simple in-memory guard against form spam (per server instance).
const recent = new Map<string, number[]>();
function rateLimit(key: string, max: number, windowMs: number) {
  const now = Date.now();
  const hits = (recent.get(key) ?? []).filter((t) => now - t < windowMs);
  if (hits.length >= max) throw tooMany("Too many messages. Please try again later.");
  hits.push(now);
  recent.set(key, hits);
}

/**
 * POST /api/v1/support  { name, phone?, email?, subject, message, orderId? }
 * Grievance / contact form. Works logged out; when logged in the ticket is linked to the user.
 */
export const POST = route(async (req) => {
  rateLimit(clientIp(req), 5, 60 * 60 * 1000);
  const user = await currentUser(req);
  const body = await readJson(
    req,
    z.object({
      name: z.string().trim().min(1).max(80),
      phone: z.string().trim().max(20).optional(),
      email: z.email().optional(),
      subject: z.string().trim().min(3).max(150),
      message: z.string().trim().min(10).max(5000),
      orderId: z.uuid().optional(),
    }),
  );
  if (!user && !body.phone && !body.email) throw badRequest("Give a phone number or email so we can reply.");
  const db = await getDb();
  let orderId: string | null = null;
  if (body.orderId && user) {
    const [o] = await db
      .select({ id: orders.id })
      .from(orders)
      .where(and(eq(orders.id, body.orderId), eq(orders.userId, user.id)))
      .limit(1);
    orderId = o?.id ?? null;
  }
  const [ticket] = await db
    .insert(supportTickets)
    .values({
      userId: user?.id ?? null,
      orderId,
      name: body.name,
      phone: body.phone ?? user?.phone ?? null,
      email: body.email ?? user?.email ?? null,
      subject: body.subject,
      message: body.message,
    })
    .returning({ id: supportTickets.id, status: supportTickets.status, createdAt: supportTickets.createdAt });
  return json({ ticket }, { status: 201 });
});

/** GET /api/v1/support — the logged-in user's tickets. */
export const GET = route(async (req) => {
  const user = await requireUser(req);
  const db = await getDb();
  const rows = await db
    .select()
    .from(supportTickets)
    .where(eq(supportTickets.userId, user.id))
    .orderBy(desc(supportTickets.createdAt));
  return json({ data: rows });
});
