"use client";

import { useEffect, useRef, useState } from "react";
import { fetchMe, logout, syncHeaderUser, type Me } from "../_lib/client";
import { navFor, sitePath, withLang } from "../_lib/text";

// The site's header, the same as on the home page and the other saved pages (sizes, colours
// and behaviour copied from them): logo, Puja · Bhet · Daily Darshan · My Bookings, Login
// and the language menu; on phones the menu button, logo and language, with the same
// slide-in menu (welcome card, language, "Explore" tiles).

const LANGUAGES = [
  { code: "en", short: "En", name: "English", english: "" },
  { code: "hi", short: "हि", name: "हिंदी", english: "Hindi" },
  { code: "bn", short: "বা", name: "বাংলা", english: "Bengali" },
  { code: "mr", short: "म", name: "मराठी", english: "Marathi" },
  { code: "ta", short: "த", name: "தமிழ்", english: "Tamil" },
  { code: "te", short: "తె", name: "తెలుగు", english: "Telugu" },
  { code: "kn", short: "ಕ", name: "ಕನ್ನಡ", english: "Kannada" },
  { code: "ml", short: "മ", name: "മലയാളം", english: "Malayalam" },
  { code: "gu", short: "ગુ", name: "ગુજરાતી", english: "Gujarati" },
];

type DrawerText = { welcome: string; loginHint: string; language: string; explore: string; close: string; login: string; logout: string; help: string };
const DRAWER: Record<string, DrawerText> = {
  en: { welcome: "Welcome to Divy Darshan", loginHint: "Login to see your orders and addresses", language: "Language", explore: "Explore", close: "Close", login: "Login", logout: "Logout", help: "Help" },
  hi: { welcome: "दिव्य दर्शन में आपका स्वागत है", loginHint: "अपने ऑर्डर और पते देखने के लिए लॉगिन करें", language: "भाषा", explore: "खोजें", close: "बंद करें", login: "लॉगिन", logout: "लॉगआउट", help: "सहायता" },
  bn: { welcome: "দিব্য দর্শনে আপনাকে স্বাগতম", loginHint: "আপনার অর্ডার ও ঠিকানা দেখতে লগইন করুন", language: "ভাষা", explore: "অন্বেষণ করুন", close: "বন্ধ করুন", login: "লগইন", logout: "লগআউট", help: "সহায়তা" },
  gu: { welcome: "દિવ્ય દર્શનમાં તમારું સ્વાગત છે", loginHint: "તમારા ઓર્ડર અને સરનામાં જોવા માટે લોગિન કરો", language: "ભાષા", explore: "શોધો", close: "બંધ કરો", login: "લોગિન", logout: "લોગઆઉટ", help: "મદદ" },
  kn: { welcome: "ದಿವ್ಯ ದರ್ಶನಕ್ಕೆ ಸ್ವಾಗತ", loginHint: "ನಿಮ್ಮ ಆರ್ಡರ್‌ಗಳು ಮತ್ತು ವಿಳಾಸಗಳನ್ನು ನೋಡಲು ಲಾಗಿನ್ ಮಾಡಿ", language: "ಭಾಷೆ", explore: "ಅನ್ವೇಷಿಸಿ", close: "ಮುಚ್ಚಿ", login: "ಲಾಗಿನ್", logout: "ಲಾಗ್ ಔಟ್", help: "ಸಹಾಯ" },
  ml: { welcome: "ദിവ്യ ദർശനിലേക്ക് സ്വാഗതം", loginHint: "നിങ്ങളുടെ ഓർഡറുകളും വിലാസങ്ങളും കാണാൻ ലോഗിൻ ചെയ്യൂ", language: "ഭാഷ", explore: "കണ്ടെത്തൂ", close: "അടയ്ക്കുക", login: "ലോഗിൻ", logout: "ലോഗ് ഔട്ട്", help: "സഹായം" },
  mr: { welcome: "दिव्य दर्शनमध्ये आपले स्वागत आहे", loginHint: "तुमच्या ऑर्डर आणि पत्ते पाहण्यासाठी लॉगिन करा", language: "भाषा", explore: "एक्सप्लोर करा", close: "बंद करा", login: "लॉगिन", logout: "लॉगआउट", help: "मदत" },
  ta: { welcome: "திவ்ய தர்ஷனுக்கு வரவேற்கிறோம்", loginHint: "உங்கள் ஆர்டர்கள் மற்றும் முகவரிகளைப் பார்க்க உள்நுழையவும்", language: "மொழி", explore: "ஆராயுங்கள்", close: "மூடு", login: "உள்நுழைவு", logout: "வெளியேறு", help: "உதவி" },
  te: { welcome: "దివ్య దర్శన్‌కు స్వాగతం", loginHint: "మీ ఆర్డర్లు మరియు చిరునామాలను చూడటానికి లాగిన్ చేయండి", language: "భాష", explore: "అన్వేషించండి", close: "మూసివేయండి", login: "లాగిన్", logout: "లాగ్ అవుట్", help: "సహాయం" },
};

/** Help: Divy Darshan's WhatsApp (the same number as CONTACT in divydarshan.js). */
const HELP_WHATSAPP = "https://wa.me/919341171960";

/** The same page in another language (account pages take it as ?lang=). */
function inLanguage(code: string) {
  const url = new URL(location.href);
  if (code === "en") url.searchParams.delete("lang");
  else url.searchParams.set("lang", code);
  return url.pathname + url.search + url.hash;
}

const Chevron = ({ up }: { up: boolean }) => (
  <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={up ? "m18 15-6-6-6 6" : "m6 9 6 6 6-6"} />
  </svg>
);

export function SiteHeader({ lang, active }: { lang: string; active?: "darshan" | "bookings" }) {
  const nav = navFor(lang);
  const d = DRAWER[lang] ?? DRAWER.en!;
  const current = LANGUAGES.find((l) => l.code === lang) ?? LANGUAGES[0]!;
  const bookings = withLang("/user/bookings", lang);
  const darshan = withLang("/daily-darshan", lang);
  const links = [
    { key: "puja", href: sitePath("/puja", lang), label: nav.puja, icon: "🪔" },
    { key: "bhet", href: sitePath("/bhet", lang), label: nav.bhet, icon: "🙏" },
    { key: "darshan", href: darshan, label: nav.dailyDarshan, icon: "🛕" },
    { key: "bookings", href: bookings, label: nav.myBookings, icon: "📋" },
  ];

  const [me, setMe] = useState<Me | null | undefined>(undefined);
  const [langOpen, setLangOpen] = useState(false);
  const [userOpen, setUserOpen] = useState(false);
  const [drawer, setDrawer] = useState(false);
  const [sheet, setSheet] = useState(false);
  const langBox = useRef<HTMLDivElement>(null);
  const userBox = useRef<HTMLDivElement>(null);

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

  // Close the dropdowns on a click elsewhere or Escape.
  useEffect(() => {
    if (!langOpen && !userOpen) return;
    const onDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (!langBox.current?.contains(target)) setLangOpen(false);
      if (!userBox.current?.contains(target)) setUserOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setLangOpen(false);
        setUserOpen(false);
      }
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [langOpen, userOpen]);

  // The slide-in menu: no page scrolling behind it; Escape closes it.
  useEffect(() => {
    if (!drawer) return;
    const before = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") (sheet ? setSheet(false) : setDrawer(false));
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = before;
      document.removeEventListener("keydown", onKey);
    };
  }, [drawer, sheet]);

  const loginHref = () => {
    const here = typeof location === "undefined" ? "" : location.pathname + location.search;
    const url = withLang("/user/login", lang);
    return here && !here.startsWith("/user/login") ? url + (url.includes("?") ? "&" : "?") + "next=" + encodeURIComponent(here) : url;
  };
  const signOut = async () => {
    await logout();
    location.href = sitePath("/", lang);
  };
  const initial = (me?.name || me?.email || "?").trim().charAt(0).toUpperCase();

  const languageList = (onPick?: () => void) =>
    LANGUAGES.map((l) => (
      <a
        key={l.code}
        href="#"
        className="dh-langitem"
        aria-current={l.code === lang ? "true" : undefined}
        onClick={(e) => {
          e.preventDefault();
          onPick?.();
          if (l.code !== lang) location.href = inLanguage(l.code);
        }}
      >
        <span>{l.name}</span>
        {l.english && <small>{l.english}</small>}
      </a>
    ));

  return (
    <>
      <header className="dh">
        <div className="dh-left">
          <button type="button" className="dh-burger" aria-label="Menu" aria-expanded={drawer} onClick={() => setDrawer(true)}>
            <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" aria-hidden="true">
              <path d="M4 6h16M4 12h16M4 18h16" />
            </svg>
          </button>
        </div>
        <a className="dh-logo" href={sitePath("/", lang)}>
          <img src="/assets/brand/divy-darshan-logo.webp" alt="Divy Darshan" width={188} height={40} />
        </a>
        <nav className="dh-nav">
          {links.map((l) => (
            <a key={l.key} href={l.href} aria-current={l.key === active ? "page" : undefined}>
              {l.label}
              <span aria-hidden="true" />
            </a>
          ))}
        </nav>
        <div className="dh-right">
          <div className="dh-account" ref={userBox}>
            {me === undefined ? null : me ? (
              <>
                <button type="button" className="dh-me" aria-expanded={userOpen} onClick={() => setUserOpen(!userOpen)}>
                  <img src="/assets/home/fallbackAvatar.png" alt="" />
                  <span>{me.name || me.email}</span>
                </button>
                {userOpen && (
                  <div className="dh-menu dh-usermenu">
                    <div className="dh-who">
                      <b>{me.name}</b>
                      <small>{me.email}</small>
                    </div>
                    <a className="dh-langitem" href={bookings}>
                      <span>{nav.myBookings}</span>
                    </a>
                    <button type="button" className="dh-langitem" onClick={signOut}>
                      <span>{d.logout}</span>
                    </button>
                  </div>
                )}
              </>
            ) : (
              <a className="dh-login" href={withLang("/user/login", lang)} onClick={(e) => (e.currentTarget.href = loginHref())}>
                {d.login}
              </a>
            )}
          </div>
          <div className="dh-langbox" ref={langBox}>
            <button type="button" className="dh-lang" aria-expanded={langOpen} aria-label={d.language} onClick={() => setLangOpen(!langOpen)}>
              {current.short}
              <Chevron up={langOpen} />
            </button>
            {langOpen && <div className="dh-menu">{languageList(() => setLangOpen(false))}</div>}
          </div>
        </div>
      </header>

      {drawer && (
        <div className="dh-drawer" role="dialog" aria-modal="true" aria-label="Menu">
          <div className="dh-drawer-top">
            <button type="button" className="dh-close" aria-label={d.close} onClick={() => setDrawer(false)}>
              <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" aria-hidden="true">
                <path d="M18 6 6 18M6 6l12 12" />
              </svg>
            </button>
          </div>
          <div className="dh-drawer-body">
            <div className="dh-welcome">
              <img className="dh-blossom" src="/assets/drawer/profile-blossom.webp" alt="" />
              <div className="dh-welcome-row">
                <span className="dh-face">{me ? initial : <img src="/assets/home/fallbackAvatar.png" alt="" />}</span>
                <div>
                  <p className="dh-welcome-title">{me ? me.name || d.welcome : d.welcome}</p>
                  <p className="dh-welcome-sub">{me ? me.email : d.loginHint}</p>
                </div>
              </div>
              {me ? (
                <a className="dh-welcome-btn" href={bookings}>
                  {nav.myBookings}
                </a>
              ) : (
                <a className="dh-welcome-btn" href={withLang("/user/login", lang)} onClick={(e) => (e.currentTarget.href = loginHref())}>
                  {d.login}
                </a>
              )}
            </div>

            <div className="dh-rows">
              <button type="button" className="dh-row" aria-haspopup="dialog" onClick={() => setSheet(true)}>
                <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="m5 8 6 6M4 14l6-6 2-3M2 5h12M7 2h1M22 22l-5-10-5 10M14 18h6" />
                </svg>
                <span className="dh-row-label">{d.language}</span>
                <span className="dh-pill">{current.short}</span>
              </button>
              <a className="dh-row" href={HELP_WHATSAPP} target="_blank" rel="noopener noreferrer">
                <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z" />
                </svg>
                <span className="dh-row-label">{d.help}</span>
              </a>
              {me && (
                <button type="button" className="dh-row" onClick={signOut}>
                  <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9" />
                  </svg>
                  <span className="dh-row-label">{d.logout}</span>
                </button>
              )}
            </div>

            <section>
              <h2 className="dh-explore">{d.explore}</h2>
              <div className="dh-tiles">
                {links.map((l) => (
                  <a key={l.key} href={l.href} className="dh-tile">
                    <span aria-hidden="true">{l.icon}</span>
                    <span>{l.label}</span>
                  </a>
                ))}
              </div>
            </section>
          </div>

          {sheet && (
            <div className="dh-sheet-back" onClick={() => setSheet(false)}>
              <div className="dh-sheet" role="dialog" aria-label={d.language} onClick={(e) => e.stopPropagation()}>
                <p className="dh-sheet-title">{d.language}</p>
                {languageList(() => setSheet(false))}
              </div>
            </div>
          )}
        </div>
      )}
    </>
  );
}
