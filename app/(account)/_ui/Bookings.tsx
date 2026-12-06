"use client";

import { useEffect, useState } from "react";
import { api, day, rupees } from "../_lib/client";
import { sitePath, textFor, type Text } from "../_lib/text";
import { LoggedIn } from "./LoggedIn";
import { Tabs } from "./Tabs";

type Item = {
  id: string;
  title: string;
  quantity: number;
  total: number;
  fulfilmentStatus: string;
  parentItemId: string | null;
};
type Order = {
  id: string;
  orderNumber: string;
  status: string;
  total: number;
  createdAt: string;
  paidAt: string | null;
  items: Item[];
};
type Detail = Omit<Order, "items"> & {
  subtotal: number;
  discount: number;
  shippingFee: number;
  couponCode: string | null;
  shippingAddress: { name: string; phone: string; line1: string; line2?: string | null; city: string; state: string; pincode: string } | null;
  items: (Item & {
    devotees: { name: string; gotra?: string }[];
    sankalp: string | null;
    videoUrl: string | null;
    trackingNumber: string | null;
    trackingUrl: string | null;
  })[];
};

const GOOD = new Set(["paid", "processing", "completed"]);
const BAD = new Set(["cancelled", "failed", "refunded"]);

export function Bookings({ lang }: { lang: string }) {
  return (
    <div className="dd-narrow" style={{ maxWidth: 720 }}>
      <Tabs lang={lang} on="bookings" />
      <LoggedIn lang={lang}>{() => <List lang={lang} />}</LoggedIn>
    </div>
  );
}

function List({ lang }: { lang: string }) {
  const t = textFor(lang);
  const [orders, setOrders] = useState<Order[] | null>(null);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = (p: number) =>
    api<{ data: Order[]; hasMore: boolean }>(`orders?page=${p}&limit=10`)
      .then((res) => {
        setOrders((list) => (p === 1 ? res.data : [...(list ?? []), ...res.data]));
        setHasMore(res.hasMore);
        setPage(p);
      })
      .catch((err) => setError(err.message));

  useEffect(() => {
    load(1);
  }, []);

  if (error) return <p className="dd-error">{error}</p>;
  if (!orders) return null;
  if (orders.length === 0) {
    return (
      <div className="dd-card dd-empty">
        <p>{t.noBookings}</p>
        <a className="dd-btn" href={sitePath("/puja", lang)}>
          {t.explore}
        </a>
      </div>
    );
  }
  return (
    <>
      {orders.map((o) => (
        <OrderCard key={o.id} order={o} lang={lang} t={t} onChange={() => load(1)} />
      ))}
      {hasMore && (
        <button className="dd-btn ghost wide" onClick={() => load(page + 1)}>
          {t.loadMore}
        </button>
      )}
    </>
  );
}

function OrderCard({ order, lang, t, onChange }: { order: Order; lang: string; t: Text; onChange: () => void }) {
  const [detail, setDetail] = useState<Detail | null>(null);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const tone = GOOD.has(order.status) ? " ok" : BAD.has(order.status) ? " bad" : "";

  async function toggle() {
    setOpen(!open);
    if (!detail) {
      try {
        setDetail((await api<{ order: Detail }>(`orders/${order.id}`)).order);
      } catch (err) {
        setError(err instanceof Error ? err.message : String(err));
      }
    }
  }

  async function cancel() {
    if (!confirm(t.cancelConfirm)) return;
    try {
      await api(`orders/${order.id}/cancel`, { method: "POST" });
      onChange();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  }

  return (
    <div className="dd-card">
      <div className="dd-spread">
        <div>
          <b>
            {t.orderNo} #{order.orderNumber}
          </b>
          <div className="dd-muted">
            {order.paidAt ? `${t.paidOn} ${day(order.paidAt, lang)}` : `${t.bookedOn} ${day(order.createdAt, lang)}`}
          </div>
        </div>
        <span className={"dd-badge" + tone}>{t.status[order.status] ?? order.status}</span>
      </div>
      <ul className="dd-order-items">
        {order.items
          .filter((i) => !i.parentItemId)
          .map((i) => (
            <li key={i.id}>
              {i.title}
              {i.quantity > 1 ? ` × ${i.quantity}` : ""}
              {GOOD.has(order.status) && <span className="dd-muted"> · {t.fulfilment[i.fulfilmentStatus] ?? i.fulfilmentStatus}</span>}
            </li>
          ))}
      </ul>
      <div className="dd-spread" style={{ marginTop: 10 }}>
        <b>{rupees(order.total)}</b>
        <span className="dd-row">
          {order.status === "pending_payment" && (
            <button className="dd-linkbtn" onClick={cancel}>
              {t.cancelOrder}
            </button>
          )}
          <button className="dd-btn ghost small" onClick={toggle}>
            {open ? t.hide : t.details}
          </button>
        </span>
      </div>
      {open && detail && (
        <div className="dd-stack" style={{ marginTop: 14, borderTop: "1px solid var(--line)", paddingTop: 12 }}>
          {detail.items.map((i) => (
            <div key={i.id}>
              <b>{i.title}</b>
              {i.devotees.length > 0 && (
                <div className="dd-muted">
                  {i.devotees.map((d) => d.name + (d.gotra ? ` (${d.gotra})` : "")).join(", ")}
                </div>
              )}
              {i.sankalp && <div className="dd-muted">“{i.sankalp}”</div>}
              <div className="dd-row" style={{ marginTop: 4 }}>
                {i.videoUrl && (
                  <a href={i.videoUrl} target="_blank" rel="noreferrer">
                    ▶ {t.watchVideo}
                  </a>
                )}
                {i.trackingUrl && (
                  <a href={i.trackingUrl} target="_blank" rel="noreferrer">
                    {t.track}
                    {i.trackingNumber ? ` (${i.trackingNumber})` : ""}
                  </a>
                )}
              </div>
            </div>
          ))}
          {detail.shippingAddress && (
            <div className="dd-muted">
              {t.deliverTo}: {detail.shippingAddress.name}, {detail.shippingAddress.line1}
              {detail.shippingAddress.line2 ? `, ${detail.shippingAddress.line2}` : ""}, {detail.shippingAddress.city},{" "}
              {detail.shippingAddress.state} {detail.shippingAddress.pincode}
            </div>
          )}
          <table className="dd-lines">
            <tbody>
              <tr>
                <td>{t.subtotal}</td>
                <td>{rupees(detail.subtotal)}</td>
              </tr>
              {detail.discount > 0 && (
                <tr>
                  <td>
                    {t.discount}
                    {detail.couponCode ? ` (${detail.couponCode})` : ""}
                  </td>
                  <td>−{rupees(detail.discount)}</td>
                </tr>
              )}
              {detail.shippingFee > 0 && (
                <tr>
                  <td>{t.shipping}</td>
                  <td>{rupees(detail.shippingFee)}</td>
                </tr>
              )}
              <tr className="total">
                <td>{t.total}</td>
                <td>{rupees(detail.total)}</td>
              </tr>
            </tbody>
          </table>
        </div>
      )}
      {error && <p className="dd-error">{error}</p>}
    </div>
  );
}
