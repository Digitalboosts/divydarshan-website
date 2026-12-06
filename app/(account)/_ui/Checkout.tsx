"use client";

// Puja / bhet checkout, one step at a time:
//   puja: Login → Bhet (add-ons, only if the puja has any) → Puja Details → Payment → Puja Wish
//   bhet: Login → Details → Payment
// Prices come from the server (POST /api/v1/orders/quote); the order and payment are
// POST /api/v1/orders → Razorpay Checkout → POST /api/v1/payments/verify, and the wish is
// saved after payment (POST /api/v1/orders/:id/wish). A logged-in devotee starts after Login.

import { useEffect, useMemo, useState } from "react";
import type { Booking, BookingAddOn } from "@/lib/booking";
import { api, day, fetchMe, readSavedCart, rupees, syncHeaderUser, type Me } from "../_lib/client";
import { sitePath, textFor, withLang, type Text } from "../_lib/text";
import { AddressForm, addressText, loadAddresses, type Address } from "./Addresses";

/** The WhatsApp number used last time, to fill in next time. */
const WHATSAPP_KEY = "dd_whatsapp";
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

type Quote = {
  lines: { title: string; quantity: number; total: number; isAddOn: boolean }[];
  subtotal: number;
  discount: number;
  shippingFee: number;
  total: number;
  coupon: { code: string } | null;
  couponError: string | null;
  requiresShipping: boolean;
};
type Order = { id: string; orderNumber: string; total: number; status: string };
type Payment = { provider: "mock" | "razorpay"; providerOrderId: string; amount: number; currency: string; keyId?: string };
type Devotee = { name: string; gotra: string };
type Stage = "bhet" | "details" | "payment" | "wish" | "done";

type RazorpayResult = { razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string };
declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => { open(): void };
  }
}

function loadRazorpay(): Promise<void> {
  if (window.Razorpay) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = "https://checkout.razorpay.com/v1/checkout.js";
    s.onload = () => resolve();
    s.onerror = () => reject(new Error("Could not load the payment window. Check your internet and try again."));
    document.head.appendChild(s);
  });
}

const message = (err: unknown) => (err instanceof Error ? err.message : String(err));

export function Checkout({ booking, lang }: { booking: Booking; lang: string }) {
  const t = textFor(lang);
  const isPuja = booking.section === "puja";
  const { options, dates, addOns } = booking;
  const hasBhetStep = isPuja && addOns.length > 0;

  const [me, setMe] = useState<Me | null | undefined>(undefined);
  const [stage, setStage] = useState<Stage>(hasBhetStep ? "bhet" : "details");
  const [packageId] = useState(() => (options.find((o) => o.index === booking.selected) ?? options[0])?.id ?? "");
  const [qty, setQty] = useState<Record<string, number>>(() => {
    const first = options.find((o) => o.index === booking.selected) ?? options[0];
    return !isPuja && first ? { [first.id]: 1 } : {};
  });
  const [addOnQty, setAddOnQty] = useState<Record<string, number>>({});
  const [dateId, setDateId] = useState(dates[0]?.id ?? "");
  const [devotees, setDevotees] = useState<Devotee[]>([{ name: "", gotra: "" }]);
  const [whatsapp, setWhatsapp] = useState("");
  const [wantPrasad, setWantPrasad] = useState(true);
  const [addresses, setAddresses] = useState<Address[]>([]);
  const [addressId, setAddressId] = useState("");
  const [adding, setAdding] = useState(false);
  const [couponInput, setCouponInput] = useState("");
  const [coupon, setCoupon] = useState("");
  const [quote, setQuote] = useState<Quote | null>(null);
  const [quoteError, setQuoteError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [order, setOrder] = useState<Order | null>(null);

  const pkg = isPuja ? options.find((o) => o.id === packageId) : undefined;
  const date = dates.find((d) => d.id === dateId);
  const chosen = isPuja
    ? []
    : options.filter((o) => (qty[o.id] ?? 0) > 0).map((o) => ({ option: o, quantity: qty[o.id]! }));
  const maxNames = isPuja ? (pkg?.maxDevotees ?? 1) : 1;
  const named = devotees
    .slice(0, maxNames)
    .map((d) => ({ name: d.name.trim(), gotra: d.gotra.trim() }))
    .filter((d) => d.name);
  const prasadOffered = !!pkg?.shipsPrasad;
  const needsAddress =
    (isPuja ? prasadOffered && wantPrasad : chosen.some((c) => c.option.shipsPrasad)) || !!quote?.requiresShipping;

  // Who is logged in, then their addresses and their own name as the first devotee.
  useEffect(() => {
    fetchMe()
      .then(setMe)
      .catch(() => setMe(null));
  }, []);
  useEffect(() => {
    if (!me) return;
    setDevotees((list) => (list[0]?.name ? list : [{ name: me.name ?? "", gotra: me.gotra ?? "" }, ...list.slice(1)]));
    // WhatsApp number: the account's, else the one used last time, else the default address's.
    const local = (n: string | null | undefined) => (n ?? "").replace(/^\+91/, "").replace(/\D/g, "").slice(-10);
    setWhatsapp((w) => w || local(me.phone) || local(localStorage.getItem(WHATSAPP_KEY)));
    loadAddresses()
      .then((list) => {
        setAddresses(list);
        setWhatsapp((w) => w || local((list.find((a) => a.isDefault) ?? list[0])?.phone));
        setAddressId((id) => id || (list.find((a) => a.isDefault) ?? list[0])?.id || "");
      })
      .catch(() => {});
  }, [me]);

  // Bhet: the offerings already chosen with "Add" on the seva's page.
  useEffect(() => {
    if (isPuja) return;
    readSavedCart().then((cart) => {
      const picked: Record<string, number> = {};
      for (const c of cart) {
        const o = options.find((o) => o.ext === c.urlExtension);
        if (o) picked[o.id] = Math.min(50, c.quantity);
      }
      if (Object.keys(picked).length) setQty(picked);
    });
  }, [isPuja, options]);

  const contactPhone = /^[6-9]\d{9}$/.test(whatsapp) ? `+91${whatsapp}` : undefined;
  const cart = useMemo(() => {
    const people = named.map((d) => ({ name: d.name, ...(d.gotra ? { gotra: d.gotra } : {}) }));
    const items = isPuja
      ? pkg && dateId && people.length
        ? [
            {
              type: "puja" as const,
              eventId: dateId,
              packageId: pkg.id,
              devotees: people,
              ...(prasadOffered && !wantPrasad ? { skipPrasad: true } : {}),
              addOns: Object.entries(addOnQty)
                .filter(([, n]) => n > 0)
                .map(([offeringId, quantity]) => ({ offeringId, quantity })),
            },
          ]
        : []
      : chosen.map((c) => ({ type: "offering" as const, offeringId: c.option.id, quantity: c.quantity, devotees: people }));
    if (!items.length) return null;
    return {
      items,
      ...(coupon ? { couponCode: coupon } : {}),
      ...(needsAddress && addressId ? { addressId } : {}),
      ...(contactPhone ? { contactPhone } : {}),
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isPuja, pkg, dateId, JSON.stringify(named), JSON.stringify(chosen.map((c) => [c.option.id, c.quantity])), JSON.stringify(addOnQty), prasadOffered, wantPrasad, coupon, needsAddress, addressId, contactPhone]);

  // The price from the server once logged in.
  useEffect(() => {
    if (!me || !cart) {
      setQuote(null);
      return;
    }
    let live = true;
    const id = setTimeout(() => {
      api<Quote>("orders/quote", { body: cart })
        .then((q) => {
          if (!live) return;
          setQuote(q);
          setQuoteError(null);
        })
        .catch((err) => live && (setQuote(null), setQuoteError(message(err))));
    }, 300);
    return () => {
      live = false;
      clearTimeout(id);
    };
  }, [me, cart]);

  const top = () => window.scrollTo({ top: 0, behavior: "smooth" });
  const go = (s: Stage) => {
    setError(null);
    setStage(s);
    top();
  };

  function checkDetails(): string | null {
    if (isPuja && !dateId) return t.chooseDate;
    if (!isPuja && chosen.length === 0) return t.chooseOfferings;
    if (isPuja && named.length === 0) return `${t.devoteeName} (${t.devotee} 1)`;
    if (!contactPhone) return `${t.whatsappNumber}: 10 digits`;
    if (needsAddress && !addressId) return t.prasadAddress;
    return null;
  }

  async function verify(orderId: string, r: RazorpayResult) {
    await api("payments/verify", {
      body: { orderId, providerOrderId: r.razorpay_order_id, paymentId: r.razorpay_payment_id, signature: r.razorpay_signature },
    });
  }

  async function pay() {
    const problem = checkDetails();
    if (problem) return setError(problem);
    if (!me || !cart) return;
    localStorage.setItem(WHATSAPP_KEY, whatsapp);
    setBusy(true);
    setError(null);
    setStage("payment");
    top();
    let created: Order | null = null;
    try {
      const { order, payment } = await api<{ order: Order; payment: Payment | null }>("orders", { body: cart });
      created = order;
      if (payment?.provider === "mock") {
        if (!window.confirm(t.testPayment)) throw new Error(t.paymentCancelled);
        await verify(order.id, {
          razorpay_order_id: payment.providerOrderId,
          razorpay_payment_id: `mock_pay_${Date.now()}`,
          razorpay_signature: "mock_signature",
        });
      } else if (payment) {
        await loadRazorpay();
        await new Promise<void>((resolve, reject) => {
          new window.Razorpay!({
            key: payment.keyId,
            order_id: payment.providerOrderId,
            amount: payment.amount,
            currency: payment.currency,
            name: "Divy Darshan",
            description: booking.title,
            prefill: { contact: contactPhone, email: me.email ?? undefined, name: me.name ?? undefined },
            theme: { color: "#e0552b" },
            handler: (r: RazorpayResult) => verify(order.id, r).then(resolve, reject),
            modal: { ondismiss: () => reject(new Error(t.paymentCancelled)) },
          }).open();
        });
      }
      setOrder(order);
      setStage(isPuja ? "wish" : "done");
      top();
    } catch (err) {
      // An unpaid order is cancelled so that trying again starts a fresh one.
      if (created) void api(`orders/${created.id}/cancel`, { method: "POST" }).catch(() => {});
      setError(message(err));
      setStage("details");
    } finally {
      setBusy(false);
    }
  }

  // ---------------------------------------------------------------- layout

  const stepNames: { key: string; label: string }[] = isPuja
    ? [
        { key: "login", label: t.stepLogin },
        ...(hasBhetStep ? [{ key: "bhet", label: t.stepBhet }] : []),
        { key: "details", label: t.stepDetails },
        { key: "payment", label: t.stepPayment },
        { key: "wish", label: t.stepWish },
      ]
    : [
        { key: "login", label: t.stepLogin },
        { key: "details", label: t.stepBhetDetails },
        { key: "payment", label: t.stepPayment },
      ];
  const current = me === null ? "login" : stage;
  const currentIndex = current === "done" ? stepNames.length : stepNames.findIndex((s) => s.key === current);

  const frame = (children: React.ReactNode, cta = false) => (
    <div className={cta ? "dd-has-cta" : undefined}>
      <header className="dd-flowtop">
        <div className="dd-flowtop-in">
          <a className="dd-logo" href={sitePath("/", lang)} aria-label="Divy Darshan">
            <img src="/assets/brand/divy-darshan-logo.webp" alt="Divy Darshan" />
          </a>
          {!booking.closed && (
            <ol className="dd-steps" aria-label="Steps">
              {stepNames.map((s, i) => (
                <li
                  key={s.key}
                  className={"dd-step" + (i < currentIndex ? " done" : i === currentIndex ? " on" : "")}
                  aria-current={i === currentIndex ? "step" : undefined}
                >
                  <span className="dot">{i < currentIndex ? "✓" : i + 1}</span>
                  <span className="label">{s.label}</span>
                </li>
              ))}
            </ol>
          )}
          <span className="spacer" />
        </div>
      </header>
      <main className="dd-main">{children}</main>
    </div>
  );

  if (me === undefined && !booking.closed) return frame(null);

  if (booking.closed) {
    const why = { not_found: t.notFound, not_open: t.notOpen, no_dates: t.noDates }[booking.closed];
    return frame(
      <div className="dd-narrow">
        <SummaryCard booking={booking} t={t} pkgName={null} dateText={null} prasad={false} />
        <div className="dd-card dd-empty">
          <p>{why}</p>
          <a className="dd-btn" href={booking.backTo}>
            {t.goBack}
          </a>
        </div>
      </div>,
    );
  }

  const card = (
    <SummaryCard
      booking={booking}
      t={t}
      pkgName={pkg?.name ?? null}
      dateText={date ? day(date.startsAt, lang) : null}
      prasad={prasadOffered && wantPrasad}
    />
  );
  // On phones the puja card comes first (above the step), on wide screens it is in the side column.
  const summary = <div className="dd-wide-only">{card}</div>;
  const phoneSummary = <div className="dd-phone-only">{card}</div>;

  const local = isPuja
    ? (pkg?.price ?? 0) + addOns.reduce((sum, a) => sum + a.price * (addOnQty[a.id] ?? 0), 0)
    : chosen.reduce((sum, c) => sum + c.option.price * c.quantity, 0);
  const total = quote?.total ?? local;

  const priceFold = (open: boolean) => (
    <Fold key={`price-${stage}`} icon="₹" title={t.priceDetails} end={rupees(total)} startOpen={open}>
      <table className="dd-lines">
        <tbody>
          {(quote?.lines ?? []).map((l, i) => (
            <tr key={i}>
              <td>
                {l.title}
                {l.quantity > 1 ? ` × ${l.quantity}` : ""}
              </td>
              <td>{rupees(l.total)}</td>
            </tr>
          ))}
          {quote && quote.discount > 0 && (
            <tr>
              <td>
                {t.discount}
                {quote.coupon ? ` (${quote.coupon.code})` : ""}
              </td>
              <td>−{rupees(quote.discount)}</td>
            </tr>
          )}
          {quote?.requiresShipping && (
            <tr>
              <td>{t.shipping}</td>
              <td>{quote.shippingFee ? rupees(quote.shippingFee) : t.free}</td>
            </tr>
          )}
          <tr className="total">
            <td>{t.total}</td>
            <td>{rupees(total)}</td>
          </tr>
        </tbody>
      </table>
    </Fold>
  );

  const couponFold = (
    <Fold icon="%" title={t.applyCoupon} end={quote?.coupon?.code ?? ""}>
      <form
        className="dd-row"
        onSubmit={(e) => {
          e.preventDefault();
          setCoupon(couponInput.trim().toUpperCase());
        }}
      >
        <input className="dd-input" placeholder={t.coupon} value={couponInput} onChange={(e) => setCouponInput(e.target.value)} />
        <button className="dd-btn ghost small">{t.apply}</button>
      </form>
      {quote?.couponError && <p className="dd-error">{quote.couponError}</p>}
    </Fold>
  );

  const errors = (
    <>
      {quoteError && <p className="dd-error">{quoteError}</p>}
      {error && <p className="dd-error">{error}</p>}
    </>
  );

  // ---------------------------------------------------------------- 1. login

  if (me === null) {
    return frame(
      <div className="dd-checkout">
        <div>
          <a className="dd-back" href={booking.backTo}>
            ← {t.back}
          </a>
          {phoneSummary}
          <LoginStep
            lang={lang}
            t={t}
            onDone={(user) => {
              setMe(user);
              go(hasBhetStep ? "bhet" : "details");
            }}
          />
        </div>
        <aside className="dd-aside">{summary}</aside>
      </div>,
      true,
    );
  }

  // ---------------------------------------------------------------- 5. done / wish

  if ((stage === "wish" || stage === "done") && order) {
    return frame(
      <div className="dd-narrow">
        {stage === "wish" ? (
          <WishStep
            t={t}
            order={order}
            onDone={() => go("done")}
            title={booking.title}
          />
        ) : (
          <div className="dd-card dd-done">
            <div className="tick">✓</div>
            <h1>{t.bookedTitle}</h1>
            <p>{booking.title}</p>
            <p className="dd-muted">
              {t.orderNo} #{order.orderNumber} · {rupees(order.total)}
            </p>
            <p>{t.bookedNote}</p>
            <a className="dd-btn" href={withLang("/user/bookings", lang)}>
              {t.viewBookings}
            </a>
          </div>
        )}
      </div>,
    );
  }

  // ---------------------------------------------------------------- 4. payment in progress

  if (stage === "payment") {
    return frame(
      <div className="dd-checkout">
        <div className="dd-card dd-done">
          <div className="dd-spinner" />
          <h2>{t.paymentTitle}</h2>
          <p className="dd-muted">{t.paymentProgress}</p>
        </div>
        <aside className="dd-aside">
          {summary}
          {priceFold(true)}
        </aside>
      </div>,
    );
  }

  // ---------------------------------------------------------------- 2. bhet (add-ons)

  if (stage === "bhet") {
    const dakshina = addOns.filter((a) => a.kind === "daan");
    const bhet = addOns.filter((a) => a.kind !== "daan");
    const list = (items: BookingAddOn[]) => (
      <div className="dd-card" style={{ padding: "4px 18px 14px" }}>
        {items.map((a) => (
          <AddOnRow
            key={a.id}
            item={a}
            t={t}
            count={addOnQty[a.id] ?? 0}
            onCount={(n) => setAddOnQty({ ...addOnQty, [a.id]: Math.max(0, Math.min(20, n)) })}
          />
        ))}
      </div>
    );
    return frame(
      <div className="dd-checkout">
        <div>
          <a className="dd-back" href={booking.backTo}>
            ← {t.back}
          </a>
          {phoneSummary}
          {dakshina.length > 0 && (
            <section className="dd-section">
              <h2 className="dd-title">{t.dakshinaTitle}</h2>
              <p className="dd-muted" style={{ marginTop: -6 }}>{t.dakshinaNote}</p>
              {list(dakshina)}
            </section>
          )}
          {bhet.length > 0 && (
            <section className="dd-section">
              <h2 className="dd-title">
                {t.bhetFor} {booking.deity ?? ""}
              </h2>
              <p className="dd-muted" style={{ marginTop: -6 }}>{t.bhetNote}</p>
              {list(bhet)}
            </section>
          )}
        </div>
        <aside className="dd-aside">
          {summary}
          {couponFold}
          {priceFold(false)}
          {errors}
          <div className="dd-cta-bar">
            <button className="dd-btn wide" onClick={() => go("details")}>
              {t.next}
            </button>
          </div>
        </aside>
      </div>,
      true,
    );
  }

  // ---------------------------------------------------------------- 3. details

  return frame(
    <div className="dd-checkout">
      <div>
        {hasBhetStep ? (
          <button type="button" className="dd-back dd-linkbtn" style={{ textDecoration: "none" }} onClick={() => go("bhet")}>
            ← {t.stepBhet}
          </button>
        ) : (
          <a className="dd-back" href={booking.backTo}>
            ← {t.back}
          </a>
        )}
        {phoneSummary}

        {!isPuja && (
          <section className="dd-section">
            <h2 className="dd-title">{t.chooseOfferings}</h2>
            <div className="dd-card">
              {options.map((o) => (
                <div key={o.id} className={"dd-option" + ((qty[o.id] ?? 0) > 0 ? " on" : "")}>
                  {o.image && <img src={o.image} alt="" />}
                  <span className="grow">
                    <span className="name">{o.name}</span>
                    <span className="dd-price" style={{ display: "block" }}>
                      {rupees(o.price)}
                      {o.mrp && o.mrp > o.price ? <span className="dd-mrp">{rupees(o.mrp)}</span> : null}
                    </span>
                  </span>
                  <Stepper value={qty[o.id] ?? 0} onChange={(n) => setQty({ ...qty, [o.id]: Math.max(0, Math.min(50, n)) })} />
                </div>
              ))}
            </div>
          </section>
        )}

        {isPuja && dates.length > 1 && (
          <section className="dd-section">
            <h2 className="dd-title">{t.chooseDate}</h2>
            <div className="dd-card dd-chips">
              {dates.map((d) => (
                <button key={d.id} type="button" className={"dd-chip" + (d.id === dateId ? " on" : "")} onClick={() => setDateId(d.id)}>
                  {day(d.startsAt, lang, true)}
                  {d.occasion && <small>{d.occasion}</small>}
                </button>
              ))}
            </div>
          </section>
        )}

        <section className="dd-section">
          <h2 className="dd-title">{t.whatsappTitle}</h2>
          <div className="dd-card">
            <div className="dd-phone">
              <b>+91</b>
              <input
                className="dd-input"
                inputMode="numeric"
                autoComplete="tel-national"
                maxLength={10}
                placeholder={t.phonePlaceholder}
                value={whatsapp}
                onChange={(e) => setWhatsapp(e.target.value.replace(/\D/g, ""))}
                aria-label={t.whatsappNumber}
              />
            </div>
            <p className="dd-muted" style={{ margin: "8px 0 0" }}>
              {t.whatsappNote}
            </p>
          </div>
        </section>

        <section className="dd-section">
          <h2 className="dd-title">{isPuja ? t.devoteeDetails : t.offeringFor}</h2>
          <div className="dd-card">
            {isPuja && (
              <p className="dd-muted" style={{ marginTop: 0 }}>
                {t.devoteeNote} {maxNames} {t.members}.
              </p>
            )}
            {devotees.slice(0, maxNames).map((d, i) => (
              <div key={i} className="dd-devotee">
                <div className="dd-devotee-head">
                  <span className="av">👤</span>
                  {t.devotee} {i + 1}
                  {i > 0 && (
                    <button type="button" className="dd-linkbtn" onClick={() => setDevotees(devotees.filter((_, j) => j !== i))}>
                      {t.remove}
                    </button>
                  )}
                </div>
                <div className="dd-stack">
                  <input
                    className="dd-input"
                    placeholder={t.devoteeName}
                    value={d.name}
                    maxLength={80}
                    onChange={(e) => setDevotees(devotees.map((v, j) => (j === i ? { ...v, name: e.target.value } : v)))}
                  />
                  <input
                    className="dd-input"
                    placeholder={t.gotraPlaceholder}
                    value={d.gotra}
                    maxLength={60}
                    onChange={(e) => setDevotees(devotees.map((v, j) => (j === i ? { ...v, gotra: e.target.value } : v)))}
                  />
                </div>
              </div>
            ))}
            {isPuja && devotees.length < maxNames && (
              <button type="button" className="dd-dashed" onClick={() => setDevotees([...devotees, { name: "", gotra: "" }])}>
                {t.addDevotee}
              </button>
            )}
          </div>
        </section>

        {(prasadOffered || needsAddress) && (
          <section className="dd-section">
            <h2 className="dd-title">{prasadOffered ? t.prasadQ : t.prasadAddress}</h2>
            <div className="dd-card dd-stack">
              {prasadOffered && (
                <div className="dd-yesno" style={{ marginTop: 0 }}>
                  <button type="button" className={wantPrasad ? "on" : ""} onClick={() => setWantPrasad(true)}>
                    {t.yes}
                  </button>
                  <button type="button" className={!wantPrasad ? "on" : ""} onClick={() => setWantPrasad(false)}>
                    {t.no}
                  </button>
                </div>
              )}
              {needsAddress && (
                <>
                  {addresses.map((a) => (
                    <button
                      key={a.id}
                      type="button"
                      className={"dd-option" + (a.id === addressId ? " on" : "")}
                      onClick={() => setAddressId(a.id)}
                    >
                      <span className="dd-radio" />
                      <span className="grow">
                        <span className="name">
                          {a.name} · {a.phone}
                        </span>
                        <span className="dd-muted" style={{ display: "block" }}>
                          {addressText(a)}
                        </span>
                      </span>
                    </button>
                  ))}
                  {adding || addresses.length === 0 ? (
                    <AddressForm
                      lang={lang}
                      defaults={{ name: me!.name, phone: me!.phone ?? contactPhone ?? null }}
                      onSaved={(a) => {
                        setAddresses([...addresses, a]);
                        setAddressId(a.id);
                        setAdding(false);
                      }}
                      onCancel={addresses.length ? () => setAdding(false) : undefined}
                    />
                  ) : (
                    <button type="button" className="dd-btn ghost small" onClick={() => setAdding(true)}>
                      {t.addAddress}
                    </button>
                  )}
                </>
              )}
            </div>
          </section>
        )}
      </div>

      <aside className="dd-aside">
        {summary}
        {!hasBhetStep && couponFold}
        {priceFold(true)}
        {errors}
        <div className="dd-cta-bar">
          <button className="dd-btn wide" disabled={busy || !cart || !!quoteError} onClick={pay}>
            {busy ? t.paying : `${t.pay} ${rupees(total)}`}
          </button>
        </div>
      </aside>
    </div>,
    true,
  );
}

// ---------------------------------------------------------------- pieces

function SummaryCard({
  booking,
  t,
  pkgName,
  dateText,
  prasad,
}: {
  booking: Booking;
  t: Text;
  pkgName: string | null;
  dateText: string | null;
  prasad: boolean;
}) {
  const sub = [pkgName, dateText].filter(Boolean).join(" · ");
  return (
    <div className="dd-card">
      <div className="dd-hero" style={{ alignItems: "flex-start" }}>
        {booking.image && <img src={booking.image} alt="" style={{ width: 64, height: 64 }} />}
        <div>
          <h2 style={{ fontSize: "1.1rem" }}>{booking.title}</h2>
          {sub && <p style={{ margin: "4px 0 0", fontWeight: 600 }}>{sub}</p>}
          {booking.place && <p className="dd-muted" style={{ margin: "2px 0 0" }}>{booking.place}</p>}
          {booking.section === "puja" && booking.options.length > 1 && !booking.closed && (
            <a href={booking.backTo} style={{ fontSize: ".9rem" }}>
              {t.change}
            </a>
          )}
        </div>
      </div>
      {prasad && (
        <div className="dd-included">
          <b>{t.includedTitle}</b>
          <span>🎁 {t.freePrasad}</span>
        </div>
      )}
    </div>
  );
}

function Fold({
  icon,
  title,
  end,
  startOpen = false,
  children,
}: {
  icon: string;
  title: string;
  end?: string;
  startOpen?: boolean;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(startOpen);
  return (
    <div className="dd-card dd-fold">
      <button type="button" onClick={() => setOpen(!open)} aria-expanded={open}>
        <span className="ic">{icon}</span>
        {title}
        <span className="end">
          {end}
          <span aria-hidden>{open ? "▴" : "▾"}</span>
        </span>
      </button>
      {open && <div>{children}</div>}
    </div>
  );
}

function Stepper({ value, onChange }: { value: number; onChange: (n: number) => void }) {
  return (
    <span className="dd-qty">
      <button type="button" aria-label="−" onClick={() => onChange(value - 1)}>
        −
      </button>
      <span>{value}</span>
      <button type="button" aria-label="+" onClick={() => onChange(value + 1)}>
        +
      </button>
    </span>
  );
}

function AddOnRow({ item, t, count, onCount }: { item: BookingAddOn; t: Text; count: number; onCount: (n: number) => void }) {
  return (
    <div className="dd-addon">
      <div className="grow">
        <div className="name">{item.name}</div>
        {item.description && <div className="desc">{item.description}</div>}
        <div className="dd-price" style={{ fontSize: "1.1rem" }}>
          {rupees(item.price)}/-
          {item.mrp && item.mrp > item.price ? <span className="dd-mrp">{rupees(item.mrp)}</span> : null}
        </div>
      </div>
      <div className="pic">
        {item.image ? <img src={item.image} alt="" /> : <div className="noimg">🪔</div>}
        <div className="act">
          {count > 0 ? (
            <Stepper value={count} onChange={onCount} />
          ) : (
            <button type="button" className="dd-addbtn" onClick={() => onCount(1)}>
              {t.add}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

function LoginStep({ lang, t, onDone }: { lang: string; t: Text; onDone: (me: Me) => void }) {
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [sent, setSent] = useState(false);
  const [code, setCode] = useState("");
  const [devCode, setDevCode] = useState<string | null>(null);
  const [wait, setWait] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (wait <= 0) return;
    const id = setTimeout(() => setWait((w) => w - 1), 1000);
    return () => clearTimeout(id);
  }, [wait]);

  async function run(fn: () => Promise<void>) {
    setBusy(true);
    setError(null);
    try {
      await fn();
    } catch (err) {
      setError(message(err));
    } finally {
      setBusy(false);
    }
  }

  const send = () =>
    run(async () => {
      const res = await api<{ devCode?: string }>("auth/otp/send", { body: { email: email.trim() } });
      setDevCode(res.devCode ?? null);
      setCode("");
      setSent(true);
      setWait(30);
    });

  const verify = () =>
    run(async () => {
      let { user } = await api<{ user: Me }>("auth/otp/verify", { body: { email: email.trim(), code, name: name.trim() } });
      if (!user.name) user = (await api<{ user: Me }>("me", { method: "PATCH", body: { name: name.trim() } })).user;
      await syncHeaderUser(user);
      window.dispatchEvent(new Event("dd-login"));
      onDone(user);
    });

  const ready = sent ? code.length === 6 : EMAIL.test(email.trim()) && name.trim().length > 0;

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (ready && !busy) (sent ? verify : send)();
      }}
    >
      <h2 className="dd-title">{sent ? t.otpTitle : t.contactTitle}</h2>
      <div className="dd-card dd-stack">
        {!sent ? (
          <>
            <input
              className="dd-input"
              type="email"
              inputMode="email"
              autoComplete="email"
              maxLength={254}
              placeholder={t.emailPlaceholder}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              aria-label={t.email}
            />
            <input
              className="dd-input"
              autoComplete="name"
              maxLength={80}
              placeholder={t.namePlaceholder}
              value={name}
              onChange={(e) => setName(e.target.value)}
              aria-label={t.yourName}
            />
            <p className="dd-muted" style={{ margin: 0 }}>
              {t.updatesNote}
            </p>
          </>
        ) : (
          <>
            <p className="dd-muted" style={{ margin: 0 }}>
              {t.codeSentTo} <b>{email.trim()}</b> ·{" "}
              <button type="button" className="dd-linkbtn" onClick={() => setSent(false)}>
                {t.change}
              </button>
              <br />
              {t.checkSpam}
            </p>
            {devCode && (
              <p className="dd-note" style={{ margin: 0 }}>
                {t.testCode}: <b>{devCode}</b>
              </p>
            )}
            <input
              className="dd-input dd-otp"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
              aria-label={t.code}
              autoFocus
            />
            <p className="dd-muted" style={{ margin: 0 }}>
              {wait > 0 ? (
                `${t.resendIn} ${wait}s`
              ) : (
                <button type="button" className="dd-linkbtn" onClick={send} disabled={busy}>
                  {t.resend}
                </button>
              )}
            </p>
          </>
        )}
      </div>
      {error && <p className="dd-error">{error}</p>}
      <div className="dd-cta-bar" style={{ marginTop: 18 }}>
        <button className="dd-btn wide" disabled={busy || !ready}>
          {busy ? t.paying : sent ? t.verify : t.next}
        </button>
      </div>
      <p className="dd-legal">
        {t.agree} <a href={sitePath("/terms-of-use", lang)}>{t.terms}</a> {t.and}{" "}
        <a href={sitePath("/privacy-and-cookie-policy", lang)}>{t.privacy}</a>
        <br />
        {t.checkOut} <a href={sitePath("/refund-policy", lang)}>{t.refund}</a>
      </p>
    </form>
  );
}

function WishStep({ t, order, title, onDone }: { t: Text; order: Order; title: string; onDone: () => void }) {
  const [wish, setWish] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save() {
    setBusy(true);
    setError(null);
    try {
      await api(`orders/${order.id}/wish`, { body: { sankalp: wish.trim() } });
      onDone();
    } catch (err) {
      setError(message(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <div className="dd-card dd-done" style={{ paddingBottom: 18 }}>
        <div className="tick">✓</div>
        <h1>{t.bookedTitle}</h1>
        <p style={{ marginBottom: 0 }}>{title}</p>
        <p className="dd-muted">
          {t.orderNo} #{order.orderNumber} · {rupees(order.total)}
        </p>
      </div>
      <h2 className="dd-title">{t.wishTitle}</h2>
      <div className="dd-card dd-stack">
        <p className="dd-muted" style={{ margin: 0 }}>
          {t.wishNote}
        </p>
        <textarea
          className="dd-input"
          rows={4}
          maxLength={500}
          placeholder={t.sankalpHint}
          value={wish}
          onChange={(e) => setWish(e.target.value)}
        />
        {error && <p className="dd-error">{error}</p>}
        <div className="dd-row">
          <button className="dd-btn" disabled={busy || !wish.trim()} onClick={save}>
            {t.saveWish}
          </button>
          <button className="dd-btn ghost small" onClick={onDone}>
            {t.skip}
          </button>
        </div>
      </div>
    </>
  );
}
