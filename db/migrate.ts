// Applies the SQL migrations in db/migrations to DATABASE_URL.
// Usage: npm run db:migrate   (reads .env.local / .env)

import { loadEnvConfig } from "@next/env";
import path from "node:path";
import { databaseUrl, getDb } from "./client";

async function main() {
  loadEnvConfig(process.cwd(), process.env.NODE_ENV !== "production");
  const url = databaseUrl();
  const migrationsFolder = path.join(process.cwd(), "db/migrations");
  const db = await getDb();
  if (url.startsWith("pglite:")) {
    const { migrate } = await import("drizzle-orm/pglite/migrator");
    await migrate(db as never, { migrationsFolder });
  } else {
    const { migrate } = await import("drizzle-orm/neon-serverless/migrator");
    await migrate(db, { migrationsFolder });
  }
  console.log("Migrations applied.");
  process.exit(0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
