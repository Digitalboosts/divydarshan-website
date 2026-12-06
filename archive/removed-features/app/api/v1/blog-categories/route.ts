import { asc } from "drizzle-orm";
import { getDb, schema } from "@/db/client";
import { json, route } from "@/lib/http";
import { localizeAll, requestLanguage } from "@/lib/i18n";

/** GET /api/v1/blog-categories */
export const GET = route(async (req) => {
  const db = await getDb();
  const { blogCategories } = schema;
  const rows = await db.select().from(blogCategories).orderBy(asc(blogCategories.sortOrder), asc(blogCategories.name));
  return json({ data: localizeAll(rows, requestLanguage(req)) });
});
