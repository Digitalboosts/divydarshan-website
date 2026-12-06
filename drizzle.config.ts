import { defineConfig } from "drizzle-kit";

// `npm run db:generate` turns changes in db/schema.ts into SQL migrations in
// db/migrations. Apply them with `npm run db:migrate` (works for Neon and PGlite).
export default defineConfig({
  dialect: "postgresql",
  schema: "./db/schema.ts",
  out: "./db/migrations",
  strict: true,
  verbose: true,
});
