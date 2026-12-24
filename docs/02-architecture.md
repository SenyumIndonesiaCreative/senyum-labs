# Architecture

## Parts

| Part | Where | Since |
|---|---|---|
| Pages | GitHub Pages, built ahead of time by React Router | Phase 1 |
| People, posts, sign-in, Smiles | Supabase, free plan | Phase 3 |
| Photos and videos | Contributors' own Google Drive files | Phase 4 |
| Backups | A scheduled GitHub job in a separate private repository | Phase 3 |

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
- Small drawings that rest take turns, about 20 times a second. A drawing that fills a large part of the screen may not, because there it shows as stutter: its scene keeps answering that it moves.
- Whatever moves is drawn before whatever rests, and the resting ones hold still while someone steps forward (`hush`). Only people on the screen make room.
- While the page rests, the work of everyone on screen is fetched one at a time (`expectPicture`), so nobody waits for it when they point at a person.
- In a frame, everything is measured first and changed after. Nothing looks through the whole page while it scrolls.
- To check it: build with a few hundred copies of the sample people, scroll through them, and compare the time per frame with 36 people.

## Accounts

- `/join` is where people make their page and `/door` is where reviewers and admins welcome them. The menu doesn't link to either.
- The database decides who may do what (`supabase/migrations`). `supabase/tests` plays a visitor, contributors, a reviewer and an admin, and tries to break every rule. It runs on each pull request, and nothing goes online when it fails.
- `profiles` holds what visitors may see, `members` what stays inside (role, language, a reviewer's note). Emails are only in Supabase's own sign-in tables, and the site never asks for them.
- Nobody writes a role, batch or status directly. The site calls a function such as `approve_page`, and the function checks who is asking.
- Until `settings.people_open` is turned on, visitors can read nobody, not even approved people. That happens in Phase 4, when the sample people leave.
- People sign in with Google's own button. The site hands Google's signed answer to Supabase, so there is no secret in this repository. The client ID in `app/house/google.ts` and the key in `app/house/index.ts` are public by design.
- To change the database, add a new file to `supabase/migrations`. Never edit one that has been applied. Then refresh the types with `npx supabase gen types --local --schema public > app/house/database.ts`.

To try it on a computer (this needs Docker), run `npx supabase start` and put its two public values in `.env.development.local` as `VITE_SUPABASE_URL` and `VITE_SUPABASE_KEY`.

## Portraits

A photo becomes a portrait on the person's own device (`app/portrait`), so the photo itself is never sent anywhere.

1. `face.ts` finds the face and puts the eyes at the same place in every frame.
2. `make.ts` cuts the person out, evens the light, and works out where the lines should rise and fall.
3. Two small pictures come out, about 25 KB together: a grey portrait on white, and its relief. Only those are stored, in a private folder that follows the same rules as the page.

The two models in `public/models` are Google's, made small enough for the web by `scripts/models/convert.py`. `net.ts` runs them. Google's own package for this is 13 MB and sends usage numbers to Google, so it isn't used.

## Backups

`backup/` holds what runs in the separate private repository: once a night `save.sh` copies the people, what they wrote and their portraits, and GitHub keeps each copy for 30 days. `restore.sh` puts a copy into a new project. How to use them is in `backup/README.md`.

## Google Drive

The site stores the provider, file ID, original link and media type. It builds preview addresses each time.

1. Two Drive image addresses, tried in turn. Google documents neither.
2. Drive's embedded preview, which Google supports.
3. A link to the file.

The line drawings also need to read a picture's bytes. DPT's test on 2026-12-24 (Chrome on a Mac, two files) showed that both addresses display a picture, but only the first one, `lh3.googleusercontent.com`, lets the lines read it. So it stays first in `imageUrls`, and the second is only good for a plain picture. Samsung Internet on DPT's Android phone gave the same result for pictures. Google can change this at any time, because it [doesn't officially support](https://piunikaweb.com/blog/this-hack-might-save-your-broken-google-drive-embeds) showing files this way, so the plain fallback stays.

Videos need more care. On that phone, a video in Drive's preview did not work, while a video of the same size played in Chrome on the Mac. The cause is not known yet. The test page showed the preview only about 160 px wide on a phone, by mistake, so the test has to be repeated. A site can't see what happens inside the preview, so it can't notice the failure. So in Phase 4 every video post must show its own picture first, which does load there. Pressing play opens Drive's preview, and a "Watch in Google Drive" link is always in view beside it, on every device.

Sample pictures use the same interface through a second provider, `app/lib/media/sample.ts`. Remove it, `app/data/posts.ts` and `public/samples` when real posts arrive.

`/drive-test` measures all of these on a real device. It is not linked from the menu.
