import { asc } from "drizzle-orm";
import { getDb, schema } from "@/db/client";
import { json, route } from "@/lib/http";
import { localizeAll, requestLanguage } from "@/lib/i18n";

/** GET /api/v1/product-categories — Siddha Store categories. */
export const GET = route(async (req) => {
  const db = await getDb();
  const { productCategories } = schema;
  const rows = await db.select().from(productCategories).orderBy(asc(productCategories.sortOrder), asc(productCategories.name));
  return json({ data: localizeAll(rows, requestLanguage(req)) });
});
