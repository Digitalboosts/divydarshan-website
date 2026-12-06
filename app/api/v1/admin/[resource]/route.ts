import { and, count, eq, getTableColumns, ilike, isNull, or, type SQL } from "drizzle-orm";
import { z, type ZodType } from "zod";
import { getDb } from "@/db/client";
import { resourceOr404 } from "@/lib/admin";
import { requireAdmin } from "@/lib/auth";
import { json, likePattern, paged, paginationQuery, readJson, readQuery, route } from "@/lib/http";

type Ctx = { params: Promise<{ resource: string }> };

/**
 * GET /api/v1/admin/:resource?q=&page=&limit=
 * Also, for tables with these columns: pujaId=<uuid> (or pujaId=none for rows without a
 * puja), isActive=true|false, status=<value>.
 */
export const GET = route<Ctx>(async (req, ctx) => {
  await requireAdmin(req);
  const { resource } = await ctx.params;
  const r = resourceOr404(resource, "list");
  const q = readQuery(
    req,
    z.object({
      ...paginationQuery,
      limit: z.coerce.number().int().min(1).max(200).default(50),
      q: z.string().trim().max(100).optional(),
      pujaId: z.union([z.uuid(), z.literal("none")]).optional(),
      isActive: z.enum(["true", "false"]).optional(),
      status: z.string().trim().max(40).optional(),
    }),
  );
  const columns = getTableColumns(r.table);
  const conditions: SQL[] = [];
  if (q.q && r.search.length) conditions.push(or(...r.search.map((c) => ilike(c, likePattern(q.q!))))!);
  if (q.pujaId && columns.pujaId) conditions.push(q.pujaId === "none" ? isNull(columns.pujaId) : eq(columns.pujaId, q.pujaId));
  if (q.isActive && columns.isActive) conditions.push(eq(columns.isActive, q.isActive === "true"));
  if (q.status && columns.status) conditions.push(eq(columns.status, q.status));
  const where = conditions.length ? and(...conditions) : undefined;
  const db = await getDb();
  const [rows, [{ total }]] = await Promise.all([
    db
      .select()
      .from(r.table)
      .where(where)
      .orderBy(...r.orderBy)
      .limit(q.limit)
      .offset((q.page - 1) * q.limit),
    db.select({ total: count() }).from(r.table).where(where),
  ]);
  return json(paged(rows, q.page, q.limit, total));
});

/** POST /api/v1/admin/:resource — create. Money fields are in paise. */
export const POST = route<Ctx>(async (req, ctx) => {
  await requireAdmin(req);
  const { resource } = await ctx.params;
  const r = resourceOr404(resource, "create");
  const body = await readJson(req, r.create as ZodType<Record<string, unknown>>);
  const db = await getDb();
  const [row] = await db.insert(r.table).values(body).returning();
  return json({ data: row }, { status: 201 });
});
