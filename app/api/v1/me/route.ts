import { eq } from "drizzle-orm";
import { z } from "zod";
import { getDb, schema } from "@/db/client";
import { publicUser, requireUser } from "@/lib/auth";
import { json, readJson, route } from "@/lib/http";
import { LANGUAGES } from "@/lib/i18n";

/** GET /api/v1/me — the logged-in user. */
export const GET = route(async (req) => {
  const user = await requireUser(req);
  return json({ user: publicUser(user) });
});

/** PATCH /api/v1/me  { name?, email?, language?, gotra?, dateOfBirth? } */
export const PATCH = route(async (req) => {
  const user = await requireUser(req);
  const body = await readJson(
    req,
    z
      .object({
        name: z.string().trim().min(1).max(80),
        email: z.email().nullable(),
        language: z.enum(LANGUAGES),
        gotra: z.string().trim().max(60).nullable(),
        dateOfBirth: z.iso.date().nullable(),
      })
      .partial(),
  );
  const db = await getDb();
  const [updated] = await db.update(schema.users).set(body).where(eq(schema.users.id, user.id)).returning();
  return json({ user: publicUser(updated!) });
});
