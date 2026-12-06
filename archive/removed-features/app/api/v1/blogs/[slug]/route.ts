import { and, desc, eq, lte, ne } from "drizzle-orm";
import { getDb, schema } from "@/db/client";
import { json, notFound, route } from "@/lib/http";
import { localize, requestLanguage } from "@/lib/i18n";

const { blogs, blogCategories } = schema;
type Ctx = { params: Promise<{ slug: string }> };

/** GET /api/v1/blogs/:slug — a published post with up to 4 related posts. */
export const GET = route<Ctx>(async (req, ctx) => {
  const { slug } = await ctx.params;
  const lang = requestLanguage(req);
  const db = await getDb();
  const now = new Date();
  const [row] = await db
    .select({ blog: blogs, category: blogCategories })
    .from(blogs)
    .leftJoin(blogCategories, eq(blogCategories.id, blogs.categoryId))
    .where(and(eq(blogs.slug, slug), eq(blogs.status, "published"), lte(blogs.publishedAt, now)))
    .limit(1);
  if (!row) throw notFound("Post not found.");
  const related = row.blog.categoryId
    ? await db
        .select({ id: blogs.id, slug: blogs.slug, title: blogs.title, coverImage: blogs.coverImage, readMinutes: blogs.readMinutes, translations: blogs.translations })
        .from(blogs)
        .where(
          and(eq(blogs.categoryId, row.blog.categoryId), ne(blogs.id, row.blog.id), eq(blogs.status, "published"), lte(blogs.publishedAt, now)),
        )
        .orderBy(desc(blogs.publishedAt))
        .limit(4)
    : [];
  return json({
    blog: localize(row.blog, lang),
    category: row.category ? localize(row.category, lang) : null,
    related: related.map((r) => localize(r, lang)),
  });
});
