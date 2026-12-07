"use client";

import { useState } from "react";
import { rupees } from "../../_lib/client";
import { Pager } from "./bits";
import { adm, ist, useAction, useList, type Row } from "./lib";

type Order = Row & {
  orderNumber: string;
  status: string;
  total: number;
  createdAt: string;
  paidAt: string | null;
  contactPhone: string;
  notes: string | null;
  needsAttention: string | null;
  customer: { id: string; name: string | null; email: string | null; phone: string | null };
};
type Item = {
  id: string;
  itemType: "puja" | "offering";
  title: string;
  quantity: number;
  total: number;
  parentItemId: string | null;
  devotees: { name: string; gotra?: string }[];
  sankalp: string | null;
  requiresShipping: boolean;
  fulfilmentStatus: string;
  videoUrl: string | null;
  trackingNumber: string | null;
  trackingUrl: string | null;
};
type Detail = Order & {
  items: Item[];
  shippingAddress: { name: string; phone: string; line1: string; line2?: string | null; landmark?: string | null; city: string; state: string; pincode: string } | null;
  subtotal: number;
  discount: number;
  shippingFee: number;
  couponCode: string | null;
};

const STATUSES = ["pending_payment", "paid", "processing", "completed", "cancelled", "refunded", "failed"];
const FULFILMENT = ["pending", "scheduled", "performed", "video_shared", "shipped", "delivered", "cancelled"];
const label = (s: string) => s.replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase());

export function OrderList() {
  const [q, setQ] = useState("");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("paid");
  const [page, setPage] = useState(1);
  const list = useList<Order>("orders", { q: search, status, page, limit: 30 });

  return (
    <>
      <div className="ad-head">
        <h1>Orders</h1>
      </div>
      <form
        className="ad-filters"
        onSubmit={(e) => {
          e.preventDefault();
          setPage(1);
          setSearch(q.trim());
        }}
      >
        <input className="dd-input" placeholder="Order no., phone, email or name" value={q} onChange={(e) => setQ(e.target.value)} />
        <select
          className="dd-input"
          value={status}
          onChange={(e) => {
            setPage(1);
            setStatus(e.target.value);
          }}
        >
          <option value="">All statuses</option>
          {STATUSES.map((s) => (
            <option key={s} value={s}>
              {label(s)}
            </option>
          ))}
        </select>
        <button className="dd-btn ghost small">Search</button>
      </form>
      {list.error && <p className="dd-error">{list.error}</p>}
      {list.data?.data.map((o) => <OrderCard key={o.id} order={o} />)}
      {list.data && list.data.data.length === 0 && <p className="dd-muted">No orders.</p>}
      <Pager data={list.data} page={page} setPage={setPage} />
    </>
  );
}

function OrderCard({ order }: { order: Order }) {
  const [detail, setDetail] = useState<Detail | null>(null);
  const [open, setOpen] = useState(false);
  const a = useAction();

  const load = () => a.run(async () => setDetail((await adm<{ order: Detail }>(`orders/${order.id}`)).order));
  const toggle = () => {
    setOpen(!open);
    if (!detail) load();
  };

  return (
    <div className="dd-card">
      <div className="dd-spread">
        <div>
          <b>#{order.orderNumber}</b> · {order.customer.name ?? "—"} · {order.customer.email ?? order.customer.phone} · WhatsApp {order.contactPhone}
          <div className="dd-muted">
            {order.paidAt ? `Paid ${ist(order.paidAt)}` : `Created ${ist(order.createdAt)}`}
            {order.notes ? ` · ${order.notes}` : ""}
          </div>
          {order.needsAttention && <div className="dd-error">⚠ {order.needsAttention}</div>}
        </div>
        <div style={{ textAlign: "right" }}>
          <b>{rupees(order.total)}</b>
          <div>
            <span className={"dd-badge" + (["paid", "processing", "completed"].includes(order.status) ? " ok" : "")}>{label(order.status)}</span>
          </div>
        </div>
      </div>
      <button className="dd-btn ghost small" style={{ marginTop: 10 }} onClick={toggle}>
        {open ? "Hide" : "Details & fulfilment"}
      </button>
      {a.error && <p className="dd-error">{a.error}</p>}
      {open && detail && (
        <div className="dd-stack" style={{ marginTop: 12 }}>
          {detail.items.map((i) => (
            <ItemRow key={i.id} orderId={order.id} item={i} />
          ))}
          {detail.shippingAddress && (
            <div>
              <b>Deliver to:</b> {detail.shippingAddress.name}, {detail.shippingAddress.phone}, {detail.shippingAddress.line1}
              {detail.shippingAddress.line2 ? `, ${detail.shippingAddress.line2}` : ""}
              {detail.shippingAddress.landmark ? `, ${detail.shippingAddress.landmark}` : ""}, {detail.shippingAddress.city},{" "}
              {detail.shippingAddress.state} {detail.shippingAddress.pincode}
            </div>
          )}
          <div className="dd-muted">
            Subtotal {rupees(detail.subtotal)}
            {detail.discount ? ` · Discount −${rupees(detail.discount)}${detail.couponCode ? ` (${detail.couponCode})` : ""}` : ""}
            {detail.shippingFee ? ` · Delivery ${rupees(detail.shippingFee)}` : ""} · Total {rupees(detail.total)}
          </div>
        </div>
      )}
    </div>
  );
}

function ItemRow({ orderId, item }: { orderId: string; item: Item }) {
  const [f, setF] = useState({
    fulfilmentStatus: item.fulfilmentStatus,
    videoUrl: item.videoUrl ?? "",
    trackingNumber: item.trackingNumber ?? "",
    trackingUrl: item.trackingUrl ?? "",
  });
  const a = useAction();
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setF({ ...f, [k]: e.target.value });
  const save = () =>
    a.run(
      () =>
        adm(`orders/${orderId}/items/${item.id}`, {
          method: "PATCH",
          body: {
            fulfilmentStatus: f.fulfilmentStatus,
            videoUrl: f.videoUrl.trim() || null,
            trackingNumber: f.trackingNumber.trim() || null,
            trackingUrl: f.trackingUrl.trim() || null,
          },
        }),
      "Saved.",
    );

  return (
    <div className="dd-note" style={{ background: item.parentItemId ? "#fff" : undefined }}>
      <div className="dd-spread">
        <b>
          {item.parentItemId ? "↳ " : ""}
          {item.title}
          {item.quantity > 1 ? ` × ${item.quantity}` : ""}
        </b>
        <span>{rupees(item.total)}</span>
      </div>
      {item.devotees.length > 0 && (
        <div>Names: {item.devotees.map((d) => d.name + (d.gotra ? ` (${d.gotra})` : "")).join(", ")}</div>
      )}
      {item.sankalp && <div>Wish: “{item.sankalp}”</div>}
      <div className="ad-form" style={{ marginTop: 8 }}>
        <label className="dd-field">
          <span>Status</span>
          <select className="dd-input" value={f.fulfilmentStatus} onChange={set("fulfilmentStatus")}>
            {FULFILMENT.map((s) => (
              <option key={s} value={s}>
                {label(s)}
              </option>
            ))}
          </select>
        </label>
        {item.itemType === "puja" && (
          <label className="dd-field">
            <span>Puja video link</span>
            <input className="dd-input" value={f.videoUrl} onChange={set("videoUrl")} placeholder="https://…" />
          </label>
        )}
        {item.requiresShipping && (
          <>
            <label className="dd-field">
              <span>Tracking number</span>
              <input className="dd-input" value={f.trackingNumber} onChange={set("trackingNumber")} />
            </label>
            <label className="dd-field">
              <span>Tracking link</span>
              <input className="dd-input" value={f.trackingUrl} onChange={set("trackingUrl")} placeholder="https://…" />
            </label>
          </>
        )}
        <div className="dd-row">
          <button className="dd-btn small" disabled={a.busy} onClick={save}>
            Save
          </button>
          {a.error && <span className="dd-error">{a.error}</span>}
          {a.done && <span className="ad-ok">{a.done}</span>}
        </div>
      </div>
    </div>
  );
}
