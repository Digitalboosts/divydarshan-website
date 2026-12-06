import { and, asc, count, desc, eq, ilike, type SQL } from "drizzle-orm";
import { z } from "zod";
import { getDb, schema } from "@/db/client";
import { json, likePattern, paged, paginationQuery, readQuery, route } from "@/lib/http";
import { localize, requestLanguage } from "@/lib/i18n";

const { products, productCategories } = schema;

/** GET /api/v1/products?category=&q=&featured=&sort=newest|price_asc|price_desc&page=&limit= */
export const GET = route(async (req) => {
  const q = readQuery(
    req,
    z.object({
      ...paginationQuery,
      q: z.string().trim().max(100).optional(),
      category: z.string().max(160).optional(),
      featured: z.enum(["true", "false"]).optional(),
      sort: z.enum(["newest", "price_asc", "price_desc"]).default("newest"),
    }),
  );
  const where: SQL[] = [eq(products.isActive, true)];
  if (q.q) where.push(ilike(products.name, likePattern(q.q)));
  if (q.category) where.push(eq(productCategories.slug, q.category));
  if (q.featured === "true") where.push(eq(products.isFeatured, true));
  const order =
    q.sort === "price_asc" ? asc(products.price) : q.sort === "price_desc" ? desc(products.price) : desc(products.createdAt);

  const lang = requestLanguage(req);
  const db = await getDb();
  const [rows, [{ total }]] = await Promise.all([
    db
      .select({ product: products, category: { slug: productCategories.slug, name: productCategories.name, translations: productCategories.translations } })
      .from(products)
      .leftJoin(productCategories, eq(productCategories.id, products.categoryId))
      .where(and(...where))
      .orderBy(order)
      .limit(q.limit)
      .offset((q.page - 1) * q.limit),
    db
      .select({ total: count() })
      .from(products)
      .leftJoin(productCategories, eq(productCategories.id, products.categoryId))
      .where(and(...where)),
  ]);
  const data = rows.map((r) => {
    const p = localize(r.product, lang);
    return { ...p, inStock: p.stock > 0, category: r.category?.slug ? localize(r.category, lang) : null };
  });
  return json(paged(data, q.page, q.limit, total));
});
