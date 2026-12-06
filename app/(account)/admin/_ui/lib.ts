"use client";

// Helpers for the admin panel: /api/v1/admin calls, rupees ↔ paise, and times in India.

import { useCallback, useEffect, useState } from "react";
import { api } from "../../_lib/client";

export type Row = Record<string, unknown> & { id: string };
export type Paged<T> = { data: T[]; page: number; limit: number; total: number; hasMore: boolean };

export const adm = <T,>(path: string, init?: { method?: string; body?: unknown }) => api<T>(`admin/${path}`, init);

/** "1,234.50" → 123450 paise; "" → null. */
export function toPaise(value: string): number | null {
  const n = Number.parseFloat(value.replace(/,/g, ""));
  return Number.isFinite(n) ? Math.round(n * 100) : null;
}
export const fromPaise = (paise: number | null | undefined) => (paise == null ? "" : String(paise / 100));

/** ISO time → value for <input type="datetime-local"> in India time. */
export function toIstInput(iso: string | Date): string {
  const d = new Date(new Date(iso).getTime() + 5.5 * 3_600_000);
  return d.toISOString().slice(0, 16);
}
/** <input type="datetime-local"> value (India time) → ISO. */
export const fromIstInput = (value: string) => new Date(`${value}:00+05:30`).toISOString();

export function ist(iso: string | Date, withTime = true): string {
  return new Date(iso).toLocaleString("en-IN", {
    timeZone: "Asia/Kolkata",
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
    ...(withTime ? { hour: "numeric", minute: "2-digit" } : {}),
  });
}

export const slugify = (s: string) =>
  s
    .normalize("NFKD")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 150);

export const lines = (text: string) =>
  text
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);

/** A list from GET /api/v1/admin/<resource>?<query>, reloaded when the query changes. */
export function useList<T extends Row>(resource: string, query: Record<string, string | number | undefined>) {
  const qs = new URLSearchParams(
    Object.entries(query)
      .filter(([, v]) => v !== undefined && v !== "")
      .map(([k, v]) => [k, String(v)]),
  ).toString();
  const [data, setData] = useState<Paged<T> | null>(null);
  const [error, setError] = useState<string | null>(null);
  const reload = useCallback(
    () =>
      adm<Paged<T>>(`${resource}?${qs}`)
        .then((d) => {
          setData(d);
          setError(null);
        })
        .catch((err) => setError(err.message)),
    [resource, qs],
  );
  useEffect(() => {
    reload();
  }, [reload]);
  return { data, error, reload };
}

/** Every row of a small table (deities, temples, categories) for a <select>. */
export function useAll<T extends Row>(resource: string) {
  const [rows, setRows] = useState<T[]>([]);
  useEffect(() => {
    let live = true;
    (async () => {
      const all: T[] = [];
      for (let page = 1; page <= 10; page++) {
        const d = await adm<Paged<T>>(`${resource}?limit=200&page=${page}`);
        all.push(...d.data);
        if (!d.hasMore) break;
      }
      if (live) setRows(all);
    })().catch(() => {});
    return () => {
      live = false;
    };
  }, [resource]);
  return rows;
}

/** Runs an async action with a busy flag and an error message. */
export function useAction() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const run = async (fn: () => Promise<unknown>, okMessage?: string) => {
    setBusy(true);
    setError(null);
    setDone(null);
    try {
      await fn();
      if (okMessage) setDone(okMessage);
      return true;
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
      return false;
    } finally {
      setBusy(false);
    }
  };
  return { busy, error, done, run, setError };
}
