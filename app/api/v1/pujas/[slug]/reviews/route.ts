import { eq } from "drizzle-orm";
import type { NextRequest } from "next/server";
import { getDb, schema } from "@/db/client";
import { json, notFound, route } from "@/lib/http";
import { createReview, listReviews } from "@/lib/reviews";

type Ctx = { params: Promise<{ slug: string }> };

async function pujaId(slug: string) {
  const db = await getDb();
  const [row] = await db.select({ id: schema.pujas.id }).from(schema.pujas).where(eq(schema.pujas.slug, slug)).limit(1);
  if (!row) throw notFound("Puja not found.");
  return row.id;
}

/** GET /api/v1/pujas/:slug/reviews?page=&limit= — approved reviews. */
export const GET = route<Ctx>(async (req: NextRequest, ctx) => {
  const { slug } = await ctx.params;
  return json(await listReviews(req, { pujaId: await pujaId(slug) }));
});

/** POST /api/v1/pujas/:slug/reviews  { rating, text?, displayName?, city? } — needs a paid booking. */
export const POST = route<Ctx>(async (req: NextRequest, ctx) => {
  const { slug } = await ctx.params;
  return json(await createReview(req, { pujaId: await pujaId(slug) }), { status: 201 });
});
