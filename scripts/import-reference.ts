// Imports the reference data sheets (built by scripts/extract-reference.py) into the
// database through the admin API, as DRAFTS: nothing shows on the site until it has been
// rewritten and switched on (isActive: true) in the admin. Reference images are not
// imported (they are another site's files); add your own photos.
//
//   pujas  data/reference/pujas.json -> pujas (+ packages), temples, deities, categories
//   bhet   data/reference/bhet.json  -> offerings (chadhava / daan / prasad / bhet) per temple
//
// Usage (the site must be running; ADMIN_TOKEN is the token from POST /api/v1/auth/otp/verify
// for an email listed in ADMIN_EMAILS):
//   ADMIN_TOKEN=... npx tsx scripts/import-reference.ts [pujas|bhet|all] [--update-drafts]
//   BASE_URL=https://your-site.vercel.app ADMIN_TOKEN=... npx tsx scripts/import-reference.ts all
// Running it again skips what already exists. --update-drafts refreshes the benefits and FAQs
// of puja drafts that nobody has edited since they were imported (still inactive, unchanged).

import { readFile } from "node:fs/promises";
import path from "node:path";

type RefItem = {
  group: string | null;
  name: string;
  devotees: number;
  price_inr: number | null;
  mrp_inr: number | null;
  includes_prasad: boolean;
  description: string;
  includes: string[];
};
type RefEntry = {
  slug: string;
  title: string;
  main_benefit: string;
  description_markdown: string;
  category: string;
  deity: string | null;
  temple: string | null;
  city: string | null;
  benefits: { name: string; description: string }[];
  faqs: { q: string; a: string }[];
  packages?: RefItem[];
  offerings?: RefItem[];
};

const args = process.argv.slice(2);
const MODE = args.find((a) => !a.startsWith("--")) ?? "all";
const UPDATE_DRAFTS = args.includes("--update-drafts");
const BASE = (process.env.BASE_URL ?? "http://localhost:3000").replace(/\/+$/, "") + "/api/v1/admin";
const TOKEN = process.env.ADMIN_TOKEN;
if (!TOKEN || !["pujas", "bhet", "all"].includes(MODE)) {
  console.error("Usage: ADMIN_TOKEN=... npx tsx scripts/import-reference.ts [pujas|bhet|all] [--update-drafts]");
  process.exit(1);
}

const STATES: Record<string, string> = {
  varanasi: "Uttar Pradesh",
  kashi: "Uttar Pradesh",
  prayagraj: "Uttar Pradesh",
  ayodhya: "Uttar Pradesh",
  faizabad: "Uttar Pradesh",
  mathura: "Uttar Pradesh",
  vrindavan: "Uttar Pradesh",
  ujjain: "Madhya Pradesh",
  omkareshwar: "Madhya Pradesh",
  datia: "Madhya Pradesh",
  haridwar: "Uttarakhand",
  rishikesh: "Uttarakhand",
  kolkata: "West Bengal",
  puri: "Odisha",
  nashik: "Maharashtra",
  trimbakeshwar: "Maharashtra",
  pune: "Maharashtra",
  guwahati: "Assam",
  kamakhya: "Assam",
  gaya: "Bihar",
  delhi: "Delhi",
  "new delhi": "Delhi",
  jaipur: "Rajasthan",
  "nalkheda": "Madhya Pradesh",
  "kanchipuram": "Tamil Nadu",
  "madurai": "Tamil Nadu",
  "tirupati": "Andhra Pradesh",
};

const slugify = (s: string) =>
  s
    .normalize("NFKD")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 150) || "item";
const titleCase = (s: string) => s.replace(/[-_]+/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
const stripEmoji = (s: string) => s.replace(/[\p{Extended_Pictographic}\u{1F534}\u{1F538}️]/gu, "").trim();

async function api<T>(method: string, resource: string, body?: unknown): Promise<T> {
  const res = await fetch(`${BASE}/${resource}`, {
    method,
    headers: { authorization: `Bearer ${TOKEN}`, "content-type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = (await res.json().catch(() => ({}))) as { error?: { message: string; details?: unknown } };
  if (!res.ok) throw new Error(`${method} ${resource}: ${res.status} ${data.error?.message ?? ""} ${JSON.stringify(data.error?.details ?? "")}`);
  return data as T;
}

type Row = { id: string; slug: string; isActive?: boolean; createdAt?: string; updatedAt?: string };

/** Every row of an admin resource, by slug. */
async function rowsBySlug(resource: string): Promise<Map<string, Row>> {
  const out = new Map<string, Row>();
  for (let page = 1; ; page++) {
    const r = await api<{ data: Row[]; hasMore: boolean }>("GET", `${resource}?limit=50&page=${page}`);
    for (const row of r.data) out.set(row.slug, row);
    if (!r.hasMore) return out;
  }
}

/** slug -> id for every row of an admin resource. */
async function slugIndex(resource: string): Promise<Map<string, string>> {
  return new Map([...(await rowsBySlug(resource))].map(([slug, row]) => [slug, row.id]));
}

async function ensure(index: Map<string, string>, resource: string, slug: string, body: Record<string, unknown>) {
  const existing = index.get(slug);
  if (existing) return existing;
  const { data } = await api<{ data: { id: string } }>("POST", resource, { slug, ...body });
  index.set(slug, data.id);
  return data.id;
}

/** Slugs for a list; when two normalise to the same slug, later ones get -2, -3… (same on every run). */
function uniqueSlugs(sources: string[]): string[] {
  const used = new Map<string, number>();
  return sources.map((s) => {
    const base = slugify(s);
    const n = (used.get(base) ?? 0) + 1;
    used.set(base, n);
    return n === 1 ? base : `${slugify(s).slice(0, 145)}-${n}`;
  });
}

async function load(name: string): Promise<RefEntry[]> {
  return JSON.parse(await readFile(path.join(process.cwd(), "data/reference", `${name}.json`), "utf8")) as RefEntry[];
}

const benefitsOf = (e: RefEntry) =>
  e.benefits.length
    ? e.benefits.map((b) => (b.description ? `${b.name}: ${b.description}` : b.name)).slice(0, 10)
    : [...new Set((e.packages ?? []).flatMap((k) => k.includes))].slice(0, 8);
const faqsOf = (e: RefEntry) => e.faqs.filter((f) => f.q && f.a).slice(0, 20);

type Indexes = { categories: Map<string, string>; deities: Map<string, string>; temples: Map<string, string> };

async function templeId(ix: Indexes, e: RefEntry) {
  if (!e.temple) return null;
  const city = e.city?.trim() || "—";
  return ensure(ix.temples, "temples", slugify(`${e.temple}-${city}`), {
    name: e.temple,
    city,
    state: STATES[city.toLowerCase()] ?? "—",
    isActive: false,
  });
}

async function importPujas(ix: Indexes) {
  const entries = await load("pujas");
  const existing = await rowsBySlug("pujas");
  const slugs = uniqueSlugs(entries.map((e) => e.slug));
  let created = 0, packages = 0, skipped = 0, updated = 0;
  const failures: string[] = [];

  for (const [i, e] of entries.entries()) {
    const slug = slugs[i]!;
    const row = existing.get(slug);
    try {
      if (row) {
        skipped++;
        // Only drafts nobody has touched since the import.
        if (UPDATE_DRAFTS && row.isActive === false && row.createdAt === row.updatedAt) {
          await api("PATCH", `pujas/${row.id}`, { benefits: benefitsOf(e), faqs: faqsOf(e) });
          updated++;
        }
        continue;
      }
      const categoryId = await ensure(ix.categories, "puja-categories", slugify(e.category), { name: titleCase(e.category) });
      const deityId = e.deity ? await ensure(ix.deities, "deities", slugify(e.deity), { name: e.deity }) : null;
      const { data: puja } = await api<{ data: { id: string } }>("POST", "pujas", {
        slug,
        title: e.title,
        subtitle: stripEmoji(e.main_benefit) || null,
        description: e.description_markdown || null,
        benefits: benefitsOf(e),
        faqs: faqsOf(e),
        tags: [slugify(e.category)],
        deityId,
        templeId: await templeId(ix, e),
        categoryId,
        isActive: false,
      });
      created++;
      for (const [n, k] of (e.packages ?? []).entries()) {
        if (k.price_inr === null) continue;
        await api("POST", "puja-packages", {
          pujaId: puja.id,
          name: k.group && k.group !== "Participate in Puja" ? `${k.group}: ${k.name}` : k.name,
          description: k.description || null,
          price: Math.round(k.price_inr * 100),
          mrp: k.mrp_inr ? Math.round(k.mrp_inr * 100) : null,
          maxDevotees: Math.min(Math.max(k.devotees, 1), 20),
          includesPrasad: k.includes_prasad,
          sortOrder: n,
        });
        packages++;
      }
    } catch (err) {
      failures.push(`${slug}: ${(err as Error).message}`);
    }
  }
  console.log(`Pujas: created ${created} drafts with ${packages} packages; ${skipped} already existed${UPDATE_DRAFTS ? ` (${updated} untouched drafts got benefits/FAQs)` : ""}.`);
  return failures;
}

function offeringKind(name: string): "daan" | "prasad" | "chadhava" | "bhet" {
  if (/prasad/i.test(name)) return "prasad";
  if (/daan|dan\b/i.test(name)) return "daan";
  if (/chadhava|arpan|chadh/i.test(name)) return "chadhava";
  return "bhet";
}

async function importBhet(ix: Indexes) {
  const entries = await load("bhet");
  const existing = await slugIndex("offerings");
  const flat = entries.flatMap((e) => (e.offerings ?? []).map((o, n) => ({ e, o, n })));
  const slugs = uniqueSlugs(flat.map(({ e, o }) => `${e.slug}-${o.name}`));
  let created = 0, skipped = 0;
  const failures: string[] = [];

  for (const [i, { e, o, n }] of flat.entries()) {
    const slug = slugs[i]!;
    if (existing.has(slug)) {
      skipped++;
      continue;
    }
    if (o.price_inr === null) continue;
    try {
      await api("POST", "offerings", {
        slug,
        name: o.name,
        description: o.description || null,
        kind: offeringKind(o.name),
        price: Math.round(o.price_inr * 100),
        mrp: o.mrp_inr ? Math.round(o.mrp_inr * 100) : null,
        requiresShipping: o.includes_prasad,
        templeId: await templeId(ix, e),
        sortOrder: n,
        isActive: false,
      });
      existing.set(slug, "");
      created++;
    } catch (err) {
      failures.push(`${slug}: ${(err as Error).message}`);
    }
  }
  console.log(`Bhet: created ${created} draft offerings at ${new Set(entries.map((e) => e.temple)).size} temples; ${skipped} already existed.`);
  return failures;
}

async function main() {
  const [categories, deities, temples] = await Promise.all([
    slugIndex("puja-categories"),
    slugIndex("deities"),
    slugIndex("temples"),
  ]);
  const ix = { categories, deities, temples };
  const failures = [
    ...(MODE !== "bhet" ? await importPujas(ix) : []),
    ...(MODE !== "pujas" ? await importBhet(ix) : []),
  ];
  if (failures.length) {
    console.log(`${failures.length} failed:`);
    for (const f of failures) console.log("  " + f);
    process.exitCode = 1;
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
