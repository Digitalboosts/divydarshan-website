import { z } from "zod";
import { getDb } from "@/db/client";
import { listPujas } from "@/lib/catalog";
import { json, paged, paginationQuery, readQuery, route } from "@/lib/http";
import { requestLanguage } from "@/lib/i18n";

const flag = z
  .enum(["true", "false", "1", "0"])
  .optional()
  .transform((v) => v === "true" || v === "1");

/**
 * GET /api/v1/pujas?q=&deity=&temple=&category=&featured=&upcoming=&page=&limit=&lang=
 * Active pujas, soonest bookable date first. deity / temple / category are slugs.
 */
export const GET = route(async (req) => {
  const q = readQuery(
    req,
    z.object({
      ...paginationQuery,
      q: z.string().trim().max(100).optional(),
      deity: z.string().max(160).optional(),
      temple: z.string().max(160).optional(),
      category: z.string().max(160).optional(),
      featured: flag,
      upcoming: flag,
    }),
  );
  const db = await getDb();
  const { data, total } = await listPujas(db, requestLanguage(req), q, q.page, q.limit);
  return json(paged(data, q.page, q.limit, total));
});
