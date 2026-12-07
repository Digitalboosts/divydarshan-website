import { readdir, readFile } from "node:fs/promises";
import path from "node:path";

// Every page of the site: site/<path>.html is served at /<path>, site/index.html at /.
// The HTML is the original markup (the asset folder moved from /_next/static/immutable
// to /_site/static/immutable, and the theme tags below are added to <head>), so the
// page keeps working and its own JS bundle hydrates it.
const SITE_DIR = path.join(process.cwd(), "site");

// Divy Darshan theme: fonts, public/assets/theme/divydarshan.css and divydarshan.js, added at the end of
// every page's <head> so they load after (and override) the site's own stylesheets.
// Bump THEME_VERSION after editing either file so browsers fetch the new one.
const THEME_VERSION = "41";
const THEME_TAGS = [
  '<link rel="preconnect" href="https://fonts.googleapis.com"/>',
  '<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin=""/>',
  '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Laila:wght@500;600;700&amp;family=Mukta:wght@400;500;600;700&amp;display=swap"/>',
  `<link rel="stylesheet" href="/assets/theme/divydarshan.css?v=${THEME_VERSION}"/>`,
  `<script src="/assets/theme/divydarshan.js?v=${THEME_VERSION}" defer=""></script>`,
].join("");

// The pages were saved from another site, so their canonical / hreflang / og:url tags and
// some links carry that site's address. Point them at this site instead: SITE_URL
// (e.g. https://divydarshan.in), else Vercel's production domain, else relative links.
const SITE_URL = (
  process.env.SITE_URL ||
  (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "")
).replace(/\/+$/, "");
const OLD_ORIGIN = /https:\/\/(?:www\.)?utsavapp\.in(\/\/?)?/g;

const fixUrls = (text) => text.replace(OLD_ORIGIN, (_m, slash) => (slash ? `${SITE_URL}/` : SITE_URL || "/"));

// The React Server Components payload (self.__next_f.push([1, "..."]) scripts) has text
// rows of the form `<id>:T<hex byte length>,<text>`. Changing a link inside one changes its
// length, so the payload is joined, rewritten row by row with fresh lengths, and put back as
// one push. Without this React stops with "Connection closed".
const PUSH = /self\.__next_f\.push\(\[1,\s*("(?:[^"\\]|\\.)*")\]\)/g;
const T_ROW = /([0-9a-zA-Z]*):T([0-9a-f]+),/y;

function utf8Length(text) {
  return Buffer.byteLength(text, "utf8");
}

function rewritePayload(payload) {
  let out = "";
  let i = 0;
  while (i < payload.length) {
    T_ROW.lastIndex = i;
    const row = T_ROW.exec(payload);
    if (row) {
      const bytes = parseInt(row[2], 16);
      const start = i + row[0].length;
      let end = start;
      for (let read = 0; read < bytes; ) {
        const cp = payload.codePointAt(end);
        read += cp < 0x80 ? 1 : cp < 0x800 ? 2 : cp < 0x10000 ? 3 : 4;
        end += cp > 0xffff ? 2 : 1;
      }
      const text = fixUrls(payload.slice(start, end));
      out += `${row[1]}:T${utf8Length(text).toString(16)},${text}`;
      i = end;
    } else {
      const nl = payload.indexOf("\n", i);
      const end = nl === -1 ? payload.length : nl + 1;
      out += fixUrls(payload.slice(i, end));
      i = end;
    }
  }
  return out;
}

const scriptString = (text) =>
  JSON.stringify(text)
    .replace(/&/g, "\\u0026")
    .replace(/</g, "\\u003c")
    .replace(/>/g, "\\u003e")
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029");

function ownLinks(html) {
  const pushes = [...html.matchAll(PUSH)];
  if (pushes.length === 0) return fixUrls(html);
  const payload = rewritePayload(pushes.map((m) => JSON.parse(m[1])).join(""));
  let out = "";
  let last = 0;
  pushes.forEach((m, n) => {
    out += fixUrls(html.slice(last, m.index));
    out += n === 0 ? `self.__next_f.push([1,${scriptString(payload)}])` : "";
    last = m.index + m[0].length;
  });
  return out + fixUrls(html.slice(last));
}

// The pages' <head> (what search engines and link previews read) named the old site: its
// title, description and keywords, and its company in the structured data. Here they name
// Divy Darshan, in each language, and the structured data is Divy Darshan's own.
// (divydarshan.js fixes the same words on the page itself, after it has loaded.)
const BRAND = {
  en: "Divy Darshan",
  hi: "दिव्य दर्शन",
  mr: "दिव्य दर्शन",
  bn: "দিব্য দর্শন",
  gu: "દિવ્ય દર્શન",
  kn: "ದಿವ್ಯ ದರ್ಶನ",
  ml: "ദിവ്യ ദർശൻ",
  ta: "திவ்ய தர்ஷன்",
  te: "దివ్య దర్శన్",
};
// After the word: a separator, the end, or (in the Indian languages) a case ending or
// postposition, so the same word meaning "festival" in a sentence is left alone.
const AFTER = String.raw`(?=\s*[:|–\-]|\s*$)`;
// A comma only right at the start (keywords "Utsav, online puja, …"): elsewhere in a list
// the word can be "festival".
const AT_START = (word) => new RegExp(`^${word}(?=,)`);
const HEAD_RULES = [
  [/\bUtsav,\s*Utsavapp\b/g, "Divy Darshan"],
  [/\butsav app\b/gi, "Divy Darshan"],
  [/\b(?:the )?Utsav(?:app| App)?\b/g, "Divy Darshan"],
  [AT_START("उत्सव"), "दिव्य दर्शन"],
  [/उत्सव(?= \(ऐप\)|\.\.\.$|…$)/g, "दिव्य दर्शन"],
  [new RegExp(String.raw`^उत्सव(?=\sपूजा)|उत्सव(?=\sपूजा$|\sके साथ|\sऐप|\sApp|\sअ‍ॅप|\sॲप|सोबत|मध्ये)|उत्सव` + AFTER, "g"), "दिव्य दर्शन"],
  [AT_START("উৎসব"), "দিব্য দর্শন"],
  [/উৎসবঅ্যাপ/g, "দিব্য দর্শন"],
  [new RegExp(String.raw`উৎসব(ের|এর|ে|কে)?(?=\s(?:সাথে|সঙ্গে|পূজা|অ্যাপ)|` + AFTER.slice(3), "g"), (_m, end) => "দিব্য দর্শন" + (end ? (end === "এর" ? "ের" : end) : "")],
  [AT_START("ઉત્સવ"), "દિવ્ય દર્શન"],
  [new RegExp(String.raw`ઉત્સવ(ને|ની|નો|ના|માં)?(?=\s(?:સાથે|પૂજા|એપ)|` + AFTER.slice(3), "g"), (_m, end) => "દિવ્ય દર્શન" + (end || "")],
  [AT_START("ಉತ್ಸವ್?"), "ದಿವ್ಯ ದರ್ಶನ"],
  [/ಉತ್ಸವದೊಂದಿಗೆ/g, "ದಿವ್ಯ ದರ್ಶನದೊಂದಿಗೆ"],
  [new RegExp(String.raw`ಉತ್ಸವ್?(ದೊಂದಿಗೆ|ದಲ್ಲಿ|ಕ್ಕೆ|ದ|ವು)?(?=\s(?:ಆ್ಯಪ್|ಪೂಜೆ|ಪೂಜಾ)|` + AFTER.slice(3), "g"), (_m, end) => "ದಿವ್ಯ ದರ್ಶನ" + (end || "")],
  [/ഉത്സവിലേക്ക്/g, "ദിവ്യ ദർശനിലേക്ക്"],
  [/ഉത്സവിനൊപ്പം/g, "ദിവ്യ ദർശനൊപ്പം"],
  [/ഉത്സവിൽ/g, "ദിവ്യ ദർശനിൽ"],
  [/ഉത്സവിന്റെ/g, "ദിവ്യ ദർശന്റെ"],
  [/ഉത്സവ്/g, "ദിവ്യ ദർശൻ"],
  [/உத்சவ்வ(?=[ா-ௌ])/g, "திவ்ய தர்ஷன"],
  [/உத்சவ்/g, "திவ்ய தர்ஷன்"],
  [/ఉత్సవ్/g, "దివ్య దర్శన్"],
];
const brandText = (text) => HEAD_RULES.reduce((t, [re, to]) => t.replace(re, to), text);

const PUBLIC_URL = SITE_URL || "https://divydarshan.in";
const CONTACT = {
  phone: "+91-9341171960",
  email: "support@divydarshan.in",
  sameAs: ["https://www.instagram.com/divydarshan_official", "https://www.facebook.com/profile.php?id=61552776004309"],
};
const ORGANIZATION = {
  "@context": "https://schema.org",
  "@type": "Organization",
  name: "Divy Darshan",
  url: PUBLIC_URL,
  logo: { "@type": "ImageObject", url: `${PUBLIC_URL}/assets/brand/divy-darshan-logo.webp` },
  slogan: "Your Daily Divine Connection",
  email: CONTACT.email,
  telephone: CONTACT.phone,
  address: {
    "@type": "PostalAddress",
    streetAddress: "C-1101, 11th Floor, Tower C, Urbtech Trade Center, Sector 132",
    addressLocality: "Noida",
    addressRegion: "Uttar Pradesh",
    postalCode: "201304",
    addressCountry: "IN",
  },
  contactPoint: { "@type": "ContactPoint", telephone: CONTACT.phone, email: CONTACT.email, contactType: "customer support" },
  sameAs: CONTACT.sameAs,
};
const WEBSITE = {
  "@context": "https://schema.org",
  "@type": "WebSite",
  name: "Divy Darshan",
  url: PUBLIC_URL,
  inLanguage: ["en", "hi", "bn", "mr", "ta", "te", "kn", "ml", "gu"],
};
const LD = /(<script type="application\/ld\+json"[^>]*>)([\s\S]*?)(<\/script>)/g;
const META_TEXT =
  /(<meta (?:name|property)="(?:description|keywords|og:title|og:description|og:site_name|og:image:alt|twitter:title|twitter:description|application-name|apple-mobile-web-app-title)" content=")([^"]*)(")/g;

function ownHead(html) {
  const end = html.indexOf("</head>");
  if (end === -1) return html;
  const head = html
    .slice(0, end)
    .replace(/<meta property="fb:app_id" content="[^"]*" ?\/>/g, "")
    .replace(/(<title>)([^<]*)(<\/title>)/, (_m, a, text, b) => a + brandText(text) + b)
    .replace(META_TEXT, (_m, a, text, b) => a + brandText(text) + b)
    .replace(LD, (_m, a, json, b) => {
      const type = /"@type":\s*"([^"]+)"/.exec(json)?.[1];
      if (type === "Organization") return a + JSON.stringify(ORGANIZATION) + b;
      if (type === "WebSite") return a + JSON.stringify(WEBSITE) + b;
      return a + brandText(json) + b;
    });
  return head + html.slice(end);
}

// Divy Darshan's icons in place of the saved pages' own favicon link (?v= so browsers that
// kept the old site's icon fetch the new one). Bump ICON_VERSION after changing the icons.
const ICON_VERSION = "dd1";
const ICON_TAGS = [
  `<link rel="icon" href="/favicon.ico?v=${ICON_VERSION}" sizes="48x48"/>`,
  `<link rel="icon" type="image/png" sizes="192x192" href="/icon-192.png?v=${ICON_VERSION}"/>`,
  `<link rel="apple-touch-icon" href="/apple-touch-icon.png?v=${ICON_VERSION}"/>`,
].join("");

function withTheme(html) {
  html = html.replace(/<link rel="icon" href="\/favicon\.ico" ?\/>/g, "");
  const end = html.indexOf("</head>");
  return end === -1 ? html : html.slice(0, end) + ICON_TAGS + THEME_TAGS + html.slice(end);
}

// Switched off for launch (Puja and Bhet only): these sections, in every language, are not
// served. next.config.mjs redirects their URLs to the home page.
const LANGS = new Set(["hi", "bn", "gu", "kn", "ml", "mr", "ta", "te"]);
const REMOVED_SECTIONS = new Set(["siddha-store", "panchang", "rashifal", "gyan", "blog", "blogs", "festivals"]);
// About Us and the policies are our own pages (app/(account)/about-us etc.), not the old site's:
// these files are never served (next.config.mjs sends /hi/about-us etc. to ours).
const OWN_PAGES = new Set(["about-us", "terms-of-use", "privacy-and-cookie-policy", "refund-policy", "vendor-terms-policy", "compliance-reports"]);
function isRemoved(parts) {
  const section = LANGS.has(parts[0]) ? parts[1] : parts[0];
  return REMOVED_SECTIONS.has(section ?? "") || OWN_PAGES.has(section ?? "");
}

export const dynamic = "force-static";
export const dynamicParams = false;

async function listPages(dir = SITE_DIR, prefix = []) {
  const entries = await readdir(/* turbopackIgnore: true */ dir, { withFileTypes: true });
  const pages = [];
  for (const entry of entries) {
    if (entry.isDirectory()) {
      const sub = path.join(/* turbopackIgnore: true */ dir, entry.name);
      pages.push(...(await listPages(sub, [...prefix, entry.name])));
    } else if (entry.name.endsWith(".html")) {
      const name = entry.name.slice(0, -".html".length);
      const page = prefix.length === 0 && name === "index" ? [] : [...prefix, name];
      if (!isRemoved(page)) pages.push(page);
    }
  }
  return pages;
}

export async function generateStaticParams() {
  const pages = await listPages();
  return pages.map((slug) => ({ slug }));
}

function decode(segment) {
  try {
    return decodeURIComponent(segment);
  } catch {
    return segment;
  }
}

export async function GET(_request, { params }) {
  const { slug = [] } = await params;
  const parts = slug.map(decode);
  if (isRemoved(parts)) return new Response("Not Found", { status: 404 });
  const file = parts.length === 0 ? "index.html" : `${path.join(/* turbopackIgnore: true */ ...parts)}.html`;
  const full = path.join(/* turbopackIgnore: true */ SITE_DIR, file);
  if (!full.startsWith(SITE_DIR + path.sep)) {
    return new Response("Not Found", { status: 404 });
  }
  try {
    const html = withTheme(ownHead(ownLinks(await readFile(full, "utf8"))));
    return new Response(html, {
      headers: { "Content-Type": "text/html; charset=utf-8" },
    });
  } catch {
    return new Response("Not Found", { status: 404 });
  }
}
