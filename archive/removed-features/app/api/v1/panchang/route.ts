import { and, asc, eq } from "drizzle-orm";
import { z } from "zod";
import { getDb, schema } from "@/db/client";
import { json, readQuery, route } from "@/lib/http";
import { localizeAll, requestLanguage } from "@/lib/i18n";
import { resolvePlace, todayIn } from "@/lib/location";
import { computePanchang } from "@/lib/panchang";

/**
 * GET /api/v1/panchang?date=YYYY-MM-DD&city=<slug>   (or &lat=&lon=&tz=)
 * Tithi, nakshatra, yoga, karana with end times, sunrise/sunset, masa, samvat,
 * auspicious / inauspicious periods, and the festivals on that date.
 * Defaults: today, New Delhi.
 */
export const GET = route(async (req) => {
  const place = await resolvePlace(req);
  const q = readQuery(req, z.object({ date: z.iso.date().optional() }));
  const date = q.date ?? todayIn(place.timezone);
  const panchang = computePanchang(date, place.latitude, place.longitude, place.timezone);

  const db = await getDb();
  const festivals = await db
    .select()
    .from(schema.festivals)
    .where(and(eq(schema.festivals.date, date), eq(schema.festivals.isActive, true)))
    .orderBy(asc(schema.festivals.name));

  return json(
    { place: place.name, ...panchang, festivals: localizeAll(festivals, requestLanguage(req)) },
    { headers: { "Cache-Control": "public, max-age=300, s-maxage=3600" } },
  );
});
