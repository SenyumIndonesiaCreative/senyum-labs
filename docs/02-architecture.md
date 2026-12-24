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

## Speed

DPT's first feedback from real devices was that the people section felt heavy. It has to cost the same for 400 people as for 40, so:

- Only people near the screen (`app/lib/crowd.ts`) have a drawing, a full set of words and a place in the loop. Everyone else is a light link with their name and disciplines.
- All drawings of one moment are made on one shared sheet and copied afterwards (`flush` in `app/garis/engine.ts`). A browser copies the whole sheet each time it is read after drawing, so drawing and copying one by one made every small portrait pay for the large opening picture.
- Each frame has a budget of pixels. If a device can't keep up, the drawings wait, never the page (`app/garis/stage.ts`).
- In a frame, everything is measured first and changed after. Nothing looks through the whole page while it scrolls.
- To check it: build with a few hundred copies of the sample people, scroll through them, and compare the time per frame with 36 people.

## Google Drive

The site stores the provider, file ID, original link and media type. It builds preview addresses each time.

1. Two Drive image addresses, tried in turn. Google documents neither.
2. Drive's embedded preview, which Google supports.
3. A link to the file.

The line drawings also need to read a picture's bytes. DPT's test on 2026-12-24 (Chrome on a Mac, two files) showed that both addresses display a picture, but only the first one, `lh3.googleusercontent.com`, lets the lines read it. So it stays first in `imageUrls`, and the second is only good for a plain picture. Samsung Internet on DPT's Android phone gave the same result for pictures. Google can change this at any time, because it [doesn't officially support](https://piunikaweb.com/blog/this-hack-might-save-your-broken-google-drive-embeds) showing files this way, so the plain fallback stays.

Videos need more care. On that phone, a video in Drive's preview did not work, while a video of the same size played in Chrome on the Mac. The cause is not known yet. The test page showed the preview only about 160 px wide on a phone, by mistake, so the test has to be repeated. A site can't see what happens inside the preview, so it can't notice the failure. So in Phase 4 every video post must show its own picture first, which does load there. Pressing play opens Drive's preview, and a "Watch in Google Drive" link is always in view beside it, on every device.

Sample pictures use the same interface through a second provider, `app/lib/media/sample.ts`. Remove it, `app/data/posts.ts` and `public/samples` when real posts arrive.

`/drive-test` measures all of these on a real device. It is not linked from the menu.
