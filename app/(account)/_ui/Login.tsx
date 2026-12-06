"use client";

import { useEffect, useState } from "react";
import { api, syncHeaderUser, type Me } from "../_lib/client";
import { textFor } from "../_lib/text";

/** Mobile number → 6-digit code → (first time) name. Calls onDone with the logged-in user. */
export function Login({ lang, onDone, title }: { lang: string; onDone: (me: Me) => void; title?: string }) {
  const t = textFor(lang);
  const [step, setStep] = useState<"phone" | "code" | "name">("phone");
  const [phone, setPhone] = useState("");
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [devCode, setDevCode] = useState<string | null>(null);
  const [wait, setWait] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [user, setUser] = useState<Me | null>(null);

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
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  }

  const send = () =>
    run(async () => {
      const res = await api<{ devCode?: string }>("auth/otp/send", { body: { phone } });
      setDevCode(res.devCode ?? null);
      setCode("");
      setStep("code");
      setWait(30);
    });

  const finish = async (me: Me) => {
    await syncHeaderUser(me);
    window.dispatchEvent(new Event("dd-login"));
    onDone(me);
  };

  const verify = () =>
    run(async () => {
      const { user } = await api<{ user: Me }>("auth/otp/verify", { body: { phone, code } });
      if (user.name) return finish(user);
      setUser(user);
      setStep("name");
    });

  const saveName = () =>
    run(async () => {
      const { user: updated } = await api<{ user: Me }>("me", { method: "PATCH", body: { name } });
      await finish({ ...user!, ...updated });
    });

  return (
    <div className="dd-stack">
      <h2>{title ?? t.loginTitle}</h2>
      {step === "phone" && (
        <form
          className="dd-stack"
          onSubmit={(e) => {
            e.preventDefault();
            send();
          }}
        >
          <p className="dd-muted">{t.loginNote}</p>
          <label className="dd-field">
            <span>{t.phone}</span>
            <div className="dd-phone">
              <b>+91</b>
              <input
                className="dd-input"
                inputMode="numeric"
                autoComplete="tel-national"
                maxLength={10}
                value={phone}
                onChange={(e) => setPhone(e.target.value.replace(/\D/g, ""))}
                placeholder="98XXXXXXXX"
                required
              />
            </div>
          </label>
          <button className="dd-btn wide" disabled={busy || phone.length !== 10}>
            {t.sendCode}
          </button>
        </form>
      )}
      {step === "code" && (
        <form
          className="dd-stack"
          onSubmit={(e) => {
            e.preventDefault();
            verify();
          }}
        >
          <p className="dd-muted">
            {t.codeSentTo} +91 {phone} ·{" "}
            <button type="button" className="dd-linkbtn" onClick={() => setStep("phone")}>
              {t.change}
            </button>
          </p>
          {devCode && (
            <p className="dd-note">
              {t.testCode}: <b>{devCode}</b>
            </p>
          )}
          <label className="dd-field">
            <span>{t.code}</span>
            <input
              className="dd-input dd-otp"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
              autoFocus
              required
            />
          </label>
          <button className="dd-btn wide" disabled={busy || code.length !== 6}>
            {t.verify}
          </button>
          <p className="dd-muted">
            {wait > 0 ? (
              `${t.resendIn} ${wait}s`
            ) : (
              <button type="button" className="dd-linkbtn" onClick={send} disabled={busy}>
                {t.resend}
              </button>
            )}
          </p>
        </form>
      )}
      {step === "name" && (
        <form
          className="dd-stack"
          onSubmit={(e) => {
            e.preventDefault();
            saveName();
          }}
        >
          <label className="dd-field">
            <span>{t.yourName}</span>
            <input className="dd-input" value={name} onChange={(e) => setName(e.target.value)} autoFocus required />
          </label>
          <button className="dd-btn wide" disabled={busy || !name.trim()}>
            {t.saveName}
          </button>
        </form>
      )}
      {error && <p className="dd-error">{error}</p>}
    </div>
  );
}
