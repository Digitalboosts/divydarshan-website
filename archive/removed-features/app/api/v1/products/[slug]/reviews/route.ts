import { eq } from "drizzle-orm";
import { getDb, schema } from "@/db/client";
import { json, notFound, route } from "@/lib/http";
import { createReview, listReviews } from "@/lib/reviews";

type Ctx = { params: Promise<{ slug: string }> };

async function productId(slug: string) {
  const db = await getDb();
  const [row] = await db.select({ id: schema.products.id }).from(schema.products).where(eq(schema.products.slug, slug)).limit(1);
  if (!row) throw notFound("Product not found.");
  return row.id;
}

/** GET /api/v1/products/:slug/reviews?page=&limit= */
export const GET = route<Ctx>(async (req, ctx) => {
  const { slug } = await ctx.params;
  return json(await listReviews(req, { productId: await productId(slug) }));
});

/** POST /api/v1/products/:slug/reviews  { rating, text?, displayName?, city? } — needs a paid order. */
export const POST = route<Ctx>(async (req, ctx) => {
  const { slug } = await ctx.params;
  return json(await createReview(req, { productId: await productId(slug) }), { status: 201 });
});
