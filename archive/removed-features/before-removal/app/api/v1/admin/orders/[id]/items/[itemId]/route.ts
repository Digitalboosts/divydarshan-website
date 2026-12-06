import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { getDb, schema } from "@/db/client";
import { requireAdmin } from "@/lib/auth";
import { badRequest, json, notFound, readJson, route } from "@/lib/http";

const { orderItems } = schema;
type Ctx = { params: Promise<{ id: string; itemId: string }> };

/**
 * PATCH /api/v1/admin/orders/:id/items/:itemId
 *   { fulfilmentStatus?, videoUrl?, trackingNumber?, trackingUrl? }
 * Fulfilment: puja performed → video shared; prasad / products shipped → delivered.
 */
export const PATCH = route<Ctx>(async (req, ctx) => {
  await requireAdmin(req);
  const { id, itemId } = await ctx.params;
  if (!z.uuid().safeParse(id).success || !z.uuid().safeParse(itemId).success) throw notFound("Item not found.");
  const body = await readJson(
    req,
    z
      .object({
        fulfilmentStatus: z.enum(["pending", "scheduled", "performed", "video_shared", "shipped", "delivered", "cancelled"]),
        videoUrl: z.url().nullable(),
        trackingNumber: z.string().trim().max(80).nullable(),
        trackingUrl: z.url().nullable(),
      })
      .partial(),
  );
  if (Object.keys(body).length === 0) throw badRequest("Nothing to update.");
  if (body.videoUrl && !body.fulfilmentStatus) body.fulfilmentStatus = "video_shared";
  if (body.trackingNumber && !body.fulfilmentStatus) body.fulfilmentStatus = "shipped";
  const db = await getDb();
  const [item] = await db
    .update(orderItems)
    .set(body)
    .where(and(eq(orderItems.id, itemId), eq(orderItems.orderId, id)))
    .returning();
  if (!item) throw notFound("Item not found.");
  return json({ item });
});
