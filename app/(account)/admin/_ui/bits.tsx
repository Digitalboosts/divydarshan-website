"use client";

import { useEffect, useState } from "react";
import { adm, ist, type Paged, type Row } from "./lib";

export function Pager({ data, page, setPage }: { data: Paged<unknown> | null; page: number; setPage: (p: number) => void }) {
  if (!data || data.total <= data.limit) return null;
  const pages = Math.ceil(data.total / data.limit);
  return (
    <div className="ad-pager">
      <button className="dd-btn ghost small" disabled={page <= 1} onClick={() => setPage(page - 1)}>
        ← Prev
      </button>
      Page {page} of {pages} · {data.total} total
      <button className="dd-btn ghost small" disabled={!data.hasMore} onClick={() => setPage(page + 1)}>
        Next →
      </button>
    </div>
  );
}

export function Active({ on }: { on: boolean }) {
  return <span className={"dd-badge" + (on ? " ok" : "")}>{on ? "Live" : "Draft"}</span>;
}

/** Puja titles by id, fetched as needed. */
export function usePujaTitles(ids: string[]) {
  const [titles, setTitles] = useState<Record<string, string>>({});
  const key = [...new Set(ids)].sort().join(",");
  useEffect(() => {
    const missing = key ? key.split(",").filter((id) => !(id in titles)) : [];
    if (!missing.length) return;
    Promise.all(
      missing.map((id) =>
        adm<{ data: Row & { title: string } }>(`pujas/${id}`)
          .then((r) => [id, r.data.title] as const)
          .catch(() => [id, "(deleted puja)"] as const),
      ),
    ).then((pairs) => setTitles((t) => ({ ...t, ...Object.fromEntries(pairs) })));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return titles;
}

type Event = Row & {
  pujaId: string;
  startsAt: string;
  bookingClosesAt: string;
  occasion: string | null;
  capacity: number | null;
  bookedCount: number;
  status: string;
};

/** Scheduled puja dates from today on, soonest first, across all pujas. */
export function UpcomingDates({ limit }: { limit?: number }) {
  const [rows, setRows] = useState<Event[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    adm<Paged<Event>>("puja-events?status=scheduled&limit=200")
      .then((d) => {
        const from = Date.now() - 86_400_000;
        const list = d.data.filter((e) => Date.parse(e.startsAt) >= from).sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt));
        setRows(limit ? list.slice(0, limit) : list);
      })
      .catch((err) => setError(err.message));
  }, [limit]);
  const titles = usePujaTitles(rows?.map((r) => r.pujaId) ?? []);
  if (error) return <p className="dd-error">{error}</p>;
  if (!rows) return null;
  if (rows.length === 0) return <p className="dd-muted">No upcoming puja dates. Open a puja and add a date.</p>;
  const now = Date.now();
  return (
    <div className="ad-wrap">
      <table className="ad-table">
        <thead>
          <tr>
            <th>Date (IST)</th>
            <th>Puja</th>
            <th>Occasion</th>
            <th>Booking</th>
            <th className="num">Booked</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((e) => (
            <tr key={e.id}>
              <td>{ist(e.startsAt)}</td>
              <td>
                <a href={`/admin/pujas/${e.pujaId}#dates`}>{titles[e.pujaId] ?? "…"}</a>
              </td>
              <td>{e.occasion ?? "—"}</td>
              <td>
                {Date.parse(e.bookingClosesAt) > now ? (
                  <span className="dd-badge ok">Open till {ist(e.bookingClosesAt)}</span>
                ) : (
                  <span className="dd-badge">Closed</span>
                )}
              </td>
              <td className="num">
                {e.bookedCount}
                {e.capacity !== null ? ` / ${e.capacity}` : ""}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
