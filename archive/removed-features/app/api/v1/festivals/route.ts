import { and, asc, eq, gte, lte } from "drizzle-orm";
import { z } from "zod";
import { getDb, schema } from "@/db/client";
import { badRequest, json, readQuery, route } from "@/lib/http";
import { localizeAll, requestLanguage } from "@/lib/i18n";

const { festivals } = schema;

function istToday(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());
}

function addDays(ymd: string, days: number): string {
  const d = new Date(`${ymd}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/**
 * GET /api/v1/festivals?month=YYYY-MM  or  ?from=YYYY-MM-DD&to=YYYY-MM-DD
 * Default: the next 60 days.
 */
export const GET = route(async (req) => {
  const q = readQuery(
    req,
    z.object({
      month: z.string().regex(/^\d{4}-\d{2}$/).optional(),
      from: z.iso.date().optional(),
      to: z.iso.date().optional(),
    }),
  );
  let from: string;
  let to: string;
  if (q.month) {
    from = `${q.month}-01`;
    to = addDays(addDays(from, 31).slice(0, 8) + "01", -1);
  } else {
    from = q.from ?? istToday();
    to = q.to ?? addDays(from, 60);
  }
  if (to < from) throw badRequest("`to` must be on or after `from`.");
  if (addDays(from, 400) < to) throw badRequest("Ask for at most about a year at a time.");
  const db = await getDb();
  const rows = await db
    .select()
    .from(festivals)
    .where(and(eq(festivals.isActive, true), gte(festivals.date, from), lte(festivals.date, to)))
    .orderBy(asc(festivals.date));
  return json({ from, to, data: localizeAll(rows, requestLanguage(req)) });
});
