// Email + OTP login and cookie/bearer sessions.
//
// Login: POST /auth/otp/send → email with a 6-digit code → POST /auth/otp/verify.
// The session token is random; only its SHA-256 is stored. Browsers get it as an
// httpOnly cookie; mobile apps can send it as `Authorization: Bearer <token>`.

import { and, count, desc, eq, gt, isNull } from "drizzle-orm";
import { NextResponse, type NextRequest } from "next/server";
import { getDb, schema } from "@/db/client";
import { hmacSha256Hex, randomDigits, randomToken, safeEqual, sha256 } from "./crypto";
import { env } from "./env";
import { ApiError, badRequest, forbidden, tooMany, unauthorized } from "./http";
import { sendOtpEmail, type OtpEmail } from "./email";

const { users, sessions, otpCodes } = schema;

export const SESSION_COOKIE = "dd_session";
const SESSION_DAYS = 30;
const OTP_TTL_MS = 5 * 60 * 1000;
const OTP_MAX_ATTEMPTS = 5;
const OTP_RESEND_COOLDOWN_MS = 30 * 1000;
const OTP_PER_EMAIL_PER_HOUR = 5;
const OTP_PER_IP_PER_HOUR = 20;

export type SessionUser = typeof users.$inferSelect;

function otpHash(email: string, code: string): string {
  return hmacSha256Hex(env.otpSecret(), `${email}:${code}`);
}

/** Lowercases and checks an email address. Throws a 400 for anything that is not one. */
export function normalizeEmail(input: string): string {
  const email = input.trim().toLowerCase();
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
    throw badRequest("Enter a valid email address.");
  }
  return email;
}

export async function sendOtp(email: string, ip: string, mail: Omit<OtpEmail, "name">): Promise<{ expiresInSeconds: number; devCode?: string }> {
  const db = await getDb();
  const now = Date.now();
  const hourAgo = new Date(now - 60 * 60 * 1000);

  const [latest] = await db
    .select({ createdAt: otpCodes.createdAt })
    .from(otpCodes)
    .where(eq(otpCodes.email, email))
    .orderBy(desc(otpCodes.createdAt))
    .limit(1);
  if (latest && now - latest.createdAt.getTime() < OTP_RESEND_COOLDOWN_MS) {
    throw tooMany("Please wait 30 seconds before requesting another code.");
  }
  const [{ value: perEmail }] = await db
    .select({ value: count() })
    .from(otpCodes)
    .where(and(eq(otpCodes.email, email), gt(otpCodes.createdAt, hourAgo)));
  if (perEmail >= OTP_PER_EMAIL_PER_HOUR) throw tooMany("Too many codes requested. Try again in an hour.");
  const [{ value: perIp }] = await db
    .select({ value: count() })
    .from(otpCodes)
    .where(and(eq(otpCodes.ip, ip), gt(otpCodes.createdAt, hourAgo)));
  if (perIp >= OTP_PER_IP_PER_HOUR) throw tooMany("Too many codes requested. Try again later.");

  const code = randomDigits(6);
  const [inserted] = await db
    .insert(otpCodes)
    .values({ email, codeHash: otpHash(email, code), expiresAt: new Date(now + OTP_TTL_MS), ip })
    .returning({ id: otpCodes.id });
  const [known] = await db.select({ name: users.name }).from(users).where(eq(users.email, email)).limit(1);
  try {
    await sendOtpEmail(email, code, { ...mail, name: known?.name });
  } catch (err) {
    // Not sent: remove the code so it does not count against the resend limits.
    await db.delete(otpCodes).where(eq(otpCodes.id, inserted!.id));
    console.error("[email] could not send the login code:", err);
    throw new ApiError(502, "email_failed", "We could not send the email. Please try again in a minute.");
  }

  // With the console email provider (development only) the code is also returned,
  // so the login flow can be tested without a mailbox.
  const devCode = env.emailProvider() === "console" && !env.isProd ? code : undefined;
  return { expiresInSeconds: OTP_TTL_MS / 1000, devCode };
}

/** A name to start with, from the email address: "avnish.kumar99@x.com" → "Avnish Kumar". */
export function nameFromEmail(email: string): string {
  const words = email
    .split("@")[0]!
    .split(/[^a-zA-Z]+/)
    .filter(Boolean)
    .map((w) => w[0]!.toUpperCase() + w.slice(1).toLowerCase());
  return words.join(" ").slice(0, 80) || "Devotee";
}

/**
 * Checks the code and returns the user. A new account (or one without a name) gets the
 * name given, else one made from the email address; `isNew` tells the client to let the
 * user confirm or change it.
 */
export async function verifyOtp(
  email: string,
  code: string,
  name?: string,
): Promise<{ user: SessionUser; isNew: boolean }> {
  const db = await getDb();
  const [otp] = await db
    .select()
    .from(otpCodes)
    .where(and(eq(otpCodes.email, email), isNull(otpCodes.consumedAt), gt(otpCodes.expiresAt, new Date())))
    .orderBy(desc(otpCodes.createdAt))
    .limit(1);
  if (!otp) throw badRequest("This code has expired. Please request a new one.");
  if (otp.attempts >= OTP_MAX_ATTEMPTS) throw tooMany("Too many wrong attempts. Please request a new code.");

  if (!safeEqual(otp.codeHash, otpHash(email, code))) {
    await db
      .update(otpCodes)
      .set({ attempts: otp.attempts + 1 })
      .where(eq(otpCodes.id, otp.id));
    throw badRequest("The code is not correct.");
  }

  // Consume the code; the WHERE makes a second, concurrent verify of the same code fail.
  const consumed = await db
    .update(otpCodes)
    .set({ consumedAt: new Date() })
    .where(and(eq(otpCodes.id, otp.id), isNull(otpCodes.consumedAt)))
    .returning({ id: otpCodes.id });
  if (consumed.length === 0) throw badRequest("This code has already been used.");

  const isAdmin = env.adminEmails().includes(email);
  const [existing] = await db.select().from(users).where(eq(users.email, email)).limit(1);
  if (existing) {
    const patch: Partial<typeof users.$inferInsert> = {};
    if (!existing.name) patch.name = name || nameFromEmail(email);
    if (isAdmin && existing.role !== "admin") patch.role = "admin";
    if (Object.keys(patch).length === 0) return { user: existing, isNew: false };
    const [updated] = await db.update(users).set(patch).where(eq(users.id, existing.id)).returning();
    return { user: updated!, isNew: !existing.name };
  }
  const [created] = await db
    .insert(users)
    .values({ email, name: name || nameFromEmail(email), role: isAdmin ? "admin" : "user" })
    .onConflictDoUpdate({ target: users.email, set: { updatedAt: new Date() } })
    .returning();
  return { user: created!, isNew: true };
}

export async function createSession(userId: string, req: NextRequest): Promise<{ token: string; expiresAt: Date }> {
  const db = await getDb();
  const token = randomToken();
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000);
  await db.insert(sessions).values({
    userId,
    tokenHash: sha256(token),
    expiresAt,
    userAgent: req.headers.get("user-agent")?.slice(0, 300) ?? null,
    ip: req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? null,
  });
  return { token, expiresAt };
}

export function setSessionCookie(res: NextResponse, token: string, expiresAt: Date): NextResponse {
  res.cookies.set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: env.isProd,
    sameSite: "lax",
    path: "/",
    expires: expiresAt,
  });
  return res;
}

export function clearSessionCookie(res: NextResponse): NextResponse {
  res.cookies.set(SESSION_COOKIE, "", { httpOnly: true, secure: env.isProd, sameSite: "lax", path: "/", maxAge: 0 });
  return res;
}

function sessionToken(req: NextRequest): string | undefined {
  const header = req.headers.get("authorization");
  if (header?.toLowerCase().startsWith("bearer ")) return header.slice(7).trim() || undefined;
  return req.cookies.get(SESSION_COOKIE)?.value || undefined;
}

export async function currentUser(req: NextRequest): Promise<SessionUser | null> {
  const token = sessionToken(req);
  return token ? userFromToken(token) : null;
}

/** The user of a session token, if the session is still valid. */
export async function userFromToken(token: string): Promise<SessionUser | null> {
  const db = await getDb();
  const [row] = await db
    .select({ user: users })
    .from(sessions)
    .innerJoin(users, eq(users.id, sessions.userId))
    .where(and(eq(sessions.tokenHash, sha256(token)), gt(sessions.expiresAt, new Date())))
    .limit(1);
  return row?.user ?? null;
}

export async function requireUser(req: NextRequest): Promise<SessionUser> {
  const user = await currentUser(req);
  if (!user) throw unauthorized();
  return user;
}

export async function requireAdmin(req: NextRequest): Promise<SessionUser> {
  const user = await requireUser(req);
  if (user.role !== "admin") throw forbidden();
  return user;
}

export async function endSession(req: NextRequest): Promise<void> {
  const token = sessionToken(req);
  if (!token) return;
  const db = await getDb();
  await db.delete(sessions).where(eq(sessions.tokenHash, sha256(token)));
}

export function publicUser(user: SessionUser) {
  return {
    id: user.id,
    phone: user.phone,
    name: user.name,
    email: user.email,
    role: user.role,
    language: user.language,
    gotra: user.gotra,
    dateOfBirth: user.dateOfBirth,
    createdAt: user.createdAt,
  };
}
