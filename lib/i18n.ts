// Content language handling. Rows store their base (English) text in normal columns
// and per-language overrides in `translations`, e.g. { hi: { title: "…" } }.

import type { NextRequest } from "next/server";

export const LANGUAGES = ["en", "hi", "bn", "gu", "kn", "ml", "mr", "ta", "te"] as const;
export type Language = (typeof LANGUAGES)[number];

/** Language from ?lang=, then the `language` header, then Accept-Language; default English. */
export function requestLanguage(req: NextRequest): Language {
  const candidates = [
    req.nextUrl.searchParams.get("lang"),
    req.headers.get("language"),
    req.headers.get("accept-language")?.split(",")[0]?.split("-")[0],
  ];
  for (const c of candidates) {
    const v = c?.toLowerCase();
    if (v && (LANGUAGES as readonly string[]).includes(v)) return v as Language;
  }
  return "en";
}

/** The row with the requested language's overrides applied; `translations` is dropped. */
export function localize<T extends { translations?: unknown }>(row: T, lang: Language): Omit<T, "translations"> {
  const { translations, ...rest } = row;
  if (lang === "en" || !translations || typeof translations !== "object") return rest;
  const overrides = (translations as Record<string, Record<string, unknown> | undefined>)[lang];
  if (!overrides) return rest;
  const out: Record<string, unknown> = { ...rest };
  for (const [key, value] of Object.entries(overrides)) {
    if (key in rest && value !== null && value !== undefined && value !== "") out[key] = value;
  }
  return out as Omit<T, "translations">;
}

export function localizeAll<T extends { translations?: unknown }>(rows: T[], lang: Language) {
  return rows.map((r) => localize(r, lang));
}
