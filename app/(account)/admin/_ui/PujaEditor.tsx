"use client";

// One puja in the admin panel: details, packages (prices), dates and add-ons.
// Money is entered in rupees and stored in paise; times are entered in India time.

import { useEffect, useState } from "react";
import { rupees } from "../../_lib/client";
import { Active } from "./bits";
import {
  adm,
  fromIstInput,
  fromPaise,
  ist,
  lines,
  slugify,
  toIstInput,
  toPaise,
  useAction,
  useAll,
  useList,
  type Row,
} from "./lib";

type Puja = Row & {
  title: string;
  slug: string;
  subtitle: string | null;
  description: string | null;
  images: string[];
  benefits: string[];
  deityId: string | null;
  templeId: string | null;
  categoryId: string | null;
  isActive: boolean;
  isFeatured: boolean;
};
type Package = Row & {
  name: string;
  description: string | null;
  price: number;
  mrp: number | null;
  maxDevotees: number;
  includesPrasad: boolean;
  sortOrder: number;
  isActive: boolean;
};
type PujaEvent = Row & {
  startsAt: string;
  bookingClosesAt: string;
  occasion: string | null;
  capacity: number | null;
  bookedCount: number;
  status: "scheduled" | "completed" | "cancelled";
  videoUrl: string | null;
};
type AddOn = Row & {
  name: string;
  slug: string;
  description: string | null;
  image: string | null;
  kind: "chadhava" | "prasad" | "daan" | "bhet";
  price: number;
  mrp: number | null;
  sortOrder: number;
  isActive: boolean;
};
type Named = Row & { name: string; city?: string };

const Msg = ({ a }: { a: ReturnType<typeof useAction> }) => (
  <>
    {a.error && <p className="dd-error">{a.error}</p>}
    {a.done && <p className="ad-ok">{a.done}</p>}
  </>
);

// ---------------------------------------------------------------- whole page

export function PujaEditor({ id }: { id: string }) {
  const [puja, setPuja] = useState<Puja | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    adm<{ data: Puja }>(`pujas/${id}`)
      .then((r) => setPuja(r.data))
      .catch((err) => setError(err.message));
  }, [id]);

  if (error) return <p className="dd-error">{error}</p>;
  if (!puja) return null;
  return (
    <>
      <a className="ad-crumb" href="/admin/pujas">
        ← Pujas
      </a>
      <div className="ad-head">
        <h1>{puja.title}</h1>
        <Active on={puja.isActive} />
        <span className="grow" />
        <a className="dd-btn ghost small" href={`/puja/registration/${puja.slug}`} target="_blank" rel="noreferrer">
          Open booking page ↗
        </a>
      </div>
      <BookableNote puja={puja} />
      <section className="ad-section">
        <h2>Details</h2>
        <PujaDetailsForm puja={puja} onSaved={setPuja} />
      </section>
      <PackagesSection pujaId={puja.id} />
      <DatesSection pujaId={puja.id} />
      <AddOnsSection puja={puja} />
    </>
  );
}

/** Says why the puja cannot be booked yet. */
function BookableNote({ puja }: { puja: Puja }) {
  const packages = useList<Package>("puja-packages", { pujaId: puja.id, isActive: "true", limit: 1 });
  const dates = useList<PujaEvent>("puja-events", { pujaId: puja.id, status: "scheduled", limit: 200 });
  if (!packages.data || !dates.data) return null;
  const open = dates.data.data.some((d) => Date.parse(d.bookingClosesAt) > Date.now());
  const missing = [
    !puja.isActive && "the puja is a Draft (tick “Live” below and save)",
    packages.data.total === 0 && "no package is Live",
    !open && "no date is open for booking",
  ].filter(Boolean);
  if (missing.length === 0) return <p className="dd-note">✓ Devotees can book this puja.</p>;
  return <p className="dd-note">Not bookable yet: {missing.join("; ")}.</p>;
}

// ---------------------------------------------------------------- details

export function PujaDetailsForm({ puja, onSaved }: { puja?: Puja; onSaved?: (p: Puja) => void }) {
  const deities = useAll<Named>("deities");
  const temples = useAll<Named>("temples");
  const categories = useAll<Named>("puja-categories");
  const [f, setF] = useState({
    title: puja?.title ?? "",
    slug: puja?.slug ?? "",
    subtitle: puja?.subtitle ?? "",
    description: puja?.description ?? "",
    images: (puja?.images ?? []).join("\n"),
    benefits: (puja?.benefits ?? []).join("\n"),
    deityId: puja?.deityId ?? "",
    templeId: puja?.templeId ?? "",
    categoryId: puja?.categoryId ?? "",
    isActive: puja?.isActive ?? false,
    isFeatured: puja?.isFeatured ?? false,
  });
  const [slugTouched, setSlugTouched] = useState(!!puja);
  const a = useAction();
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
    setF({ ...f, [k]: e.target.type === "checkbox" ? (e.target as HTMLInputElement).checked : e.target.value });

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const body = {
      title: f.title.trim(),
      slug: f.slug.trim(),
      subtitle: f.subtitle.trim() || null,
      description: f.description.trim() || null,
      images: lines(f.images),
      benefits: lines(f.benefits),
      deityId: f.deityId || null,
      templeId: f.templeId || null,
      categoryId: f.categoryId || null,
      isActive: f.isActive,
      isFeatured: f.isFeatured,
    };
    await a.run(async () => {
      if (puja) {
        const { data } = await adm<{ data: Puja }>(`pujas/${puja.id}`, { method: "PATCH", body });
        onSaved?.(data);
      } else {
        const { data } = await adm<{ data: Puja }>("pujas", { body });
        location.href = `/admin/pujas/${data.id}`;
      }
    }, "Saved.");
  }

  return (
    <form className="dd-card" onSubmit={save}>
      <div className="ad-form">
        <label className="dd-field full">
          <span>Title *</span>
          <input
            className="dd-input"
            value={f.title}
            required
            onChange={(e) => setF({ ...f, title: e.target.value, slug: slugTouched ? f.slug : slugify(e.target.value) })}
          />
        </label>
        <label className="dd-field">
          <span>Slug (link name) *</span>
          <input
            className="dd-input"
            value={f.slug}
            required
            pattern="[a-z0-9]+(-[a-z0-9]+)*"
            title="Lower-case letters, numbers and hyphens"
            onChange={(e) => {
              setSlugTouched(true);
              setF({ ...f, slug: e.target.value });
            }}
          />
        </label>
        <label className="dd-field">
          <span>Subtitle</span>
          <input className="dd-input" value={f.subtitle} onChange={set("subtitle")} placeholder="e.g. For health and peace" />
        </label>
        <label className="dd-field">
          <span>Deity</span>
          <select className="dd-input" value={f.deityId} onChange={set("deityId")}>
            <option value="">—</option>
            {deities.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </select>
        </label>
        <label className="dd-field">
          <span>Temple</span>
          <select className="dd-input" value={f.templeId} onChange={set("templeId")}>
            <option value="">—</option>
            {temples.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
                {d.city ? `, ${d.city}` : ""}
              </option>
            ))}
          </select>
        </label>
        <label className="dd-field">
          <span>Category</span>
          <select className="dd-input" value={f.categoryId} onChange={set("categoryId")}>
            <option value="">—</option>
            {categories.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </select>
        </label>
        <label className="dd-field full">
          <span>Description</span>
          <textarea className="dd-input" rows={4} value={f.description} onChange={set("description")} />
        </label>
        <label className="dd-field">
          <span>Benefits (one per line)</span>
          <textarea className="dd-input" rows={4} value={f.benefits} onChange={set("benefits")} />
        </label>
        <label className="dd-field">
          <span>Image URLs (one per line; the first is the main image)</span>
          <textarea className="dd-input" rows={4} value={f.images} onChange={set("images")} placeholder="/assets/puja/....webp" />
        </label>
        <label className="ad-check">
          <input type="checkbox" checked={f.isActive} onChange={set("isActive")} /> Live (devotees can book)
        </label>
        <label className="ad-check">
          <input type="checkbox" checked={f.isFeatured} onChange={set("isFeatured")} /> Featured
        </label>
      </div>
      <div className="dd-row" style={{ marginTop: 14 }}>
        <button className="dd-btn small" disabled={a.busy}>
          {puja ? "Save details" : "Create puja"}
        </button>
        <Msg a={a} />
      </div>
    </form>
  );
}

// ---------------------------------------------------------------- packages

function PackagesSection({ pujaId }: { pujaId: string }) {
  const list = useList<Package>("puja-packages", { pujaId, limit: 200 });
  const rows = [...(list.data?.data ?? [])].sort((a, b) => a.sortOrder - b.sortOrder);
  return (
    <section className="ad-section" id="packages">
      <h2>Packages</h2>
      <p className="dd-muted">What devotees choose and pay for, e.g. “1 Devotee”, “Family (4 names)”. Prices in ₹.</p>
      {list.error && <p className="dd-error">{list.error}</p>}
      <div className="ad-wrap">
        <table className="ad-table">
          <thead>
            <tr>
              <th>Name</th>
              <th>Price ₹</th>
              <th>MRP ₹</th>
              <th>Max names</th>
              <th>Prasad</th>
              <th>Live</th>
              <th>Order</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {rows.map((p) => (
              <PackageRow key={p.id} pkg={p} onChange={list.reload} />
            ))}
            <PackageRow pujaId={pujaId} nextOrder={rows.length} onChange={list.reload} />
          </tbody>
        </table>
      </div>
    </section>
  );
}

function PackageRow({
  pkg,
  pujaId,
  nextOrder = 0,
  onChange,
}: {
  pkg?: Package;
  pujaId?: string;
  nextOrder?: number;
  onChange: () => void;
}) {
  const blank = {
    name: "",
    price: "",
    mrp: "",
    maxDevotees: "1",
    includesPrasad: true,
    isActive: true,
    sortOrder: String(nextOrder),
  };
  const from = (p: Package) => ({
    name: p.name,
    price: fromPaise(p.price),
    mrp: fromPaise(p.mrp),
    maxDevotees: String(p.maxDevotees),
    includesPrasad: p.includesPrasad,
    isActive: p.isActive,
    sortOrder: String(p.sortOrder),
  });
  const [f, setF] = useState(pkg ? from(pkg) : blank);
  useEffect(() => {
    if (!pkg) setF((x) => ({ ...x, sortOrder: String(nextOrder) }));
  }, [pkg, nextOrder]);
  const a = useAction();
  const text = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value });
  const tick = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.checked });

  async function save() {
    const price = toPaise(f.price);
    if (!f.name.trim() || price === null) return a.setError("Name and price are needed.");
    const body = {
      name: f.name.trim(),
      price,
      mrp: toPaise(f.mrp),
      maxDevotees: Math.max(1, Math.min(20, Number(f.maxDevotees) || 1)),
      includesPrasad: f.includesPrasad,
      isActive: f.isActive,
      sortOrder: Number(f.sortOrder) || 0,
    };
    const ok = await a.run(() =>
      pkg
        ? adm(`puja-packages/${pkg.id}`, { method: "PATCH", body })
        : adm("puja-packages", { body: { ...body, pujaId } }),
    pkg ? "Saved." : undefined);
    if (ok) {
      if (!pkg) setF(blank);
      onChange();
    }
  }

  return (
    <tr>
      <td>
        <input className="dd-input" value={f.name} onChange={text("name")} placeholder={pkg ? "" : "New package name"} />
        {a.error && <div className="dd-error">{a.error}</div>}
        {a.done && <div className="ad-ok">{a.done}</div>}
      </td>
      <td>
        <input className="dd-input" value={f.price} onChange={text("price")} inputMode="decimal" style={{ width: 90 }} />
      </td>
      <td>
        <input className="dd-input" value={f.mrp} onChange={text("mrp")} inputMode="decimal" style={{ width: 90 }} />
      </td>
      <td>
        <input className="dd-input" value={f.maxDevotees} onChange={text("maxDevotees")} inputMode="numeric" style={{ width: 60 }} />
      </td>
      <td>
        <input type="checkbox" checked={f.includesPrasad} onChange={tick("includesPrasad")} aria-label="Includes prasad" />
      </td>
      <td>
        <input type="checkbox" checked={f.isActive} onChange={tick("isActive")} aria-label="Live" />
      </td>
      <td>
        <input className="dd-input" value={f.sortOrder} onChange={text("sortOrder")} inputMode="numeric" style={{ width: 54 }} />
      </td>
      <td style={{ whiteSpace: "nowrap" }}>
        <button className="dd-btn small" disabled={a.busy} onClick={save}>
          {pkg ? "Save" : "+ Add"}
        </button>{" "}
        {pkg && (
          <button
            className="dd-linkbtn"
            onClick={() =>
              confirm(`Delete package “${pkg.name}”? (To stop selling it, untick Live instead.)`) &&
              a.run(() => adm(`puja-packages/${pkg.id}`, { method: "DELETE" })).then((ok) => ok && onChange())
            }
          >
            Delete
          </button>
        )}
      </td>
    </tr>
  );
}

// ---------------------------------------------------------------- dates

function DatesSection({ pujaId }: { pujaId: string }) {
  const list = useList<PujaEvent>("puja-events", { pujaId, limit: 200 });
  const [showPast, setShowPast] = useState(false);
  const now = Date.now();
  const all = [...(list.data?.data ?? [])].sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt));
  const upcoming = all.filter((e) => Date.parse(e.startsAt) >= now - 86_400_000);
  const past = all.filter((e) => Date.parse(e.startsAt) < now - 86_400_000).reverse();
  return (
    <section className="ad-section" id="dates">
      <h2>Dates</h2>
      <p className="dd-muted">
        When the puja is performed (India time). Devotees can book a date until its booking closes. Cancelling a date does not
        refund its bookings: refund them from Orders.
      </p>
      <AddDates pujaId={pujaId} onAdded={list.reload} />
      {list.error && <p className="dd-error">{list.error}</p>}
      <div className="ad-wrap" style={{ marginTop: 14 }}>
        <table className="ad-table">
          <thead>
            <tr>
              <th>Puja date & time</th>
              <th>Booking closes</th>
              <th>Occasion</th>
              <th>Seats</th>
              <th className="num">Booked</th>
              <th>Status</th>
              <th>Video link (after puja)</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {upcoming.map((e) => (
              <DateRow key={e.id} ev={e} onChange={list.reload} />
            ))}
            {upcoming.length === 0 && (
              <tr>
                <td colSpan={8} className="dd-muted">
                  No upcoming dates. Add one above.
                </td>
              </tr>
            )}
            {showPast && past.map((e) => <DateRow key={e.id} ev={e} onChange={list.reload} />)}
          </tbody>
        </table>
      </div>
      {past.length > 0 && (
        <button className="dd-linkbtn" style={{ marginTop: 8 }} onClick={() => setShowPast(!showPast)}>
          {showPast ? "Hide" : "Show"} {past.length} past date(s)
        </button>
      )}
    </section>
  );
}

function AddDates({ pujaId, onAdded }: { pujaId: string; onAdded: () => void }) {
  const [when, setWhen] = useState("");
  const [closeHours, setCloseHours] = useState("6");
  const [occasion, setOccasion] = useState("");
  const [capacity, setCapacity] = useState("");
  const [weeks, setWeeks] = useState("1");
  const a = useAction();

  async function add(e: React.FormEvent) {
    e.preventDefault();
    if (!when) return a.setError("Choose the date and time.");
    const start = Date.parse(fromIstInput(when));
    const hours = Math.max(0, Number(closeHours) || 0);
    const count = Math.max(1, Math.min(52, Number(weeks) || 1));
    const ok = await a.run(async () => {
      for (let i = 0; i < count; i++) {
        const startsAt = new Date(start + i * 7 * 86_400_000);
        await adm("puja-events", {
          body: {
            pujaId,
            startsAt: startsAt.toISOString(),
            bookingClosesAt: new Date(startsAt.getTime() - hours * 3_600_000).toISOString(),
            occasion: occasion.trim() || null,
            capacity: capacity ? Number(capacity) : null,
          },
        });
      }
    }, count > 1 ? `${count} dates added.` : "Date added.");
    if (ok) {
      setWhen("");
      onAdded();
    }
  }

  return (
    <form className="dd-card" onSubmit={add}>
      <div className="ad-form">
        <label className="dd-field">
          <span>Puja date & time (IST) *</span>
          <input className="dd-input" type="datetime-local" value={when} onChange={(e) => setWhen(e.target.value)} required />
        </label>
        <label className="dd-field">
          <span>Booking closes (hours before)</span>
          <input className="dd-input" inputMode="numeric" value={closeHours} onChange={(e) => setCloseHours(e.target.value)} />
        </label>
        <label className="dd-field">
          <span>Occasion</span>
          <input className="dd-input" value={occasion} onChange={(e) => setOccasion(e.target.value)} placeholder="e.g. Mangalvar, Purnima" />
        </label>
        <label className="dd-field">
          <span>Seats (empty = no limit)</span>
          <input className="dd-input" inputMode="numeric" value={capacity} onChange={(e) => setCapacity(e.target.value.replace(/\D/g, ""))} />
        </label>
        <label className="dd-field">
          <span>Repeat every week, for how many weeks</span>
          <input className="dd-input" inputMode="numeric" value={weeks} onChange={(e) => setWeeks(e.target.value.replace(/\D/g, ""))} />
        </label>
        <div>
          <button className="dd-btn small" disabled={a.busy}>
            + Add date{Number(weeks) > 1 ? "s" : ""}
          </button>
        </div>
      </div>
      <Msg a={a} />
    </form>
  );
}

function DateRow({ ev, onChange }: { ev: PujaEvent; onChange: () => void }) {
  const [f, setF] = useState({
    startsAt: toIstInput(ev.startsAt),
    bookingClosesAt: toIstInput(ev.bookingClosesAt),
    occasion: ev.occasion ?? "",
    capacity: ev.capacity === null ? "" : String(ev.capacity),
    status: ev.status,
    videoUrl: ev.videoUrl ?? "",
  });
  const a = useAction();
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setF({ ...f, [k]: e.target.value });

  async function save() {
    if (f.status === "cancelled" && ev.status !== "cancelled" && ev.bookedCount > 0) {
      if (!confirm(`${ev.bookedCount} devotee(s) booked this date. Cancel it? Refund them from Orders.`)) return;
    }
    const ok = await a.run(
      () =>
        adm(`puja-events/${ev.id}`, {
          method: "PATCH",
          body: {
            startsAt: fromIstInput(f.startsAt),
            bookingClosesAt: fromIstInput(f.bookingClosesAt),
            occasion: f.occasion.trim() || null,
            capacity: f.capacity ? Number(f.capacity) : null,
            status: f.status,
            videoUrl: f.videoUrl.trim() || null,
          },
        }),
      "Saved.",
    );
    if (ok) onChange();
  }

  return (
    <tr style={ev.status === "cancelled" ? { opacity: 0.6 } : undefined}>
      <td>
        <input className="dd-input" type="datetime-local" value={f.startsAt} onChange={set("startsAt")} />
        <div className="dd-muted" style={{ fontSize: ".8rem" }}>
          {ist(ev.startsAt)}
        </div>
        {a.error && <div className="dd-error">{a.error}</div>}
        {a.done && <div className="ad-ok">{a.done}</div>}
      </td>
      <td>
        <input className="dd-input" type="datetime-local" value={f.bookingClosesAt} onChange={set("bookingClosesAt")} />
      </td>
      <td>
        <input className="dd-input" value={f.occasion} onChange={set("occasion")} />
      </td>
      <td>
        <input className="dd-input" value={f.capacity} onChange={set("capacity")} inputMode="numeric" style={{ width: 64 }} />
      </td>
      <td className="num">{ev.bookedCount}</td>
      <td>
        <select className="dd-input" value={f.status} onChange={set("status")} style={{ minWidth: 120 }}>
          <option value="scheduled">Scheduled</option>
          <option value="completed">Completed</option>
          <option value="cancelled">Cancelled</option>
        </select>
      </td>
      <td>
        <input className="dd-input" value={f.videoUrl} onChange={set("videoUrl")} placeholder="https://…" />
      </td>
      <td style={{ whiteSpace: "nowrap" }}>
        <button className="dd-btn small" disabled={a.busy} onClick={save}>
          Save
        </button>{" "}
        {ev.bookedCount === 0 && (
          <button
            className="dd-linkbtn"
            onClick={() =>
              confirm("Delete this date?") && a.run(() => adm(`puja-events/${ev.id}`, { method: "DELETE" })).then((ok) => ok && onChange())
            }
          >
            Delete
          </button>
        )}
      </td>
    </tr>
  );
}

// ---------------------------------------------------------------- add-ons

const KINDS: { value: AddOn["kind"]; label: string }[] = [
  { value: "daan", label: "Dakshina for Pandit ji" },
  { value: "chadhava", label: "Bhet / chadhava to the deity" },
  { value: "bhet", label: "Bhet (other)" },
  { value: "prasad", label: "Prasad" },
];

function AddOnsSection({ puja }: { puja: Puja }) {
  const list = useList<AddOn>("offerings", { pujaId: puja.id, limit: 200 });
  const rows = [...(list.data?.data ?? [])].sort((a, b) => a.sortOrder - b.sortOrder);
  return (
    <section className="ad-section" id="addons">
      <h2>Add-ons (Bhet step)</h2>
      <p className="dd-muted">
        Optional offerings devotees can add to this puja at checkout: Dakshina for Pandit ji and Bhet to the deity. With no
        Live add-on, the checkout skips the Bhet step.
      </p>
      {list.error && <p className="dd-error">{list.error}</p>}
      <div className="ad-wrap">
        <table className="ad-table">
          <thead>
            <tr>
              <th>Name & description</th>
              <th>Type</th>
              <th>Price ₹</th>
              <th>Image URL</th>
              <th>Live</th>
              <th>Order</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {rows.map((o) => (
              <AddOnRow key={o.id} item={o} puja={puja} onChange={list.reload} />
            ))}
            <AddOnRow puja={puja} nextOrder={rows.length} onChange={list.reload} />
          </tbody>
        </table>
      </div>
    </section>
  );
}

function AddOnRow({ item, puja, nextOrder = 0, onChange }: { item?: AddOn; puja: Puja; nextOrder?: number; onChange: () => void }) {
  const blank = { name: "", description: "", kind: "daan" as AddOn["kind"], price: "", image: "", isActive: true, sortOrder: String(nextOrder) };
  const [f, setF] = useState(
    item
      ? {
          name: item.name,
          description: item.description ?? "",
          kind: item.kind,
          price: fromPaise(item.price),
          image: item.image ?? "",
          isActive: item.isActive,
          sortOrder: String(item.sortOrder),
        }
      : blank,
  );
  useEffect(() => {
    if (!item) setF((x) => ({ ...x, sortOrder: String(nextOrder) }));
  }, [item, nextOrder]);
  const a = useAction();
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
    setF({ ...f, [k]: e.target.type === "checkbox" ? (e.target as HTMLInputElement).checked : e.target.value });

  async function save() {
    const price = toPaise(f.price);
    if (!f.name.trim() || price === null) return a.setError("Name and price are needed.");
    const body = {
      name: f.name.trim(),
      description: f.description.trim() || null,
      kind: f.kind,
      price,
      image: f.image.trim() || null,
      isActive: f.isActive,
      sortOrder: Number(f.sortOrder) || 0,
    };
    const slug = `${puja.slug.slice(0, 100)}-${slugify(f.name).slice(0, 40) || "addon"}-${Math.random().toString(36).slice(2, 6)}`;
    const ok = await a.run(
      () =>
        item
          ? adm(`offerings/${item.id}`, { method: "PATCH", body })
          : adm("offerings", { body: { ...body, slug, pujaId: puja.id, templeId: puja.templeId } }),
      item ? "Saved." : undefined,
    );
    if (ok) {
      if (!item) setF(blank);
      onChange();
    }
  }

  return (
    <tr>
      <td>
        <input className="dd-input" value={f.name} onChange={set("name")} placeholder={item ? "" : "New add-on, e.g. Gau Seva"} />
        <input className="dd-input" style={{ marginTop: 6 }} value={f.description} onChange={set("description")} placeholder="Short description" />
        {a.error && <div className="dd-error">{a.error}</div>}
        {a.done && <div className="ad-ok">{a.done}</div>}
      </td>
      <td>
        <select className="dd-input" value={f.kind} onChange={set("kind")}>
          {KINDS.map((k) => (
            <option key={k.value} value={k.value}>
              {k.label}
            </option>
          ))}
        </select>
      </td>
      <td>
        <input className="dd-input" value={f.price} onChange={set("price")} inputMode="decimal" style={{ width: 90 }} />
        {item && <div className="dd-muted" style={{ fontSize: ".8rem" }}>{rupees(item.price)}</div>}
      </td>
      <td>
        <input className="dd-input" value={f.image} onChange={set("image")} placeholder="/assets/…" />
      </td>
      <td>
        <input type="checkbox" checked={f.isActive} onChange={set("isActive")} aria-label="Live" />
      </td>
      <td>
        <input className="dd-input" value={f.sortOrder} onChange={set("sortOrder")} inputMode="numeric" style={{ width: 54 }} />
      </td>
      <td style={{ whiteSpace: "nowrap" }}>
        <button className="dd-btn small" disabled={a.busy} onClick={save}>
          {item ? "Save" : "+ Add"}
        </button>{" "}
        {item && (
          <button
            className="dd-linkbtn"
            onClick={() =>
              confirm(`Delete “${item.name}”?`) &&
              a.run(() => adm(`offerings/${item.id}`, { method: "DELETE" })).then((ok) => ok && onChange())
            }
          >
            Delete
          </button>
        )}
      </td>
    </tr>
  );
}
