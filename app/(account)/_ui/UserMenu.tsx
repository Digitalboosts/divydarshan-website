"use client";

import { useEffect, useState } from "react";
import { fetchMe, logout, syncHeaderUser, type Me } from "../_lib/client";
import { textFor } from "../_lib/text";

/** "My bookings · Logout" or "Login" in the header. Also keeps the site's header in step. */
export function UserMenu({ lang, bookings, login }: { lang: string; bookings: string; login: string }) {
  const t = textFor(lang);
  const [me, setMe] = useState<Me | null | undefined>(undefined);

  useEffect(() => {
    const load = () =>
      fetchMe()
        .then((user) => {
          setMe(user);
          void syncHeaderUser(user);
        })
        .catch(() => setMe(null));
    load();
    window.addEventListener("dd-login", load);
    return () => window.removeEventListener("dd-login", load);
  }, []);

  if (me === undefined) return <div className="dd-user" />;
  if (!me) {
    return (
      <div className="dd-user">
        <a href={login}>{t.login}</a>
      </div>
    );
  }
  return (
    <div className="dd-user">
      <a href={bookings}>{t.myBookings}</a>
      <button
        className="dd-linkbtn"
        onClick={async () => {
          await logout();
          location.href = lang === "en" ? "/" : `/${lang}`;
        }}
      >
        {t.logout}
      </button>
    </div>
  );
}
