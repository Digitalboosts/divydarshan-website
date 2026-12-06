import { and, asc, eq } from "drizzle-orm";
import { z } from "zod";
import { getDb, schema } from "@/db/client";
import { json, notFound, readQuery, route } from "@/lib/http";
import { localize, localizeAll, requestLanguage } from "@/lib/i18n";

const { rashifal } = schema;

const SIGNS = [
  "aries", "taurus", "gemini", "cancer", "leo", "virgo",
  "libra", "scorpio", "sagittarius", "capricorn", "aquarius", "pisces",
] as const;

/** First day of the period that contains `ymd` (weeks start on Monday). */
function periodStart(ymd: string, period: "daily" | "weekly" | "monthly" | "yearly"): string {
  if (period === "daily") return ymd;
  if (period === "monthly") return `${ymd.slice(0, 7)}-01`;
  if (period === "yearly") return `${ymd.slice(0, 4)}-01-01`;
  const d = new Date(`${ymd}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  return d.toISOString().slice(0, 10);
}

/**
 * GET /api/v1/rashifal?period=daily|weekly|monthly|yearly&date=YYYY-MM-DD&sign=
 * Without `sign`: all twelve signs for that period. Date defaults to today (IST).
 */
export const GET = route(async (req) => {
  const q = readQuery(
    req,
    z.object({
      period: z.enum(["daily", "weekly", "monthly", "yearly"]).default("daily"),
      date: z.iso.date().optional(),
      sign: z.enum(SIGNS).optional(),
    }),
  );
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());
  const start = periodStart(q.date ?? today, q.period);
  const lang = requestLanguage(req);
  const db = await getDb();
  const where = and(eq(rashifal.period, q.period), eq(rashifal.periodStart, start));
  if (q.sign) {
    const [row] = await db.select().from(rashifal).where(and(where, eq(rashifal.sign, q.sign))).limit(1);
    if (!row) throw notFound("Rashifal for this sign and period is not published yet.");
    return json({ period: q.period, periodStart: start, rashifal: localize(row, lang) });
  }
  const rows = await db.select().from(rashifal).where(where).orderBy(asc(rashifal.sign));
  const order = new Map(SIGNS.map((s, i) => [s, i]));
  rows.sort((a, b) => order.get(a.sign)! - order.get(b.sign)!);
  return json({ period: q.period, periodStart: start, data: localizeAll(rows, lang) });
});
