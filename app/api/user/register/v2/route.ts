// Login modal, step 3 (new users): save the name. Body { name, newUserKey, ... }; the user
// is the one logged in by verifyOTP (session cookie, or newUserKey, which is that token).
// Answer (HTTP 201) { response: { accessToken, uid, User, UserAuth, UserMetric } }.
import { eq } from "drizzle-orm";
import { z } from "zod";
import { getDb, schema } from "@/db/client";
import { currentUser, SESSION_COOKIE, userFromToken } from "@/lib/auth";
import { readJson, unauthorized } from "@/lib/http";
import { AUTH_TYPE_PHONE, legacyJson, legacyRoute, legacyUser } from "@/lib/legacy";

export const POST = legacyRoute(async (req) => {
  const body = await readJson(
    req,
    z.object({
      name: z.string().trim().min(2, "Name must be at least 2 characters long").max(80),
      newUserKey: z.string().max(200).nullish(),
    }),
  );
  const user = (await currentUser(req)) ?? (body.newUserKey ? await userFromToken(body.newUserKey) : null);
  if (!user) throw unauthorized();
  const db = await getDb();
  const [updated] = await db
    .update(schema.users)
    .set({ name: body.name })
    .where(eq(schema.users.id, user.id))
    .returning();
  return legacyJson(
    {
      accessToken: req.cookies.get(SESSION_COOKIE)?.value ?? body.newUserKey ?? null,
      uid: updated!.id,
      User: legacyUser(updated!),
      UserAuth: { authType: AUTH_TYPE_PHONE, authID: updated!.email ?? updated!.phone, isLoggedIn: true },
      UserMetric: {},
    },
    201,
  );
});
