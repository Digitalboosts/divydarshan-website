import type { Metadata } from "next";
import { COMPANY } from "../_lib/company";
import { langOf, sitePath, withLang } from "../_lib/text";
import { ContactCard } from "../_ui/Legal";
import { Shell } from "../_ui/Shell";
import { aboutText } from "./text";

// About Divy Darshan, in every language (?lang=, or /hi/about-us etc., see next.config.mjs).

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const t = aboutText(langOf((await searchParams).lang));
  return { title: `${t.eyebrow} · ${COMPANY.name}`, description: t.lead };
}

const ICONS = ["🛕", "🪔", "🎁", "🌅"];

export default async function Page({ searchParams }: Props) {
  const lang = langOf((await searchParams).lang);
  const t = aboutText(lang);
  return (
    <Shell lang={lang}>
      <div className="ab">
        <section className="ab-hero">
          <img className="ab-mark" src="/icon-192.png" alt="" width={72} height={72} />
          <span className="dv-eyebrow">{t.eyebrow}</span>
          <h1>{t.title}</h1>
          <p className="dv-lead">{t.lead}</p>
        </section>

        <section className="dv-sec">
          <h2>{t.whatTitle}</h2>
          <div className="dv-grid">
            {t.what.map(([title, text], i) => (
              <div className="dv-card" key={title}>
                <span className="dv-icon" aria-hidden="true">
                  {ICONS[i]}
                </span>
                <b>{title}</b>
                <p>{text}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="ab-promise">
          <h2>{t.promiseTitle}</h2>
          <ul className="dv-points">
            {t.promises.map((p) => (
              <li key={p}>{p}</li>
            ))}
          </ul>
          <div className="ab-actions">
            <a className="ab-btn" href={sitePath("/puja", lang)}>
              {t.bookPuja}
            </a>
            <a className="ab-btn ghost" href={sitePath("/bhet", lang)}>
              {t.bhet}
            </a>
            <a className="ab-btn ghost" href={withLang("/daily-darshan", lang)}>
              {t.darshan}
            </a>
          </div>
        </section>

        <ContactCard lang={lang} />
      </div>
    </Shell>
  );
}
