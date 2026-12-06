// Resolves where a Panchang is for: a city slug, or explicit coordinates.

import { eq } from "drizzle-orm";
import type { NextRequest } from "next/server";
import { z } from "zod";
import { getDb, schema } from "@/db/client";
import { badRequest, notFound, readQuery } from "./http";

export type Place = { name: string | null; latitude: number; longitude: number; timezone: string };

const DEFAULT_PLACE: Place = { name: "New Delhi", latitude: 28.6139, longitude: 77.209, timezone: "Asia/Kolkata" };

export async function resolvePlace(req: NextRequest): Promise<Place> {
  const q = readQuery(
    req,
    z.object({
      city: z.string().max(160).optional(),
      lat: z.coerce.number().min(-66).max(66).optional(),
      lon: z.coerce.number().min(-180).max(180).optional(),
      tz: z.string().max(64).optional(),
    }),
  );
  if (q.city) {
    const db = await getDb();
    const [c] = await db.select().from(schema.cities).where(eq(schema.cities.slug, q.city)).limit(1);
    if (!c) throw notFound("City not found.");
    return { name: c.name, latitude: c.latitude, longitude: c.longitude, timezone: c.timezone };
  }
  if (q.lat !== undefined || q.lon !== undefined) {
    if (q.lat === undefined || q.lon === undefined) throw badRequest("Give both lat and lon.");
    const timezone = q.tz ?? "Asia/Kolkata";
    try {
      new Intl.DateTimeFormat("en", { timeZone: timezone });
    } catch {
      throw badRequest("Unknown time zone.");
    }
    return { name: null, latitude: q.lat, longitude: q.lon, timezone };
  }
  return DEFAULT_PLACE;
}

export function todayIn(tz: string): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: tz }).format(new Date());
}
