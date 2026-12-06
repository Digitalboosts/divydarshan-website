import { eq } from "drizzle-orm";
import { z, type ZodType } from "zod";
import { getDb } from "@/db/client";
import { requireAdmin } from "@/lib/auth";
import { badRequest, json, notFound, readJson, route } from "@/lib/http";
import { resourceOr404 } from "@/lib/admin";

type Ctx = { params: Promise<{ resource: string; id: string }> };

async function params(ctx: Ctx) {
  const { resource, id } = await ctx.params;
  if (!z.uuid().safeParse(id).success) throw notFound();
  return { resource, id };
}

/** GET /api/v1/admin/:resource/:id */
export const GET = route<Ctx>(async (req, ctx) => {
  await requireAdmin(req);
  const { resource, id } = await params(ctx);
  const r = resourceOr404(resource, "read");
  const db = await getDb();
  const [row] = await db.select().from(r.table).where(eq(r.idColumn, id)).limit(1);
  if (!row) throw notFound();
  return json({ data: row });
});

/** PATCH /api/v1/admin/:resource/:id — partial update. */
export const PATCH = route<Ctx>(async (req, ctx) => {
  const admin = await requireAdmin(req);
  const { resource, id } = await params(ctx);
  const r = resourceOr404(resource, "update");
  const body = await readJson(req, r.update as ZodType<Record<string, unknown>>);
  if (Object.keys(body).length === 0) throw badRequest("Nothing to update.");
  if (resource === "users" && id === admin.id && body.role && body.role !== "admin") {
    throw badRequest("You cannot remove your own admin role.");
  }
  const db = await getDb();
  const [row] = await db.update(r.table).set(body).where(eq(r.idColumn, id)).returning();
  if (!row) throw notFound();
  return json({ data: row });
});

/** DELETE /api/v1/admin/:resource/:id */
export const DELETE = route<Ctx>(async (req, ctx) => {
  await requireAdmin(req);
  const { resource, id } = await params(ctx);
  const r = resourceOr404(resource, "delete");
  const db = await getDb();
  const deleted = await db.delete(r.table).where(eq(r.idColumn, id)).returning();
  if (deleted.length === 0) throw notFound();
  return json({ deleted: true });
});
