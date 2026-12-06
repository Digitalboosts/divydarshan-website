import { textFor, withLang } from "../_lib/text";

export function Tabs({ lang, on }: { lang: string; on: "bookings" | "addresses" }) {
  const t = textFor(lang);
  return (
    <nav className="dd-tabs">
      <a className={on === "bookings" ? "on" : ""} href={withLang("/user/bookings", lang)}>
        {t.myBookings}
      </a>
      <a className={on === "addresses" ? "on" : ""} href={withLang("/user/addresses", lang)}>
        {t.addresses}
      </a>
    </nav>
  );
}
