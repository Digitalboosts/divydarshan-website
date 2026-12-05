import { readdir, readFile } from "node:fs/promises";
import path from "node:path";

// Every page of the site: site/<path>.html is served at /<path>, site/index.html at /.
// The HTML is the original markup, byte for byte (only the asset folder moved from
// /_next/static/immutable to /_site/static/immutable), so the page looks and behaves
// exactly like the original and its own JS bundle hydrates it.
const SITE_DIR = path.join(process.cwd(), "site");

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
    const html = await readFile(full);
    return new Response(html, {
      headers: { "Content-Type": "text/html; charset=utf-8" },
    });
  } catch {
    return new Response("Not Found", { status: 404 });
  }
}
