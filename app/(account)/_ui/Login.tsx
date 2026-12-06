"use client";

import { useEffect, useState } from "react";
import { api, syncHeaderUser, type Me } from "../_lib/client";
import { textFor } from "../_lib/text";

/**
 * Email → 6-digit code (by email) → (first time) name. Calls onDone with the logged-in user.
 * `initial` is the email and code from the email's "Log in" button: they are filled in.
 */
export function Login({
  lang,
  onDone,
  title,
  next,
  initial,
}: {
  lang: string;
  onDone: (me: Me) => void;
  title?: string;
  /** Where the email's "Log in" button goes after logging in. */
  next?: string;
  initial?: { email: string; code: string };
}) {
  const t = textFor(lang);
  const [step, setStep] = useState<"email" | "code" | "name">(initial ? "code" : "email");
  const [email, setEmail] = useState(initial?.email ?? "");
  const [code, setCode] = useState(initial?.code ?? "");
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
      const res = await api<{ devCode?: string }>("auth/otp/send", { body: { email: email.trim(), lang, next } });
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
      const { user, isNew } = await api<{ user: Me; isNew: boolean }>("auth/otp/verify", { body: { email: email.trim(), code } });
      if (!isNew) return finish(user);
      // Logged in, named from the email address: let them confirm or change the name.
      await syncHeaderUser(user);
      setUser(user);
      setName(user.name ?? "");
      setStep("name");
    });

  const saveName = () =>
    run(async () => {
      if (name.trim() === user!.name) return finish(user!);
      const { user: updated } = await api<{ user: Me }>("me", { method: "PATCH", body: { name: name.trim() } });
      await finish({ ...user!, ...updated });
    });

  return (
    <div className="dd-stack">
      <h2>{title ?? t.loginTitle}</h2>
      {step === "email" && (
        <form
          className="dd-stack"
          onSubmit={(e) => {
            e.preventDefault();
            send();
          }}
        >
          <p className="dd-muted">{t.loginNote}</p>
          <label className="dd-field">
            <span>{t.email}</span>
            <input
              className="dd-input"
              type="email"
              inputMode="email"
              autoComplete="email"
              maxLength={254}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@example.com"
              required
            />
          </label>
          <button className="dd-btn wide" disabled={busy || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim())}>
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
            {t.codeSentTo} <b>{email.trim()}</b> ·{" "}
            <button type="button" className="dd-linkbtn" onClick={() => setStep("email")}>
              {t.change}
            </button>
            <br />
            {t.checkSpam}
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
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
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
