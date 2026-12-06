import { and, desc, eq } from "drizzle-orm";
import { z } from "zod";
import { getDb, schema } from "@/db/client";
import { json, readQuery, route } from "@/lib/http";

const { reviews } = schema;

/** GET /api/v1/reviews?limit= — featured, approved reviews (home page testimonials). */
export const GET = route(async (req) => {
  const q = readQuery(req, z.object({ limit: z.coerce.number().int().min(1).max(30).default(10) }));
  const db = await getDb();
  const rows = await db
    .select({ id: reviews.id, displayName: reviews.displayName, city: reviews.city, rating: reviews.rating, text: reviews.text, createdAt: reviews.createdAt })
    .from(reviews)
    .where(and(eq(reviews.isApproved, true), eq(reviews.isFeatured, true)))
    .orderBy(desc(reviews.createdAt))
    .limit(q.limit);
  return json({ data: rows });
});
