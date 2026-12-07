import type { Metadata } from "next";
import { env } from "@/lib/env";
import { langOf, withLang } from "../_lib/text";
import { Shell } from "../_ui/Shell";
import { darshanText, type DarshanText } from "./text";

// Daily Darshan: the WhatsApp community where temple photos are shared every day.
// In every language (?lang=, or /hi/daily-darshan etc., see next.config.mjs). The "Join"
// buttons go to /daily-darshan/join, which opens WHATSAPP_COMMUNITY_URL.

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const t = darshanText(langOf((await searchParams).lang));
  return { title: `${t.navFull} · Divy Darshan`, description: t.subtitle };
}

// Temple photos in the phone and on the page (replace with your own daily photos any time).
const PHOTOS = ["/assets/home/marquee/3img.webp", "/assets/home/marquee/7img.webp", "/assets/home/marquee/5img.webp"];
const BENEFIT_ICONS = ["🌅", "📅", "🪔", "🕊️"];

function WhatsAppIcon() {
  return (
    <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="currentColor">
      <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38a9.9 9.9 0 0 0 4.74 1.21h.01c5.46 0 9.91-4.45 9.91-9.91A9.85 9.85 0 0 0 12.04 2Zm5.8 14.12c-.24.68-1.42 1.3-1.95 1.34-.5.05-.97.23-3.27-.68-2.77-1.09-4.52-3.94-4.66-4.12-.13-.18-1.1-1.47-1.1-2.8 0-1.33.7-1.99.95-2.26.24-.27.53-.34.71-.34l.51.01c.16 0 .39-.06.6.46.24.56.8 1.94.87 2.08.07.14.12.3.02.48-.09.18-.14.3-.27.46-.14.16-.29.36-.41.48-.14.14-.28.29-.12.56.16.27.71 1.17 1.52 1.9 1.05.93 1.93 1.22 2.2 1.36.27.14.43.11.59-.07.16-.18.68-.79.86-1.06.18-.27.36-.23.6-.14.25.09 1.57.74 1.84.88.27.14.45.2.52.32.07.11.07.66-.17 1.33Z" />
    </svg>
  );
}

function Phone({ t }: { t: DarshanText }) {
  return (
    <div className="dv-phone" aria-hidden="true">
      <div className="dv-screen">
        <div className="dv-wa-top">
          <span className="dv-wa-avatar">🛕</span>
          <div>
            <b>{t.group}</b>
            <small>{t.groupSub}</small>
          </div>
        </div>
        <div className="dv-chat">
          <figure className="dv-msg">
            <img src={PHOTOS[0]} alt="" loading="eager" />
            <figcaption>
              {t.cap1}
              <time>6:15</time>
            </figcaption>
          </figure>
          <figure className="dv-msg">
            <img src={PHOTOS[1]} alt="" loading="lazy" />
            <figcaption>
              {t.cap2}
              <time>19:05</time>
            </figcaption>
          </figure>
        </div>
      </div>
    </div>
  );
}

export default async function Page({ searchParams }: Props) {
  const lang = langOf((await searchParams).lang);
  const t = darshanText(lang);
  const join = withLang("/daily-darshan/join", lang);
  const ready = !!env.whatsappCommunityUrl();
  const joinButton = (
    <a className="dv-join" href={join} target={ready ? "_blank" : undefined} rel="noopener noreferrer">
      <WhatsAppIcon />
      {t.join}
    </a>
  );

  return (
    <Shell lang={lang} active="darshan">
      <div className="dv">
        <section className="dv-hero">
          <div className="dv-hero-text">
            <span className="dv-eyebrow">{t.eyebrow}</span>
            <h1>{t.title}</h1>
            <p className="dv-lead">{t.subtitle}</p>
            <ul className="dv-points">
              {t.points.map((p) => (
                <li key={p}>{p}</li>
              ))}
            </ul>
            <div className="dv-actions" id="join">
              {joinButton}
              <a className="dv-ghost" href="#how">
                {t.learn}
              </a>
            </div>
            <p className="dv-note">{ready ? t.note : t.soon}</p>
          </div>
          <Phone t={t} />
        </section>

        <section className="dv-sec" id="how">
          <h2>{t.howTitle}</h2>
          <ol className="dv-steps">
            {t.steps.map(([title, text], i) => (
              <li key={title}>
                <span className="dv-num">{i + 1}</span>
                <b>{title}</b>
                <p>{text}</p>
              </li>
            ))}
          </ol>
        </section>

        <section className="dv-sec">
          <h2>{t.getTitle}</h2>
          <div className="dv-grid">
            {t.benefits.map(([title, text], i) => (
              <div className="dv-card" key={title}>
                <span className="dv-icon" aria-hidden="true">
                  {BENEFIT_ICONS[i]}
                </span>
                <b>{title}</b>
                <p>{text}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="dv-cta">
          <img src={PHOTOS[2]} alt="" loading="lazy" />
          <div>
            <h2>{t.ctaTitle}</h2>
            <p>{t.ctaText}</p>
            {joinButton}
          </div>
        </section>

        <section className="dv-sec">
          <h2>{t.faqTitle}</h2>
          <div className="dv-faq">
            {t.faqs.map(([q, a]) => (
              <details key={q}>
                <summary>{q}</summary>
                <p>{a}</p>
              </details>
            ))}
          </div>
        </section>
      </div>
    </Shell>
  );
}
