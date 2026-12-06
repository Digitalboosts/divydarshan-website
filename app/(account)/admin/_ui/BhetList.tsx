"use client";

import { useState } from "react";
import { Pager } from "./bits";
import { adm, fromPaise, toPaise, useAction, useList, type Row } from "./lib";

type Offering = Row & { name: string; slug: string; price: number; mrp: number | null; isActive: boolean; requiresShipping: boolean };

/** Bhet page offerings (not puja add-ons): price and Live/Draft. */
export function BhetList() {
  const [q, setQ] = useState("");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const list = useList<Offering>("offerings", { pujaId: "none", q: search, isActive: status, page, limit: 50 });
  const bulk = useAction();
  const rows = list.data?.data ?? [];

  const setAll = (isActive: boolean) =>
    confirm(`Make all ${rows.length} offerings shown ${isActive ? "Live" : "Draft"}?`) &&
    bulk
      .run(async () => {
        for (const o of rows) if (o.isActive !== isActive) await adm(`offerings/${o.id}`, { method: "PATCH", body: { isActive } });
      }, "Done.")
      .then(() => list.reload());

  return (
    <>
      <div className="ad-head">
        <h1>Bhet offerings</h1>
      </div>
      <p className="dd-muted">
        Offerings on the Bhet pages. A seva’s offerings share its link name at the start of their slug, so search a seva’s link
        name (e.g. <span className="ad-mono">maa-matangi-mandir</span>) to see all of them.
      </p>
      <form
        className="ad-filters"
        onSubmit={(e) => {
          e.preventDefault();
          setPage(1);
          setSearch(q.trim());
        }}
      >
        <input className="dd-input" placeholder="Search name or slug" value={q} onChange={(e) => setQ(e.target.value)} />
        <select
          className="dd-input"
          value={status}
          onChange={(e) => {
            setPage(1);
            setStatus(e.target.value);
          }}
        >
          <option value="">All</option>
          <option value="true">Live</option>
          <option value="false">Draft</option>
        </select>
        <button className="dd-btn ghost small">Search</button>
        {rows.length > 0 && (
          <>
            <button type="button" className="dd-btn ghost small" disabled={bulk.busy} onClick={() => setAll(true)}>
              Make shown Live
            </button>
            <button type="button" className="dd-btn ghost small" disabled={bulk.busy} onClick={() => setAll(false)}>
              Make shown Draft
            </button>
          </>
        )}
      </form>
      {bulk.error && <p className="dd-error">{bulk.error}</p>}
      {list.error && <p className="dd-error">{list.error}</p>}
      <div className="ad-wrap">
        <table className="ad-table">
          <thead>
            <tr>
              <th>Offering</th>
              <th>Price ₹</th>
              <th>MRP ₹</th>
              <th>Live</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {rows.map((o) => (
              <OfferingRow key={`${o.id}-${o.isActive}`} item={o} />
            ))}
            {list.data && rows.length === 0 && (
              <tr>
                <td colSpan={5} className="dd-muted">
                  Nothing found.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      <Pager data={list.data} page={page} setPage={setPage} />
    </>
  );
}

function OfferingRow({ item }: { item: Offering }) {
  const [f, setF] = useState({ price: fromPaise(item.price), mrp: fromPaise(item.mrp), isActive: item.isActive });
  const a = useAction();
  async function save() {
    const price = toPaise(f.price);
    if (price === null) return a.setError("Enter a price.");
    await a.run(
      () => adm(`offerings/${item.id}`, { method: "PATCH", body: { price, mrp: toPaise(f.mrp), isActive: f.isActive } }),
      "Saved.",
    );
  }
  return (
    <tr>
      <td>
        <b>{item.name}</b>
        <div className="ad-mono">{item.slug}</div>
        {a.error && <div className="dd-error">{a.error}</div>}
        {a.done && <div className="ad-ok">{a.done}</div>}
      </td>
      <td>
        <input className="dd-input" value={f.price} onChange={(e) => setF({ ...f, price: e.target.value })} style={{ width: 90 }} />
      </td>
      <td>
        <input className="dd-input" value={f.mrp} onChange={(e) => setF({ ...f, mrp: e.target.value })} style={{ width: 90 }} />
      </td>
      <td>
        <input type="checkbox" checked={f.isActive} onChange={(e) => setF({ ...f, isActive: e.target.checked })} aria-label="Live" />
      </td>
      <td>
        <button className="dd-btn small" disabled={a.busy} onClick={save}>
          Save
        </button>
      </td>
    </tr>
  );
}
