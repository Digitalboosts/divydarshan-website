import { z } from "zod";
import { json, readQuery, route } from "@/lib/http";
import { resolvePlace, todayIn } from "@/lib/location";
import { computePanchang } from "@/lib/panchang";

/**
 * GET /api/v1/panchang/month?month=YYYY-MM&city=<slug>  (or &lat=&lon=&tz=)
 * One line per day: sunrise, sunset, tithi, paksha, nakshatra (for the monthly calendar).
 */
export const GET = route(async (req) => {
  const place = await resolvePlace(req);
  const q = readQuery(req, z.object({ month: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/).optional() }));
  const month = q.month ?? todayIn(place.timezone).slice(0, 7);
  const [y, m] = month.split("-").map(Number) as [number, number];
  const daysInMonth = new Date(Date.UTC(y, m, 0)).getUTCDate();

  const days = Array.from({ length: daysInMonth }, (_, i) => {
    const date = `${month}-${String(i + 1).padStart(2, "0")}`;
    const p = computePanchang(date, place.latitude, place.longitude, place.timezone);
    return {
      date,
      weekday: p.weekday,
      sunrise: p.sunrise?.local ?? null,
      sunset: p.sunset?.local ?? null,
      tithi: { name: p.tithi.name, paksha: p.tithi.paksha, endsAt: p.tithi.endsAt },
      nakshatra: { name: p.nakshatra.name, endsAt: p.nakshatra.endsAt },
      masa: p.masa.purnimanta,
    };
  });
  return json(
    { place: place.name, month, timezone: place.timezone, days },
    { headers: { "Cache-Control": "public, max-age=3600, s-maxage=86400" } },
  );
});
