// The puja and bhet lists that the site's own JS asks for (/puja and /bhet: quick-filter
// chips, the Filters panel, search and "load more"). The data is data/catalog/<lang>.json,
// built from the saved pages by scripts/build-catalog.py, and the answers have the shape
// that JS reads: { response: { eventsData: [...] }, hasMore } for a list and
// { response: { gods, benefits, tithis, ... } } for the filter options.

import { readFile } from "node:fs/promises";
import path from "node:path";

type Facets = {
  date: string | null;
  weekday: number | null;
  recurring: boolean;
  gods: string[];
  tithis: string[];
  benefits: string[];
  problems: string[];
  categories: string[];
  search: string;
};

type Item = { eventID: string } & Record<string, unknown>;

type Section = {
  eventType: string;
  items: Item[];
  facets: Record<string, Facets>;
  chips: Record<string, string>;
  deityChips: Record<string, string[]>;
  filters: Record<string, unknown>;
};

type Catalog = { language: string; puja: Section; bhet: Section };

const DIR = path.join(process.cwd(), "data", "catalog");
const OWN_LANGUAGES = new Set(["en", "hi"]); // the others use the English catalog
const PAGE_SIZE = 10;

const cache = new Map<string, Promise<Catalog>>();

function load(language: string): Promise<Catalog> {
  const lang = OWN_LANGUAGES.has(language) ? language : "en";
  let catalog = cache.get(lang);
  if (!catalog) {
    catalog = readFile(path.join(DIR, `${lang}.json`), "utf8").then((text) => JSON.parse(text) as Catalog);
    catalog.catch(() => cache.delete(lang));
    cache.set(lang, catalog);
  }
  return catalog;
}

export function languageOf(req: Request): string {
  return (req.headers.get("language") || "en").toLowerCase();
}

function sectionOf(catalog: Catalog, eventType: string | null): Section | null {
  if (eventType === catalog.puja.eventType) return catalog.puja;
  if (eventType === catalog.bhet.eventType) return catalog.bhet;
  return null;
}

const list = (value: string | null) =>
  (value ?? "")
    .split(",")
    .map((v) => v.trim())
    .filter(Boolean);

// Calendar day in India (YYYY-MM-DD) of an ISO date, or of now + days.
function istDay(iso: string | null, days = 0): string | null {
  const time = iso ? Date.parse(iso) : Date.now() + days * 86_400_000;
  if (Number.isNaN(time)) return null;
  return new Date(time + 5.5 * 3_600_000).toISOString().slice(0, 10);
}

function matches(f: Facets, section: Section, q: URLSearchParams): boolean {
  const query = (q.get("query") ?? "").trim().toLowerCase();
  if (query && !query.split(/\s+/).every((word) => f.search.includes(word))) return false;

  const gods = list(q.get("godID"));
  if (gods.length && !gods.some((g) => f.gods.includes(g))) return false;
  const benefits = list(q.get("benefitUrlExtension"));
  if (benefits.length && !benefits.some((b) => f.benefits.includes(b))) return false;
  const tithis = list(q.get("timelineIDs"));
  if (tithis.length && !tithis.some((t) => f.tithis.includes(t))) return false;
  const days = list(q.get("dayOfWeek")).map(Number);
  if (days.length && (f.weekday === null || !days.includes(f.weekday))) return false;

  const recurring = q.get("isRecurring");
  if (recurring === "true" && !f.recurring) return false;
  if (recurring === "false" && f.recurring) return false;

  const day = istDay(f.date);
  const from = q.get("dateFrom");
  const to = q.get("dateTo");
  if ((from || to) && !day) return false;
  if (from && day! < from) return false;
  if (to && day! > to) return false;

  const chip = q.get("chip");
  if (chip) {
    if (chip === "today-tomorrow") {
      if (day !== istDay(null) && day !== istDay(null, 1)) return false;
    } else if (chip.startsWith("problem-")) {
      if (!f.problems.includes(chip)) return false;
    } else if (chip.startsWith("deity-")) {
      const ids = section.deityChips[chip] ?? [];
      if (!ids.some((g) => f.gods.includes(g))) return false;
    }
  }
  return true;
}

export async function listEvents(language: string, q: URLSearchParams) {
  const catalog = await load(language);
  const section = sectionOf(catalog, q.get("eventType"));
  const page = Math.max(0, Number.parseInt(q.get("page") ?? "0", 10) || 0);
  if (!section) return { response: { eventsData: [] }, hasMore: false };

  const found = section.items.filter((item) => {
    const f = section.facets[item.eventID];
    return f ? matches(f, section, q) : false;
  });
  const start = page * PAGE_SIZE;
  return {
    response: { eventsData: found.slice(start, start + PAGE_SIZE), total: found.length },
    hasMore: start + PAGE_SIZE < found.length,
  };
}

export async function filterOptions(language: string, eventType: string | null) {
  const catalog = await load(language);
  const section = sectionOf(catalog, eventType) ?? catalog.puja;
  return { response: section.filters };
}
