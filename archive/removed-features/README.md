# Removed features (kept for later)

Divy Darshan launches with **Puja** and **Bhet** only. These features were taken out of the
site, the API and the database on 2026-12-05 and kept here so they can be brought back:

- Siddha Store: products, product categories, product reviews, stock
- Panchang and monthly panchang (`lib/panchang.ts`, `lib/location.ts`, cities)
- Rashifal
- Gyan (aarti, chalisa, mantra, katha…), blogs and blog categories
- Festivals

Layout:
- `app/`, `lib/`: files that were removed whole, at their original paths.
- `before-removal/`: full copies of files that were changed, as they were before.

This folder is not compiled (see `exclude` in tsconfig.json) and not served.

To bring a feature back:
1. Move its files back to the same paths.
2. Restore its parts of `db/schema.ts`, `lib/admin.ts`, `lib/orders.ts` and the other changed files from `before-removal/`.
3. Run `npm run db:generate` and `npm run db:migrate`.
