import { COMPANY, POLICY_DATE } from "../_lib/company";
import { legalFor } from "../_lib/legal";
import { Shell } from "./Shell";

export type Section = { id: string; title: string; body: React.ReactNode };

/** Office address, email, phone and WhatsApp in a card. */
export function ContactCard({ lang, title }: { lang: string; title?: string }) {
  const t = legalFor(lang);
  return (
    <section className="lg-contact" aria-label={title ?? t.contact}>
      <h2>{title ?? t.contact}</h2>
      <dl>
        <div>
          <dt>{t.office}</dt>
          <dd>
            <b>{COMPANY.name}</b>
            {COMPANY.address.map((line) => (
              <span key={line}>{line}</span>
            ))}
          </dd>
        </div>
        <div>
          <dt>{t.write}</dt>
          <dd>
            <a href={`mailto:${COMPANY.email}`}>{COMPANY.email}</a>
          </dd>
        </div>
        <div>
          <dt>{t.call}</dt>
          <dd>
            <a href={`tel:${COMPANY.tel}`}>{COMPANY.phone}</a>
          </dd>
        </div>
        <div>
          <dt>{t.whatsapp}</dt>
          <dd>
            <a href={COMPANY.whatsapp} target="_blank" rel="noopener noreferrer">
              {COMPANY.phone}
            </a>
          </dd>
        </div>
      </dl>
    </section>
  );
}

/** A policy page (in English): title, date, contents and numbered sections, then the contact card. */
export function LegalDoc({ lang, title, intro, sections, top }: { lang: string; title: string; intro: React.ReactNode; sections: Section[]; top?: React.ReactNode }) {
  const t = legalFor(lang);
  return (
    <Shell lang={lang}>
      <article className="lg">
        <header className="lg-head">
          <h1>{title}</h1>
          <p className="lg-date">
            {t.updated}: {POLICY_DATE}
          </p>
          {t.englishOnly && (
            <p className="lg-note" lang={lang}>
              {t.englishOnly}
            </p>
          )}
          <div className="lg-intro">{intro}</div>
        </header>
        {top}
        <nav className="lg-toc" aria-label={t.contents}>
          <b>{t.contents}</b>
          <ol>
            {sections.map((s) => (
              <li key={s.id}>
                <a href={`#${s.id}`}>{s.title}</a>
              </li>
            ))}
          </ol>
        </nav>
        <div className="lg-body">
          {sections.map((s, i) => (
            <section key={s.id} id={s.id}>
              <h2>
                <span>{i + 1}.</span> {s.title}
              </h2>
              {s.body}
            </section>
          ))}
        </div>
        <ContactCard lang={lang} />
      </article>
    </Shell>
  );
}
