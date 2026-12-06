// Shared helpers for API route handlers: errors, JSON bodies, query strings, pagination.

import type { NextRequest } from "next/server";
import { z, ZodError, type ZodType } from "zod";

export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
    public details?: unknown,
  ) {
    super(message);
  }
}

export const badRequest = (message: string, details?: unknown) =>
  new ApiError(400, "bad_request", message, details);
export const unauthorized = (message = "Please log in to continue.") =>
  new ApiError(401, "unauthorized", message);
export const forbidden = (message = "You are not allowed to do this.") => new ApiError(403, "forbidden", message);
export const notFound = (message = "Not found.") => new ApiError(404, "not_found", message);
export const conflict = (message: string) => new ApiError(409, "conflict", message);
export const tooMany = (message: string) => new ApiError(429, "too_many_requests", message);

export function json(data: unknown, init?: ResponseInit): Response {
  return Response.json(data, init);
}

/** Postgres error code, whether thrown by the driver directly or wrapped by Drizzle. */
function pgCode(err: unknown): string | undefined {
  const e = err as { code?: unknown; cause?: { code?: unknown } };
  if (typeof e?.code === "string") return e.code;
  if (typeof e?.cause?.code === "string") return e.cause.code;
  return undefined;
}

export function errorResponse(err: unknown): Response {
  if (err instanceof ApiError) {
    return json({ error: { code: err.code, message: err.message, details: err.details } }, { status: err.status });
  }
  if (err instanceof ZodError) {
    return json(
      {
        error: {
          code: "validation_error",
          message: "Some fields are missing or invalid.",
          details: err.issues.map((i) => ({ path: i.path.join("."), message: i.message })),
        },
      },
      { status: 400 },
    );
  }
  const code = pgCode(err);
  if (code === "23505") {
    return json({ error: { code: "conflict", message: "This already exists." } }, { status: 409 });
  }
  if (code === "23503") {
    return json(
      { error: { code: "invalid_reference", message: "A linked record does not exist or is still in use." } },
      { status: 409 },
    );
  }
  console.error("[api] unexpected error", err);
  return json({ error: { code: "internal_error", message: "Something went wrong. Please try again." } }, { status: 500 });
}

type Handler<C> = (req: NextRequest, ctx: C) => Promise<Response>;

/** Wraps a route handler so every error becomes a JSON error response. */
export function route<C = unknown>(fn: Handler<C>): Handler<C> {
  return async (req, ctx) => {
    try {
      return await fn(req, ctx);
    } catch (err) {
      return errorResponse(err);
    }
  };
}

export async function readJson<T extends ZodType>(req: Request, schema: T): Promise<z.output<T>> {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    throw badRequest("Request body must be JSON.");
  }
  return schema.parse(body);
}

export function readQuery<T extends ZodType>(req: NextRequest, schema: T): z.output<T> {
  return schema.parse(Object.fromEntries(req.nextUrl.searchParams));
}

export const paginationQuery = {
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
};

export function paged<T>(data: T[], page: number, limit: number, total: number) {
  return { data, page, limit, total, hasMore: page * limit < total };
}

export function clientIp(req: Request): string {
  const fwd = req.headers.get("x-forwarded-for");
  if (fwd) return fwd.split(",")[0]!.trim();
  return req.headers.get("x-real-ip") ?? "unknown";
}

/** Escape % and _ so user input is matched literally inside ILIKE patterns. */
export function likePattern(q: string): string {
  return `%${q.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
}
