"use client";

import { useEffect, useState } from "react";
import { fetchMe, safeNext } from "../_lib/client";
import { withLang } from "../_lib/text";
import { Login } from "./Login";

export function LoginPage({ lang, next }: { lang: string; next: string | null }) {
  const target = safeNext(next, withLang("/user/bookings", lang));
  const [checked, setChecked] = useState(false);

  useEffect(() => {
    fetchMe()
      .then((me) => (me ? location.replace(target) : setChecked(true)))
      .catch(() => setChecked(true));
  }, [target]);

  return (
    <div className="dd-narrow">
      <div className="dd-card">{checked && <Login lang={lang} onDone={() => location.replace(target)} />}</div>
    </div>
  );
}
