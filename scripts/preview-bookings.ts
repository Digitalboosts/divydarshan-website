// Opens booking on a local copy of the site, to see and test the checkout with the
// imported reference pujas and bhet offerings (which are imported as drafts with no dates).
//
//   on   makes every draft puja and bhet offering Live and gives each puja without an open
//        date two "Preview date" dates (in 3 and 10 days, 10:00 IST);
//   off  undoes exactly what "on" changed (it keeps a list in .data/preview-bookings.json);
//        a preview date that someone booked is cancelled instead of deleted.
//
// Usage (the site must be running; ADMIN_TOKEN is the token from POST /api/v1/auth/otp/verify
// for a number listed in ADMIN_PHONES):
//   ADMIN_TOKEN=... npx tsx scripts/preview-bookings.ts on|off
// With a remote database (e.g. Neon) the undo list is .data/preview-bookings-remote.json:
// run "off" before going live so customers never see the made-up dates.
// Only for http://localhost with the local pglite database (the dates are made up);
// --allow-remote to override.

import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { loadEnvConfig } from "@next/env";

// The local site uses .env.local; refuse when that points at a real database (e.g. Neon).
loadEnvConfig(process.cwd(), true);

const BASE_URL = (process.env.BASE_URL ?? "http://localhost:3000").replace(/\/+$/, "");
const BASE = `${BASE_URL}/api/v1/admin`;
const TOKEN = process.env.ADMIN_TOKEN;
const mode = process.argv[2];
const LOCAL_DB = (process.env.DATABASE_URL ?? "").startsWith("pglite:");
// One undo list per database, so "off" on one never touches ids from the other.
const STATE = path.join(process.cwd(), ".data", LOCAL_DB ? "preview-bookings.json" : "preview-bookings-remote.json");
const OCCASION = "Preview date";

if (!TOKEN || (mode !== "on" && mode !== "off")) {
  console.error("Usage: ADMIN_TOKEN=... npx tsx scripts/preview-bookings.ts on|off");
  process.exit(1);
}
if (!LOCAL_DB && !process.argv.includes("--allow-remote")) {
  console.error("Refusing: DATABASE_URL in .env.local is not the local pglite database. Use --allow-remote to override.");
  process.exit(1);
}
if (!/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(BASE_URL) && !process.argv.includes("--allow-remote")) {
  console.error(`Refusing to change ${BASE_URL}: preview dates are made up. Use --allow-remote to override.`);
  process.exit(1);
}

type Row = { id: string; isActive?: boolean; pujaId?: string; status?: string; bookedCount?: number; bookingClosesAt?: string };
type State = { pujas: string[]; offerings: string[]; events: string[] };

async function api<T>(method: string, p: string, body?: unknown): Promise<T> {
  const res = await fetch(`${BASE}/${p}`, {
    method,
    headers: { authorization: `Bearer ${TOKEN}`, ...(body ? { "content-type": "application/json" } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`${method} ${p}: ${res.status} ${JSON.stringify(data).slice(0, 200)}`);
  return data as T;
}

async function all(resource: string, query: string): Promise<Row[]> {
  const rows: Row[] = [];
  for (let page = 1; ; page++) {
    const d = await api<{ data: Row[]; hasMore: boolean }>("GET", `${resource}?${query}&limit=200&page=${page}`);
    rows.push(...d.data);
    if (!d.hasMore) return rows;
  }
}

/** Runs fn over items, a few at a time. */
async function each<T>(items: T[], fn: (item: T) => Promise<void>, label: string) {
  let done = 0;
  const queue = [...items];
  await Promise.all(
    Array.from({ length: 8 }, async () => {
      for (let item = queue.shift(); item !== undefined; item = queue.shift()) {
        await fn(item);
        if (++done % 50 === 0) console.log(`  ${label}: ${done}/${items.length}`);
      }
    }),
  );
  console.log(`${label}: ${items.length}`);
}

async function load(): Promise<State> {
  try {
    return JSON.parse(await readFile(STATE, "utf8")) as State;
  } catch {
    return { pujas: [], offerings: [], events: [] };
  }
}

async function on() {
  const state = await load();
  const pujas = await all("pujas", "isActive=false");
  await each(pujas, async (p) => void (await api("PATCH", `pujas/${p.id}`, { isActive: true })), "pujas made Live");
  state.pujas.push(...pujas.map((p) => p.id));

  const offerings = await all("offerings", "pujaId=none&isActive=false");
  await each(offerings, async (o) => void (await api("PATCH", `offerings/${o.id}`, { isActive: true })), "bhet offerings made Live");
  state.offerings.push(...offerings.map((o) => o.id));

  const now = Date.now();
  const open = new Set(
    (await all("puja-events", "status=scheduled"))
      .filter((e) => Date.parse(e.bookingClosesAt!) > now)
      .map((e) => e.pujaId),
  );
  const needDates = (await all("pujas", "isActive=true")).filter((p) => !open.has(p.id));
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());
  const tenAm = Date.parse(`${today}T10:00:00+05:30`);
  await each(
    needDates,
    async (p) => {
      for (const days of [3, 10]) {
        const startsAt = new Date(tenAm + days * 86_400_000);
        const { data } = await api<{ data: Row }>("POST", "puja-events", {
          pujaId: p.id,
          startsAt: startsAt.toISOString(),
          bookingClosesAt: new Date(startsAt.getTime() - 6 * 3_600_000).toISOString(),
          occasion: OCCASION,
        });
        state.events.push(data.id);
      }
    },
    "pujas given preview dates",
  );

  await mkdir(path.dirname(STATE), { recursive: true });
  await writeFile(STATE, JSON.stringify(state));
  console.log(`Done. Undo with: npx tsx scripts/preview-bookings.ts off`);
}

async function off() {
  const state = await load();
  await each(
    state.events,
    async (id) => {
      const { data } = await api<{ data: Row }>("GET", `puja-events/${id}`).catch(() => ({ data: null as Row | null }));
      if (!data) return;
      if ((data.bookedCount ?? 0) > 0) await api("PATCH", `puja-events/${id}`, { status: "cancelled" });
      else await api("DELETE", `puja-events/${id}`);
    },
    "preview dates removed",
  );
  await each(state.pujas, async (id) => void (await api("PATCH", `pujas/${id}`, { isActive: false }).catch(() => {})), "pujas back to Draft");
  await each(
    state.offerings,
    async (id) => void (await api("PATCH", `offerings/${id}`, { isActive: false }).catch(() => {})),
    "bhet offerings back to Draft",
  );
  await writeFile(STATE, JSON.stringify({ pujas: [], offerings: [], events: [] }));
  console.log("Done.");
}

(mode === "on" ? on() : off()).catch((err) => {
  console.error(err);
  process.exit(1);
});
