import { and, eq } from "drizzle-orm";
import { getDb, schema } from "@/db/client";
import { ratingSummary } from "@/lib/catalog";
import { json, notFound, route } from "@/lib/http";
import { localize, requestLanguage } from "@/lib/i18n";

const { products, productCategories } = schema;
type Ctx = { params: Promise<{ slug: string }> };

/** GET /api/v1/products/:slug */
export const GET = route<Ctx>(async (req, ctx) => {
  const { slug } = await ctx.params;
  const lang = requestLanguage(req);
  const db = await getDb();
  const [row] = await db
    .select({ product: products, category: productCategories })
    .from(products)
    .leftJoin(productCategories, eq(productCategories.id, products.categoryId))
    .where(and(eq(products.slug, slug), eq(products.isActive, true)))
    .limit(1);
  if (!row) throw notFound("Product not found.");
  const product = localize(row.product, lang);
  return json({
    product: { ...product, inStock: product.stock > 0 },
    category: row.category ? localize(row.category, lang) : null,
    rating: await ratingSummary(db, { productId: row.product.id }),
  });
});
