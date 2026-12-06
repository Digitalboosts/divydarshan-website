"use client";

import { useEffect, useState } from "react";
import { rupees } from "../../_lib/client";
import { UpcomingDates } from "./bits";
import { adm } from "./lib";

type Stats = {
  revenueTotal: number;
  revenueLast30Days: number;
  paidOrdersToday: number;
  ordersNeedingAttention: number;
  users: number;
  upcomingPujaEvents: number;
  ordersByStatus: Record<string, number>;
};

export function Dashboard() {
  const [s, setS] = useState<Stats | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    adm<Stats>("stats").then(setS).catch((err) => setError(err.message));
  }, []);
  return (
    <>
      <div className="ad-head">
        <h1>Dashboard</h1>
        <span className="grow" />
        <a className="dd-btn small" href="/admin/pujas/new">
          + New puja
        </a>
      </div>
      {error && <p className="dd-error">{error}</p>}
      {s && (
        <div className="ad-stats">
          <div className="ad-stat">
            <b>{s.paidOrdersToday}</b>
            <span>Paid orders today</span>
          </div>
          <div className="ad-stat">
            <b>{rupees(s.revenueLast30Days)}</b>
            <span>Revenue, last 30 days</span>
          </div>
          <div className="ad-stat">
            <b>{rupees(s.revenueTotal)}</b>
            <span>Revenue, all time</span>
          </div>
          <div className="ad-stat">
            <b>{s.upcomingPujaEvents}</b>
            <span>Upcoming puja dates</span>
          </div>
          <div className="ad-stat">
            <b>{s.ordersByStatus.pending_payment ?? 0}</b>
            <span>Unpaid orders</span>
          </div>
          <div className="ad-stat">
            <b>{s.ordersNeedingAttention}</b>
            <span>Orders needing attention</span>
          </div>
          <div className="ad-stat">
            <b>{s.users}</b>
            <span>Users</span>
          </div>
        </div>
      )}
      <div className="ad-head">
        <h2>Next puja dates</h2>
        <span className="grow" />
        <a href="/admin/dates">All dates →</a>
      </div>
      <UpcomingDates limit={10} />
    </>
  );
}
