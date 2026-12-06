import { navFor, sitePath, textFor, withLang } from "../_lib/text";
import { SiteHeader } from "./SiteHeader";

export type Tab = "home" | "puja" | "darshan" | "bhet" | "bookings";

/**
 * Header (the site's own, see SiteHeader) and footer of the account pages, and on phones the same
 * bottom tab bar as the site's pages: Home · Puja · Darshan · Bhet · Bookings.
 */
export function Shell({ lang, active, children }: { lang: string; active?: Tab; children: React.ReactNode }) {
  const t = textFor(lang);
  const nav = navFor(lang);
  const bookings = withLang("/user/bookings", lang);
  const darshan = withLang("/daily-darshan", lang);
  // Icons from public/assets/tabs: <icon>.svg, or when active <icon>-active.svg with the
  // orange <icon>-active-accent.svg on top (the same as the site's own bottom bar).
  const tabs: { key: Tab; href: string; label: string; icon: string }[] = [
    { key: "home", href: sitePath("/", lang), label: nav.home, icon: "home" },
    { key: "puja", href: sitePath("/puja", lang), label: nav.puja, icon: "puja" },
    { key: "darshan", href: darshan, label: nav.darshan, icon: "darshan-fill" },
    { key: "bhet", href: sitePath("/bhet", lang), label: nav.bhet, icon: "pot" },
    { key: "bookings", href: bookings, label: nav.bookings, icon: "bookings" },
  ];
  const glyph = (icon: string, extra = "") => (
    <span className={"glyph" + extra} aria-hidden="true" style={{ ["--glyph" as string]: `url(/assets/tabs/${icon}.svg?v=2)` }} />
  );
  const current = (key: Tab) => (key === active ? "page" : undefined);
  return (
    <div className="dd-has-tabs">
      <SiteHeader lang={lang} active={active === "darshan" || active === "bookings" ? active : undefined} />
      <main className="dd-main">{children}</main>
      <footer className="dd-foot">
        © {new Date().getFullYear()} Divy Darshan · <a href={sitePath("/", lang)}>{t.home}</a>
      </footer>
      <nav className="dd-tabbar" aria-label="Main">
        {tabs.map((tab) => {
          const on = tab.key === active && tab.key !== "darshan";
          return (
            <a key={tab.key} href={tab.href} className={tab.key === "darshan" ? "special" : undefined} aria-current={current(tab.key)}>
              {on ? (
                <span className="glyphs">
                  {glyph(tab.icon + "-active")}
                  {glyph(tab.icon + "-active-accent", " accent")}
                </span>
              ) : (
                glyph(tab.icon)
              )}
              <span className="label">{tab.label}</span>
            </a>
          );
        })}
      </nav>
    </div>
  );
}
