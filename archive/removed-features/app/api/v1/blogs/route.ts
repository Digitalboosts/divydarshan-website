import { and, count, desc, eq, ilike, lte, or, sql, type SQL } from "drizzle-orm";
import { z } from "zod";
import { getDb, schema } from "@/db/client";
import { json, likePattern, paged, paginationQuery, readQuery, route } from "@/lib/http";
import { localize, requestLanguage } from "@/lib/i18n";

const { blogs, blogCategories } = schema;

/** GET /api/v1/blogs?category=&tag=&q=&page=&limit= — published posts, newest first (no body). */
export const GET = route(async (req) => {
  const q = readQuery(
    req,
    z.object({
      ...paginationQuery,
      q: z.string().trim().max(100).optional(),
      category: z.string().max(160).optional(),
      tag: z.string().max(60).optional(),
    }),
  );
  const where: SQL[] = [eq(blogs.status, "published"), lte(blogs.publishedAt, new Date())];
  if (q.q) where.push(or(ilike(blogs.title, likePattern(q.q)), ilike(blogs.excerpt, likePattern(q.q)))!);
  if (q.category) where.push(eq(blogCategories.slug, q.category));
  if (q.tag) where.push(sql`${blogs.tags} @> ${JSON.stringify([q.tag])}::jsonb`);

  const lang = requestLanguage(req);
  const db = await getDb();
  const [rows, [{ total }]] = await Promise.all([
    db
      .select({
        blog: {
          id: blogs.id,
          slug: blogs.slug,
          title: blogs.title,
          excerpt: blogs.excerpt,
          coverImage: blogs.coverImage,
          tags: blogs.tags,
          authorName: blogs.authorName,
          readMinutes: blogs.readMinutes,
          publishedAt: blogs.publishedAt,
          translations: blogs.translations,
        },
        category: { slug: blogCategories.slug, name: blogCategories.name, translations: blogCategories.translations },
      })
      .from(blogs)
      .leftJoin(blogCategories, eq(blogCategories.id, blogs.categoryId))
      .where(and(...where))
      .orderBy(desc(blogs.publishedAt))
      .limit(q.limit)
      .offset((q.page - 1) * q.limit),
    db.select({ total: count() }).from(blogs).leftJoin(blogCategories, eq(blogCategories.id, blogs.categoryId)).where(and(...where)),
  ]);
  const data = rows.map((r) => ({ ...localize(r.blog, lang), category: r.category?.slug ? localize(r.category, lang) : null }));
  return json(paged(data, q.page, q.limit, total));
});
