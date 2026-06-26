# Yen Trans Maritime — Rate & Free-Time Portal

A **standalone** single-page portal for looking up carrier freight rates and
demurrage/detention free time. Completely independent — not linked to the
Yentrans marketing site or the internal ops app. It reads from its own
dedicated Supabase project (`yentrans-rates`).

## Run locally

```bash
npm install
npm run dev      # http://localhost:5180
```

Build for production:

```bash
npm run build    # outputs to dist/
npm run preview
```

## Access

Client-side access code (deterrent only): **`4444`** — set in
`src/components/Gate.tsx`. The data is read-only and protected by Supabase
row-level security (select-only). For real protection, add proper auth later.

## Data

- Source DB: Supabase project `yentrans-rates` (`jbefdxpzkeljbcirrltg`), config in `src/lib/supabase.ts`.
- Tables: `carriers`, `ports`, `rates`, `free_time`, `surcharge_glossary`.
- v1 dataset: reefer rates ex-Cochin (ONE + Wan Hai), **valid to 30 Jun 2026**.
  After that, rows show as “expired” until refreshed with new rate sheets.

## Structure

```
src/
  App.tsx              data fetch + tabs + layout
  lib/supabase.ts      Supabase client (rates project only)
  lib/types.ts         row types
  lib/helpers.ts       validity / formatting
  components/
    Gate.tsx           access code screen
    Logo.tsx           YML logo (self-contained SVG)
    RatesView.tsx      KPIs + filters + sortable rate table
    FreeTimeView.tsx   free-time cards
    GlossaryView.tsx   surcharge code reference
```

## Deploy

Any static host works (Vercel, Netlify, Cloudflare Pages, S3). Build with
`npm run build` and serve `dist/`. No server needed — it talks straight to
Supabase from the browser.
