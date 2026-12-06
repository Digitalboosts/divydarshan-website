"use client";

import { useEffect, useState } from "react";
import { fetchMe, logout, type Me } from "../../_lib/client";
import { Login } from "../../_ui/Login";

const NAV = [
  { href: "/admin", label: "Dashboard" },
  { href: "/admin/pujas", label: "Pujas" },
  { href: "/admin/dates", label: "Puja dates" },
  { href: "/admin/bhet", label: "Bhet offerings" },
  { href: "/admin/orders", label: "Orders" },
];

/** Admin layout: only for users with the admin role (ADMIN_PHONES). */
export function AdminShell({ children }: { children: React.ReactNode }) {
  const [me, setMe] = useState<Me | null | undefined>(undefined);
  const [path, setPath] = useState("");
  useEffect(() => {
    setPath(location.pathname);
    fetchMe()
      .then(setMe)
      .catch(() => setMe(null));
  }, []);

  if (me === undefined) return null;
  if (!me) {
    return (
      <main className="dd-main">
        <div className="dd-narrow">
          <div className="dd-card">
            <Login lang="en" title="Admin login" onDone={setMe} />
          </div>
        </div>
      </main>
    );
  }
  if (me.role !== "admin") {
    return (
      <main className="dd-main">
        <div className="dd-narrow dd-card dd-empty">
          <p>This account ({me.phone}) is not an admin.</p>
          <button className="dd-btn ghost small" onClick={() => logout().then(() => setMe(null))}>
            Logout
          </button>
        </div>
      </main>
    );
  }
  const active = (href: string) => (href === "/admin" ? path === "/admin" : path.startsWith(href));
  return (
    <div className="ad">
      <header className="ad-top">
        <a className="dd-logo" href="/admin">
          <img src="/assets/brand/divy-darshan-logo.webp" alt="Divy Darshan" />
        </a>
        <b className="ad-tag">Admin</b>
        <span className="ad-user">
          {me.name ?? me.phone} ·{" "}
          <a href="/" target="_blank" rel="noreferrer">
            View site
          </a>{" "}
          ·{" "}
          <button className="dd-linkbtn" onClick={() => logout().then(() => (location.href = "/admin"))}>
            Logout
          </button>
        </span>
      </header>
      <div className="ad-body">
        <nav className="ad-nav">
          {NAV.map((n) => (
            <a key={n.href} href={n.href} className={active(n.href) ? "on" : ""}>
              {n.label}
            </a>
          ))}
        </nav>
        <main className="ad-main">{children}</main>
      </div>
    </div>
  );
}
