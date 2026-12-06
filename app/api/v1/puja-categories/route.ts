import { asc } from "drizzle-orm";
import { getDb, schema } from "@/db/client";
import { json, route } from "@/lib/http";
import { localizeAll, requestLanguage } from "@/lib/i18n";

/** GET /api/v1/puja-categories — puja filters such as "Money & Debt" or "Career". */
export const GET = route(async (req) => {
  const db = await getDb();
  const { pujaCategories } = schema;
  const rows = await db.select().from(pujaCategories).orderBy(asc(pujaCategories.sortOrder), asc(pujaCategories.name));
  return json({ data: localizeAll(rows, requestLanguage(req)) });
});
