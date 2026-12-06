"use client";

import { useEffect, useState } from "react";
import { fetchMe, type Me } from "../_lib/client";
import { Login } from "./Login";

/** Renders children(me) for a logged-in user, else the login form. */
export function LoggedIn({ lang, children }: { lang: string; children: (me: Me) => React.ReactNode }) {
  const [me, setMe] = useState<Me | null | undefined>(undefined);
  useEffect(() => {
    fetchMe()
      .then(setMe)
      .catch(() => setMe(null));
  }, []);
  if (me === undefined) return null;
  if (!me) {
    return (
      <div className="dd-narrow">
        <div className="dd-card">
          <Login lang={lang} onDone={setMe} />
        </div>
      </div>
    );
  }
  return <>{children(me)}</>;
}
