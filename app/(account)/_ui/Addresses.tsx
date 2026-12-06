"use client";

import { useState } from "react";
import { api } from "../_lib/client";
import { textFor } from "../_lib/text";

export type Address = {
  id: string;
  name: string;
  phone: string;
  line1: string;
  line2: string | null;
  landmark: string | null;
  city: string;
  state: string;
  pincode: string;
  isDefault: boolean;
};

export const addressText = (a: Address) =>
  [a.line1, a.line2, a.landmark, a.city, `${a.state} ${a.pincode}`].filter(Boolean).join(", ");

export async function loadAddresses(): Promise<Address[]> {
  const { data } = await api<{ data: Address[] }>("me/addresses");
  return data;
}

/** New address form; calls onSaved with the saved address. */
export function AddressForm({
  lang,
  defaults,
  onSaved,
  onCancel,
}: {
  lang: string;
  defaults?: { name?: string | null; phone?: string | null };
  onSaved: (a: Address) => void;
  onCancel?: () => void;
}) {
  const t = textFor(lang);
  const [f, setF] = useState({
    name: defaults?.name ?? "",
    phone: (defaults?.phone ?? "").replace(/^\+91/, ""),
    line1: "",
    line2: "",
    landmark: "",
    city: "",
    state: "",
    pincode: "",
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value });

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const { address } = await api<{ address: Address }>("me/addresses", {
        body: { ...f, line2: f.line2 || null, landmark: f.landmark || null },
      });
      onSaved(address);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="dd-stack" onSubmit={save}>
      <div className="dd-grid2">
        <label className="dd-field">
          <span>{t.name}</span>
          <input className="dd-input" value={f.name} onChange={set("name")} required autoComplete="name" />
        </label>
        <label className="dd-field">
          <span>{t.phone}</span>
          <input
            className="dd-input"
            value={f.phone}
            onChange={(e) => setF({ ...f, phone: e.target.value.replace(/\D/g, "").slice(0, 10) })}
            inputMode="numeric"
            required
            autoComplete="tel-national"
          />
        </label>
      </div>
      <label className="dd-field">
        <span>{t.line1}</span>
        <input className="dd-input" value={f.line1} onChange={set("line1")} required autoComplete="address-line1" />
      </label>
      <div className="dd-grid2">
        <label className="dd-field">
          <span>{t.line2}</span>
          <input className="dd-input" value={f.line2} onChange={set("line2")} autoComplete="address-line2" />
        </label>
        <label className="dd-field">
          <span>{t.landmark}</span>
          <input className="dd-input" value={f.landmark} onChange={set("landmark")} />
        </label>
      </div>
      <div className="dd-grid2">
        <label className="dd-field">
          <span>{t.city}</span>
          <input className="dd-input" value={f.city} onChange={set("city")} required autoComplete="address-level2" />
        </label>
        <label className="dd-field">
          <span>{t.state}</span>
          <input className="dd-input" value={f.state} onChange={set("state")} required autoComplete="address-level1" />
        </label>
      </div>
      <label className="dd-field">
        <span>{t.pincode}</span>
        <input
          className="dd-input"
          value={f.pincode}
          onChange={(e) => setF({ ...f, pincode: e.target.value.replace(/\D/g, "").slice(0, 6) })}
          inputMode="numeric"
          required
          autoComplete="postal-code"
        />
      </label>
      {error && <p className="dd-error">{error}</p>}
      <div className="dd-row">
        <button className="dd-btn small" disabled={busy}>
          {t.save}
        </button>
        {onCancel && (
          <button type="button" className="dd-btn ghost small" onClick={onCancel}>
            {t.cancel}
          </button>
        )}
      </div>
    </form>
  );
}
