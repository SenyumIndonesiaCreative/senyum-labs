# Senyum Labs

React Router (static prerender) + Vite + Tailwind + TypeScript on GitHub Pages, with Supabase for accounts since Phase 3.
Read `docs/04-roadmap.md` first and work on one phase at a time. DPT confirms each phase before it starts.

## Rules that must not break

1. Equal visibility: never sort, rank or feature people by post count, Smiles or seniority. Order comes only from `app/lib/order.ts`. The one exception, chosen by DPT: the list of everyone on `/door`, which visitors never see, has people without an approved page on top, then the rest, both from A to Z. Every card has the same size and layout.
2. Smiles belong to single posts. Never add them up per person, in a page, query, view or table.
3. Permissions are enforced by Supabase row-level security. The frontend only hides buttons. Every new rule gets a test in `supabase/tests` that tries to break it.
4. Media is Google Drive links only: no uploads, no Drive OAuth. The one exception, chosen by DPT for Phase 3: people may upload the photo for their own portrait, and only the finished portrait is stored. All Drive knowledge stays in `app/lib/media`. Never assume an image address works; always give a fallback. Never store preview addresses.
5. A portfolio shows only disciplines with at least one published post. Read posts through `app/lib/portfolio.ts`, never from the data directly.
6. All interface text lives in `app/i18n/en.ts` (the base) and `id.ts`, both at once. Never translate captions or bios; mark them with `lang`.
7. Never label or group people by position or status, in text or data. The one exception, chosen by DPT: a frame shows "Batch 07", "Orang Rumah" for the internal team, or "Sahabat Lama" for people who used to be in it. Visitors may filter by it, but nothing sorts, ranks or groups by it. The tone is family (*kekeluargaan*); see Voice in `docs/01-product.md`.
8. This repository is public. Never put a secret key, a database password or anyone's email address in it.

## Before a pull request

`npm run typecheck && npm test && npm run build`, then look at the pages at 390 px and 1440 px.

DPT wants every small detail and movement to feel premium: no boxy elements, and a smooth animation on every hover, focus and press.

Design rules: `docs/03-design-system.md`.
