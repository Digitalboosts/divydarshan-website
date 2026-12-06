// Admin CRUD resources. Each entry exposes a table under /api/v1/admin/<name>
// with list (search + pagination), read, create, update and delete, as allowed.
// Input is validated with schemas generated from the table definitions.

import { asc, desc, getTableColumns, type AnyColumn, type SQL } from "drizzle-orm";
import type { PgTable } from "drizzle-orm/pg-core";
import { createSchemaFactory } from "drizzle-zod";
import { z, type ZodObject, type ZodType } from "zod";
import { schema } from "@/db/client";
import { forbidden, notFound } from "./http";

const { createInsertSchema } = createSchemaFactory({ coerce: { date: true } });

type Op = "list" | "read" | "create" | "update" | "delete";

export type Resource = {
  table: PgTable;
  idColumn: AnyColumn;
  search: AnyColumn[];
  orderBy: SQL[];
  ops: Op[];
  create?: ZodType;
  update?: ZodType;
};

const SERVER_FIELDS = { id: true, createdAt: true, updatedAt: true } as const;

/** Insert schema for a content table: server-managed fields removed. */
function insertSchema(table: PgTable, extraOmit: string[] = []): ZodObject {
  const base = createInsertSchema(table) as unknown as ZodObject;
  const omit: Record<string, true> = { ...SERVER_FIELDS };
  for (const key of extraOmit) omit[key] = true;
  const known = Object.fromEntries(Object.keys(omit).filter((k) => k in base.shape).map((k) => [k, true as const]));
  return base.omit(known as Record<string, true> & Record<number, never>);
}

const lowerSlug = z
  .string()
  .trim()
  .min(1)
  .max(160)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Use lower-case letters, numbers and hyphens.");

function content(table: PgTable, opts: { search: AnyColumn[]; orderBy: SQL[]; omit?: string[]; extend?: Record<string, ZodType> }): Resource {
  let create = insertSchema(table, opts.omit);
  if ("slug" in create.shape) create = create.extend({ slug: lowerSlug });
  if (opts.extend) create = create.extend(opts.extend);
  const columns = getTableColumns(table);
  return {
    table,
    idColumn: columns.id!,
    search: opts.search,
    orderBy: opts.orderBy,
    ops: ["list", "read", "create", "update", "delete"],
    create,
    update: create.partial(),
  };
}

const s = schema;

export const adminResources: Record<string, Resource> = {
  deities: content(s.deities, { search: [s.deities.name, s.deities.slug], orderBy: [asc(s.deities.sortOrder), asc(s.deities.name)] }),
  temples: content(s.temples, { search: [s.temples.name, s.temples.city, s.temples.slug], orderBy: [asc(s.temples.name)] }),
  "puja-categories": content(s.pujaCategories, {
    search: [s.pujaCategories.name, s.pujaCategories.slug],
    orderBy: [asc(s.pujaCategories.sortOrder), asc(s.pujaCategories.name)],
  }),
  pujas: content(s.pujas, { search: [s.pujas.title, s.pujas.slug], orderBy: [desc(s.pujas.createdAt)] }),
  "puja-packages": content(s.pujaPackages, {
    search: [s.pujaPackages.name],
    orderBy: [asc(s.pujaPackages.pujaId), asc(s.pujaPackages.sortOrder)],
    extend: { price: z.number().int().min(0), mrp: z.number().int().min(0).nullish() },
  }),
  "puja-events": content(s.pujaEvents, {
    search: [s.pujaEvents.occasion],
    orderBy: [desc(s.pujaEvents.startsAt)],
    omit: ["bookedCount"],
  }),
  offerings: content(s.offerings, {
    search: [s.offerings.name, s.offerings.slug],
    orderBy: [asc(s.offerings.sortOrder), asc(s.offerings.name)],
    extend: { price: z.number().int().min(0), mrp: z.number().int().min(0).nullish() },
  }),
  "product-categories": content(s.productCategories, {
    search: [s.productCategories.name, s.productCategories.slug],
    orderBy: [asc(s.productCategories.sortOrder)],
  }),
  products: content(s.products, {
    search: [s.products.name, s.products.slug],
    orderBy: [desc(s.products.createdAt)],
    extend: { price: z.number().int().min(0), mrp: z.number().int().min(0).nullish(), stock: z.number().int().min(0) },
  }),
  coupons: content(s.coupons, {
    search: [s.coupons.code, s.coupons.description],
    orderBy: [desc(s.coupons.createdAt)],
    omit: ["usedCount"],
    extend: {
      code: z
        .string()
        .trim()
        .min(3)
        .max(40)
        .transform((v) => v.toUpperCase()),
      discountValue: z.number().int().min(1),
    },
  }),
  "blog-categories": content(s.blogCategories, {
    search: [s.blogCategories.name, s.blogCategories.slug],
    orderBy: [asc(s.blogCategories.sortOrder)],
  }),
  blogs: content(s.blogs, { search: [s.blogs.title, s.blogs.slug], orderBy: [desc(s.blogs.createdAt)] }),
  gyan: content(s.gyanArticles, { search: [s.gyanArticles.title, s.gyanArticles.slug], orderBy: [desc(s.gyanArticles.createdAt)] }),
  festivals: content(s.festivals, { search: [s.festivals.name, s.festivals.slug], orderBy: [desc(s.festivals.date)] }),
  rashifal: content(s.rashifal, {
    search: [s.rashifal.summary],
    orderBy: [desc(s.rashifal.periodStart), asc(s.rashifal.sign)],
  }),
  cities: content(s.cities, { search: [s.cities.name, s.cities.slug], orderBy: [asc(s.cities.sortOrder), asc(s.cities.name)] }),

  // Moderation and support: no create; only some fields may change.
  reviews: {
    table: s.reviews,
    idColumn: s.reviews.id,
    search: [s.reviews.displayName, s.reviews.text],
    orderBy: [desc(s.reviews.createdAt)],
    ops: ["list", "read", "update", "delete"],
    update: z.object({ isApproved: z.boolean(), isFeatured: z.boolean(), displayName: z.string().min(1) }).partial(),
  },
  "support-tickets": {
    table: s.supportTickets,
    idColumn: s.supportTickets.id,
    search: [s.supportTickets.subject, s.supportTickets.name, s.supportTickets.phone],
    orderBy: [desc(s.supportTickets.createdAt)],
    ops: ["list", "read", "update"],
    update: z
      .object({ status: z.enum(["open", "in_progress", "resolved", "closed"]), adminNote: z.string().nullable() })
      .partial(),
  },
  users: {
    table: s.users,
    idColumn: s.users.id,
    search: [s.users.phone, s.users.name, s.users.email],
    orderBy: [desc(s.users.createdAt)],
    ops: ["list", "read", "update"],
    update: z
      .object({ name: z.string().nullable(), email: z.email().nullable(), role: z.enum(["user", "admin"]) })
      .partial(),
  },
};

export function resourceOr404(name: string, op: Op): Resource {
  const r = adminResources[name];
  if (!r) throw notFound(`Unknown admin resource "${name}".`);
  if (!r.ops.includes(op)) throw forbidden(`"${name}" does not support ${op}.`);
  return r;
}
