"use client";

import { useEffect, useState } from "react";
import { fetchMe, safeNext } from "../_lib/client";
import { withLang } from "../_lib/text";
import { Login } from "./Login";

export function LoginPage({
  lang,
  next,
  initial,
}: {
  lang: string;
  next: string | null;
  /** Email and code from the login email's button. */
  initial?: { email: string; code: string };
}) {
  const target = safeNext(next, withLang("/user/bookings", lang));
  const [checked, setChecked] = useState(false);

  useEffect(() => {
    // Keep the code out of the address bar and history.
    if (initial) {
      const url = new URL(location.href);
      url.searchParams.delete("email");
      url.searchParams.delete("code");
      history.replaceState(null, "", url);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    fetchMe()
      .then((me) => (me ? location.replace(target) : setChecked(true)))
      .catch(() => setChecked(true));
  }, [target]);

  return (
    <div className="dd-narrow">
      <div className="dd-card">{checked && <Login lang={lang} next={target} initial={initial} onDone={() => location.replace(target)} />}</div>
    </div>
  );
}
