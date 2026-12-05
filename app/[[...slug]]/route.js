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
const THEME_VERSION = "8";
const THEME_TAGS = [
  '<link rel="preconnect" href="https://fonts.googleapis.com"/>',
  '<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin=""/>',
  '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Laila:wght@500;600;700&amp;family=Mukta:wght@400;500;600;700&amp;display=swap"/>',
  `<link rel="stylesheet" href="/assets/theme/divydarshan.css?v=${THEME_VERSION}"/>`,
  `<script src="/assets/theme/divydarshan.js?v=${THEME_VERSION}" defer=""></script>`,
].join("");

function withTheme(html) {
  const end = html.indexOf("</head>");
  return end === -1 ? html : html.slice(0, end) + THEME_TAGS + html.slice(end);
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
      pages.push(prefix.length === 0 && name === "index" ? [] : [...prefix, name]);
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
  const file = parts.length === 0 ? "index.html" : `${path.join(/* turbopackIgnore: true */ ...parts)}.html`;
  const full = path.join(/* turbopackIgnore: true */ SITE_DIR, file);
  if (!full.startsWith(SITE_DIR + path.sep)) {
    return new Response("Not Found", { status: 404 });
  }
  try {
    const html = withTheme(await readFile(full, "utf8"));
    return new Response(html, {
      headers: { "Content-Type": "text/html; charset=utf-8" },
    });
  } catch {
    return new Response("Not Found", { status: 404 });
  }
}
