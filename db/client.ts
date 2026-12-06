// Database connection.
//
// DATABASE_URL decides the driver:
//   postgres://… / postgresql://…   Neon (production, and local work against a Neon branch)
//   pglite:./.data/pglite            PGlite, an in-process Postgres kept in a local folder
//   pglite:memory                    PGlite in memory (tests)
//
// Neon uses the WebSocket driver so that transactions work (orders and payments
// need them). The connection is created once and reused across requests.

import { Pool, neonConfig } from "@neondatabase/serverless";
import { drizzle as drizzleNeon, type NeonDatabase } from "drizzle-orm/neon-serverless";
import * as schema from "./schema";

export type Db = NeonDatabase<typeof schema>;
export type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];
export type DbOrTx = Db | Tx;

type Holder = { db?: Promise<Db> };
const holder = globalThis as unknown as { __ddDb?: Holder };
holder.__ddDb ??= {};

export function databaseUrl(): string {
  const url = process.env.DATABASE_URL;
  if (!url) {
    throw new Error(
      "DATABASE_URL is not set. Add your Neon connection string to .env.local (see .env.example).",
    );
  }
  return url;
}

async function connect(url: string): Promise<Db> {
  if (url.startsWith("pglite:")) {
    const { PGlite } = await import("@electric-sql/pglite");
    const { drizzle } = await import("drizzle-orm/pglite");
    const where = url.slice("pglite:".length);
    if (where !== "memory") {
      const { mkdir } = await import("node:fs/promises");
      const path = await import("node:path");
      await mkdir(path.dirname(path.resolve(where)), { recursive: true });
    }
    const client = where === "memory" ? new PGlite() : new PGlite(where);
    return drizzle(client, { schema }) as unknown as Db;
  }

  if (typeof globalThis.WebSocket === "undefined") {
    // Node 20 has no built-in WebSocket; Node 22+ (Vercel's default) does.
    const { default: ws } = await import("ws");
    neonConfig.webSocketConstructor = ws;
  }
  const pool = new Pool({ connectionString: url, max: 5 });
  return drizzleNeon(pool, { schema });
}

export function getDb(): Promise<Db> {
  const h = holder.__ddDb!;
  if (!h.db) {
    h.db = connect(databaseUrl()).catch((err) => {
      h.db = undefined;
      throw err;
    });
  }
  return h.db;
}

export { schema };
