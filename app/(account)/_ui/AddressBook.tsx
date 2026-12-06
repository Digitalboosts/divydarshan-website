"use client";

import { useEffect, useState } from "react";
import { api, type Me } from "../_lib/client";
import { textFor } from "../_lib/text";
import { AddressForm, addressText, loadAddresses, type Address } from "./Addresses";
import { LoggedIn } from "./LoggedIn";
import { Tabs } from "./Tabs";

export function AddressBook({ lang }: { lang: string }) {
  return (
    <div className="dd-narrow">
      <Tabs lang={lang} on="addresses" />
      <LoggedIn lang={lang}>{(me) => <List lang={lang} me={me} />}</LoggedIn>
    </div>
  );
}

function List({ lang, me }: { lang: string; me: Me }) {
  const t = textFor(lang);
  const [list, setList] = useState<Address[] | null>(null);
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const reload = () =>
    loadAddresses()
      .then(setList)
      .catch((err) => setError(err.message));
  useEffect(() => {
    reload();
  }, []);

  async function act(fn: () => Promise<unknown>) {
    setError(null);
    try {
      await fn();
      await reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  }

  if (!list) return null;
  return (
    <>
      <div className="dd-card dd-stack">
        <h2>{t.savedAddresses}</h2>
        {list.length === 0 && !adding && <p className="dd-muted">{t.noAddresses}</p>}
        {list.map((a) => (
          <div key={a.id} className="dd-option" style={{ cursor: "default" }}>
            <span className="grow">
              <span className="name">
                {a.name} · {a.phone} {a.isDefault && <span className="dd-badge ok">{t.default}</span>}
              </span>
              <span className="dd-muted" style={{ display: "block" }}>
                {addressText(a)}
              </span>
              <span className="dd-row" style={{ marginTop: 6 }}>
                {!a.isDefault && (
                  <button className="dd-linkbtn" onClick={() => act(() => api(`me/addresses/${a.id}`, { method: "PATCH", body: { isDefault: true } }))}>
                    {t.makeDefault}
                  </button>
                )}
                <button
                  className="dd-linkbtn"
                  onClick={() => confirm(t.deleteConfirm) && act(() => api(`me/addresses/${a.id}`, { method: "DELETE" }))}
                >
                  {t.delete}
                </button>
              </span>
            </span>
          </div>
        ))}
        {adding ? (
          <AddressForm
            lang={lang}
            defaults={{ name: me.name, phone: me.phone }}
            onSaved={() => {
              setAdding(false);
              reload();
            }}
            onCancel={() => setAdding(false)}
          />
        ) : (
          <button className="dd-btn ghost small" onClick={() => setAdding(true)}>
            {t.addAddress}
          </button>
        )}
        {error && <p className="dd-error">{error}</p>}
      </div>
    </>
  );
}
