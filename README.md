# utsavapp – Next.js

The site's pages served by Next.js 16, unchanged from the static copy.

```
npm install
npm run build   # prerenders all 1332 pages (needs ~1 GB free disk)
npm start       # http://localhost:3000
```

## How it is put together

| Path | What it is |
|---|---|
| `site/` | One `.html` file per page. `site/puja.html` is served at `/puja`, `site/index.html` at `/`. |
| `app/[[...slug]]/route.js` | Serves every page from `site/`; all pages are prerendered at build time. Unknown paths get a 404. |
| `public/_site/static/immutable/` | The original build's JS, CSS, fonts and media (moved from `/_next/static/immutable`, which Next.js reserves). |
| `public/assets/`, `favicon.ico`, `serviceworker.js` | Static files, served at the same URLs as before. |
| `next.config.mjs` | Image optimizer settings matching the original (`/_next/image`), and `/api/*` proxied to `API_ORIGIN`. |
| `app/rsc-prefetch/route.js` | Empty answer for link prefetches, so clicking a link loads the page normally. |

`/api/*` requests, POSTs included, go to `https://utsavapp.in` unless `API_ORIGIN` is set.

To add or change a page, edit or add its file under `site/`, then rebuild.
If you add a page from a fresh copy of the site, replace `/_next/static/immutable` with
`/_site/static/immutable` (and `%2F_next%2Fstatic%2Fimmutable` with `%2F_site%2Fstatic%2Fimmutable`) in it.
