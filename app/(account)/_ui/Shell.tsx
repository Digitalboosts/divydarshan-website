import { sitePath, textFor, withLang } from "../_lib/text";
import { UserMenu } from "./UserMenu";

/** Header and footer of the account pages, linking back to the site. */
export function Shell({ lang, children }: { lang: string; children: React.ReactNode }) {
  const t = textFor(lang);
  return (
    <>
      <header className="dd-top">
        <div className="dd-top-in">
          <a className="dd-logo" href={sitePath("/", lang)} aria-label="Divy Darshan">
            <img src="/assets/brand/divy-darshan-logo.webp" alt="Divy Darshan" />
          </a>
          <nav className="dd-nav">
            <a href={sitePath("/", lang)}>{t.home}</a>
            <a href={sitePath("/puja", lang)}>{t.puja}</a>
            <a href={sitePath("/bhet", lang)}>{t.bhet}</a>
          </nav>
          <UserMenu lang={lang} bookings={withLang("/user/bookings", lang)} login={withLang("/user/login", lang)} />
        </div>
      </header>
      <main className="dd-main">{children}</main>
      <footer className="dd-foot">
        © {new Date().getFullYear()} Divy Darshan · <a href={sitePath("/", lang)}>{t.home}</a>
      </footer>
    </>
  );
}
