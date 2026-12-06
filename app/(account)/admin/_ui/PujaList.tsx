"use client";

import { useState } from "react";
import { Active, Pager } from "./bits";
import { useList, type Row } from "./lib";

type Puja = Row & { title: string; slug: string; isActive: boolean; isFeatured: boolean; createdAt: string };

export function PujaList() {
  const [q, setQ] = useState("");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const { data, error } = useList<Puja>("pujas", { q: search, isActive: status, page, limit: 50 });

  return (
    <>
      <div className="ad-head">
        <h1>Pujas</h1>
        <span className="grow" />
        <a className="dd-btn small" href="/admin/pujas/new">
          + New puja
        </a>
      </div>
      <form
        className="ad-filters"
        onSubmit={(e) => {
          e.preventDefault();
          setPage(1);
          setSearch(q.trim());
        }}
      >
        <input className="dd-input" placeholder="Search title or slug" value={q} onChange={(e) => setQ(e.target.value)} />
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
      </form>
      {error && <p className="dd-error">{error}</p>}
      {data && (
        <div className="ad-wrap">
          <table className="ad-table">
            <thead>
              <tr>
                <th>Puja</th>
                <th>Status</th>
                <th>Booking link</th>
              </tr>
            </thead>
            <tbody>
              {data.data.map((p) => (
                <tr key={p.id}>
                  <td>
                    <a href={`/admin/pujas/${p.id}`}>
                      <b>{p.title}</b>
                    </a>
                    <div className="ad-mono">{p.slug}</div>
                  </td>
                  <td>
                    <Active on={p.isActive} />
                  </td>
                  <td>
                    <a href={`/puja/registration/${p.slug}`} target="_blank" rel="noreferrer">
                      Open ↗
                    </a>
                  </td>
                </tr>
              ))}
              {data.data.length === 0 && (
                <tr>
                  <td colSpan={3} className="dd-muted">
                    No pujas found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}
      <Pager data={data} page={page} setPage={setPage} />
    </>
  );
}
