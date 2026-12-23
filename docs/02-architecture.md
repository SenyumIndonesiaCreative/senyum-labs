# Architecture

## Parts

| Part | Where | Since |
|---|---|---|
| Pages | GitHub Pages, built ahead of time by React Router | Phase 1 |
| People, posts, sign-in, Smiles | Supabase, free plan | Phase 3 |
| Photos and videos | Contributors' own Google Drive files | Phase 4 |
| Backups | A scheduled GitHub job to a separate private repository | Phase 3 |

## Pages

- Every public page is written as a real HTML file, because WhatsApp and Instagram previews do not run the site's code.
- `/people/<username>/<post>` is the person's page with that post's window open. Closing it leads back to `/people/<username>`.
- `scripts/postbuild.mjs` creates `404.html`, which opens the app for addresses that were not built ahead.
- The site lives under `/senyum-labs/`. For a custom domain, set `BASE_PATH=/` and `SITE_ORIGIN` in the workflow.
- Pages carry `noindex` while the people are samples. Remove it from `app/root.tsx` at launch.

## Order and language

Pages are built once for everyone, so the visit's shuffled order and the saved language are applied in the browser before the page is shown. A small script in `app/root.tsx` hides only what would jump, and shows it after 2.5 seconds whatever happens. Without JavaScript the built order and English text are shown. English is the base language: `app/i18n/en.ts` defines the text every other language must have.

## Google Drive

The site stores the provider, file ID, original link and media type. It builds preview addresses each time.

1. Two Drive image addresses, tried in turn. Google documents neither.
2. Drive's embedded preview, which Google supports.
3. A link to the file.

The line drawings also need to read a picture's bytes, which Google may refuse. Then the picture appears without the line effect.

Sample pictures use the same interface through a second provider, `app/lib/media/sample.ts`. Remove it, `app/data/posts.ts` and `public/samples` when real posts arrive.

`/drive-test` measures all of these on a real device. It is not linked from the menu.
