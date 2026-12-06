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
const THEME_VERSION = "35";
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
function isRemoved(parts) {
  const section = LANGS.has(parts[0]) ? parts[1] : parts[0];
  return REMOVED_SECTIONS.has(section ?? "");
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
    const html = withTheme(ownLinks(await readFile(full, "utf8")));
    return new Response(html, {
      headers: { "Content-Type": "text/html; charset=utf-8" },
    });
  } catch {
    return new Response("Not Found", { status: 404 });
  }
}
