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
- Pages carry `noindex` while the people are samples. It goes by itself when the house opens.

## Order and language

Pages are built once for everyone, so the visit's shuffled order and a visitor's own language are applied in the browser before the page is shown. A small script in `app/root.tsx` hides only what would jump, and shows it after 2.5 seconds whatever happens. Without JavaScript the built order and the language of the address are shown. English is the base language: `app/i18n/en.ts` defines the text every other language must have.

Every public page has two addresses: `/people/ayu` in English, as always, and `/id/people/ayu` in Indonesian. Both are built, with their own words for search engines and chats, and each names the other (`hreflang`). `app/lib/ways.ts` knows which address belongs to which language, and links in the code go through `way()` from `useLanguage()`. A visitor's own choice wins over the address, and the address then follows it, so a copied link shows what its sender saw. Without a choice the address decides. Nothing is guessed from the browser or the country. Both addresses are one route (`id?/…`), so a change of language never starts the page again. `/join`, `/door` and `/drive-test` have one address, follow the visitor's language and carry `noindex`.

`scripts/postbuild.mjs` writes `sitemap.xml` once real people are here. A `robots.txt` would do nothing, because on GitHub Pages it only counts at the top of the domain, so Google gets the sitemap's address in Search Console.

## Speed

DPT's first feedback from real devices was that the people section felt heavy. It has to cost the same for 400 people as for 40, so:

- Only people near the screen (`app/lib/crowd.ts`) have a drawing, a full set of words and a place in the loop. Everyone else is a light link with their name and disciplines.
- All drawings of one moment are made on one shared sheet and copied afterwards (`flush` in `app/garis/engine.ts`). A browser copies the whole sheet each time it is read after drawing, so drawing and copying one by one made every small portrait pay for the large opening picture.
- Each frame has a budget of pixels. If a device can't keep up, the drawings wait, never the page (`app/garis/stage.ts`).
- Small drawings that rest take turns, about 20 times a second. A drawing that fills a large part of the screen may not, because there it shows as stutter: its scene keeps answering that it moves.
- Whatever moves is drawn before whatever rests, and the resting ones hold still while someone steps forward (`hush`). Only people on the screen make room.
- While the page rests, the work of everyone on screen is fetched one at a time (`expectPicture`), so nobody waits for it when they point at a person.
- In a frame, everything is measured first and changed after. Nothing looks through the whole page while it scrolls.
- Even innocent questions such as `innerHeight`, `scrollY` or `offsetHeight` make a browser measure the page again when something has changed. During a scroll, use `pageY()` and `windowHigh()` from `app/garis/stage.ts`, `middleOf()` from `app/lib/crowd.ts`, or a `ResizeObserver`.
- Never set an inherited custom property on something large in answer to a movement: the browser then looks at everything inside it again. Register it with `inherits: false`, or write the finished `transform` on the element itself.
- People far away have no layers of their own. A layer costs something in every frame, also when it is empty and out of sight.
- On a phone, a row turns into work only at reading speed, and nothing rises into place while the page flies past.
- The greeting starts from the page's very first script and plays in a worker (`app/garis/greeting.worker.ts`), so it doesn't wait for the app and nothing the app does can hold it up. `app/garis/greet.ts` takes over once the app is there. Only Chromium browsers do this, because only those were tested. Everywhere else the greeting starts with the app, on the page itself.
- Pictures on a wall wait until the app has what it needs. A picture is asked for in the same way everywhere (`crossOrigin`, `no-referrer`), so that one download serves both the page and the lines.
- Don't put `content-visibility: auto` on the cards. The way back to 400 people gets a little faster, but every row that comes near then costs time in the middle of a flick: 40% late frames instead of 9%.
- Pictures move with `carry` in `app/lib/carry.ts`: from one tab to another (`rehang.ts`), and into and out of a post. A frame is laid out once, where it ends, and then only shifted, cut and scaled. Don't animate `left`, `top`, `width` or `height`, and don't name many elements for a view transition: both make the browser measure the page in every frame. Pages, and a new language, still melt into each other with a view transition.
- `--gap` on `<html>` is inherited by everything, so it is set only when there really is a scroll bar to make room for.
- Once a page is open, it fetches the code of the other public pages (`Ahead` in `app/root.tsx`, about 20 KB). Without that, the first tap on a person waits for the network twice.
- A phone can take the graphics card away from a page, for example after a while in the background. `app/garis/stage.ts` then starts over by itself, and tries again when someone comes back to the page. Until that works, the plain portraits show.
- While a post is open, the portrait behind it takes turns like everything that rests, so the picture or video in front gets the device to itself.
- To check it: build with a few hundred copies of the sample people, scroll through them, and compare the time per frame with 36 people.

## Accounts

- `/join` is where people make their page and `/door` is where reviewers and admins welcome them. The menu links to `/join` only for someone who is signed in (`useSignedIn` in `app/house/session.ts`), and never to `/door`.
- The database decides who may do what (`supabase/migrations`). `supabase/tests` plays a visitor, contributors, a reviewer and an admin, and tries to break every rule. It runs on each pull request, and nothing goes online when it fails.
- The list of everyone on `/door` starts with people who have no approved page yet, then everyone else, both from A to Z (`doorOrder`; DPT, 2027-01-02). It is a working list for reviewers and admins. People who wait at the door and everything visitors see keep the visit's shuffled order.
- Deleting an account from `/door` goes through `delete_person`. It refuses when the status is no longer the one the admin saw, because two accounts of one person can look alike. Pictures can only be removed through storage, so the site clears the portrait away right after, and the policies let admins reach only portraits whose account is gone.
- `profiles` holds what visitors may see, `members` what stays inside (role, language, a reviewer's note). Emails are only in Supabase's own sign-in tables, and the site never asks for them.
- Nobody writes a role, batch or status directly. The site calls a function such as `approve_page`, and the function checks who is asking.
- Until `settings.people_open` is turned on, visitors can read nobody, not even approved people.
- People sign in with Google's own button. The site hands Google's signed answer to Supabase, so there is no secret in this repository. The client ID in `app/house/google.ts` and the key in `app/house/address.ts` are public by design.
- To change the database, add a new file to `supabase/migrations`. Never edit one that has been applied. Then refresh the types with `npx supabase gen types --local --schema public > app/house/database.ts`.

To try it on a computer (this needs Docker), run `npx supabase start` and put its two public values in `.env.development.local` as `VITE_SUPABASE_URL` and `VITE_SUPABASE_KEY`.

## Names

- A name gets tidy capitals however it was typed: "fauzy" and "SALMAN" become "Fauzy" and "Salman". Mixed letters ("McDonald") and initials ("DPT") stay. The database does it (`private.tidy_name`), also for the name from Google, and `/join` shows the same while someone writes (`app/lib/names.ts`). The examples in `supabase/tests/names.test.sql` test both, so change the two together.
- When a reviewer finds that a name isn't a proper one, `/door` calls `refuse_name`. The page goes back to its owner, and `members.refused_name` keeps that name until the page is approved. `send_page` refuses the same name, also with other capitals, spaces or signs (`private.same_name`, and `sameName` in `app/lib/names.ts`). Only waiting pages can be turned down this way.

## Posts

- `posts` holds what someone wrote, `files` what Google said about each Drive file, and `post_files` which files a post shows, in which order. For a video, `post_files.moment` is the cover its author chose, in milliseconds. Nobody writes into them directly. The site calls functions such as `save_post` and `publish_post`.
- A draft saves itself while it is written. A published post changes only with "Save changes", because everybody sees it.
- The database asks Google about a link (`check_file`), with a key that only it can read. So nobody can claim that a private file is fine, and that key never reaches a browser. Every night it looks again, and after two nights without a file its author is told in My work.
- `posts.disciplines` is a list, in the order the author chose. `posts.discipline` repeats the first one, and there is a second `save_post` that takes only one. Both are for pages built before 2026-12-26. Nothing in the site uses them, so a later migration can drop them.
- An address like `/people/ayu/pasar-pagi` is made when a post goes up first, and stays the same after that.

## Smiles

- `smiles` holds one row for each Smile: the post, and either an account or the fingerprint of a random code in a visitor's browser. Two rules in the table refuse a second one. Nobody can read the rows, not even an admin.
- The site calls `smiles_at` and `smile_at` for one post, by its address. They answer with the number, whether this person gave one, and whether the post is their own. `my_smiles` tells an author the number for each of their posts. Don't write anything that adds them up: a test fails when another function or a view touches the table.
- The code is made when someone gives their first Smile, never before. When they sign in, `keep_smiles` moves those Smiles to their account and the browser forgets the code.
- Without accounts, uniqueness can't be perfect: a cleared browser is a new visitor. So one internet connection can add at most 30 visitor Smiles to one post in a day, and 60 in an hour over all posts. That is high because a whole class shares one Wi-Fi. To change it, replace `private.smile_at` in a new migration.
- To count that, `private.nearby` keeps a fingerprint of the connection's address, mixed with a secret. Both are thrown away at midnight in Jakarta. The address itself is never stored.
- The address comes from `cf-connecting-ip`, which Cloudflare writes. The start of `x-forwarded-for` is whatever the browser claims, so never trust it.
- `app/house/smiles.ts` asks with a plain `fetch`, so a visitor doesn't download the client that people with an account use. Smiles never build the site again, and aren't in `house.json`.

## Checkmarks

- `checkmarks` has one row for each checkmark, and visitors may read it. `checkmark_requests` has the latest question and answer for each discipline, only for that person and for reviewers and admins. `looks_after` says where a reviewer may decide. Nobody writes into them directly: the site calls `ask_checkmark`, `answer_checkmark`, `give_checkmark` (nobody asked), `take_checkmark` and `set_looks_after`.
- Every step is also a line in `events`, with who did it. Only reviewers and admins can read those, so the person sees the reason but not the name.
- Whoever stops being a reviewer looks after nothing, also when they become one again.
- The names of disciplines have no foreign key in these tables, because `backup/restore.sh` empties the list of disciplines before it puts a backup back.
- `scripts/house.ts` reads them while the site is built, so a checkmark shows after 2 to 3 minutes, like everything else.

## Certificates

- A certificate is a finished PDF or picture in Google Drive. `certificates` holds its link and who it is for, and only that person, reviewers and admins can read the row. It never goes into `house.json`, and giving one doesn't build the site again.
- The site calls `give_certificate` and `take_certificate`. The database asks Google about the file first, and refuses one that isn't shared, isn't a PDF or a picture, or already belongs to someone.
- The file has to be shared with "Anyone with the link", so Google lets whoever knows that link open it. The site only hands the link to its owner, reviewers and admins. Never put such a link in this repository.
- The Download button uses `fileUrl` from `app/lib/media`, so the file comes straight from Google without opening Drive.

## Tidy lists

- The disciplines live in the table `disciplines`, with their order (`place`), short names, and whether they are `offered`. `scripts/house.ts` puts them in `house.json`, and `/join` and `/door` read them again (`readDisciplines`), so a new one can be chosen at once. `app/data/samples/disciplines.ts` is only for the sample people, and a test keeps it equal to what the migrations fill in.
- To add or rename a discipline, use `/door?tidy`. It doesn't need a change in the code. An `id` never changes, because pages, posts and checkmarks point to it.
- The database refuses a discipline that isn't offered, unless that page or post already has it (`must_be_offered`).
- `names_in_use` lists every spelling of gear, software and clients in published posts. Names that are only in someone's draft never show. `join_names` corrects them everywhere, in drafts too, so an old spelling doesn't come back. It can't be undone, and `tidied` keeps what was joined and by whom.
- `common_kit` has the gear, software and clients that are offered while someone writes a post, the most used first. They come only from posts that are up, and clients only from pages that are up too, so nobody hears about a client that visitors can't see.
- `unsuggested` has the names that `common_kit` leaves out. People can still write them.

## From the database to the site

Visitors never wait for the database. Pages are built ahead with everyone in them:

1. A change that visitors would see marks the site as changed. Once a minute the database looks at that mark and asks GitHub to run `site.yml` on `main`, so ten changes in a minute are one build.
2. `scripts/house.ts` reads the people, posts and portraits as a visitor would, and leaves them in `app/data/house.json`. While `people_open` is off it does nothing and the samples from `app/data/samples` stay. `HOUSE=samples` keeps them too. It also asks `scripts/stills.ts` for a picture of each video that needs one.
3. `vite.config.ts` puts `app/data/source-real.ts` in the place of `source.ts`, so no page has to know the difference. `isOpen` says which one it is.
4. `built.json` says from when the data is. My work compares it with each post, to say "On its way" or "Visitors can see this".

If anything fails, the build stops and the old site stays online. Reviewers and admins then see a line about it on `/door` after 15 minutes.

These keys make it work. DPT puts them in Supabase's Vault, and they are never in this repository or in a chat:

| Name | What it may do | When it stops working |
|---|---|---|
| `google_drive` | Ask Google Drive about files that are shared with everyone | Links can't be checked. Posts that are up stay up |
| `github_rebuild` | Start the workflows of this repository | Changes wait until the next build. `/door` says so |
| `google_drive_page` | Show a signed-in author their own video while they choose its cover | They open the same video from their own device instead |

The last one does reach the browsers of people who are signed in (`video_key`). So it is a key of its own that Google accepts only from the site's address, and only for Google Drive.

To replace one, open Vault in Supabase, and edit the secret with the same name.

## Shared links

- A chat such as WhatsApp reads the title, words and picture of a page from its built HTML (`app/lib/meta.ts`). `scripts/cards.ts` makes that picture for every person and every published post while the site is built, and `house.json` says which one belongs to which address. All other pages have `public/og.jpg`.
- `scripts/card` is a small page that draws one card with the site's own lines. The build opens it in Chrome, which GitHub's machines have. On another computer, `CHROME` can say where a browser is.
- A card is named after what is on it. The same card is taken from the live site instead of being made again, and a changed card gets a new address, because chats remember a picture by its address. After changing how cards look, raise `LOOK` in `scripts/cards.ts`.
- A post's card holds a small copy of its picture. It leaves the site with the post. When Google gives no picture, the link shows its author's card until the next build. Without any card it shows `og.jpg`. A card never stops the build.
- WhatsApp [leaves out a picture of more than 600 KB](https://developers.facebook.com/documentation/business-messaging/whatsapp/link-previews/). Cards are about 150 KB.
- Shared and canonical addresses end in a slash (`app/lib/address.ts`), because GitHub Pages sends every other spelling there first.
- `app/lib/share.ts` opens the phone's own list of apps, and copies the link on a computer or wherever there is no such list.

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
3. A friendly message. Visitors are never sent to Google Drive (DPT, 2026-12-27). Only authors get a link to their own file, while they prepare a post.

The line drawings also need to read a picture's bytes. DPT's test on 2026-12-24 (Chrome on a Mac, two files) showed that both addresses display a picture, but only the first one, `lh3.googleusercontent.com`, lets the lines read it. So it stays first in `imageUrls`, and the second is only good for a plain picture. Samsung Internet on DPT's Android phone gave the same result for pictures. Google can change this at any time, because it [doesn't officially support](https://piunikaweb.com/blog/this-hack-might-save-your-broken-google-drive-embeds) showing files this way, so the plain fallback stays.

Videos need more care. On that phone, a video in Drive's preview did not work, while a video of the same size played in Chrome on the Mac. The test page showed the preview only about 160 px wide on a phone, by mistake. In a real post it plays on that phone (DPT, 2026-12-25). A site can't see what happens inside the preview, so it can't notice the failure. So a video shows its own picture first. Drive's preview comes in when someone presses play, or by itself when a post with a video opens. Its address ends in `autoplay=1`, which Google doesn't document but follows, so a second tap isn't needed. The picture stays until the preview has loaded. Sound and PDFs only open when pressed. DPT didn't want a "Watch in Google Drive" link beside it (2026-12-26), and on 2026-12-27 the last link for visitors went too.

Google picks the picture of a video, and often that is its first moment: black. DPT didn't want lines there (2026-12-25), so `scripts/stills.ts` takes a picture from the video itself while the site is built. It looks at six moments, keeps the one with the most to see, and leaves it in `stills/` with the site, like the portraits. Nothing is uploaded, and no picture is stored in the database. A video is only opened once: the next build takes the picture from the live site. When it can't be made, our own lines take its place, and the build goes on.

An author can also choose that picture (DPT, 2026-12-27: "choose their own video cover (taken from the video)"). Only the moment is kept, and the build takes exactly that picture, so the rule of Drive links and no uploads still holds. A picture belongs to a file and a moment together (`stillOf` in `app/lib/media/still.ts`), because one video may hang in two posts with two covers. When the chosen moment can't be taken, the site's own choice is used. Videos in HDR, as many phones make them, are brought back to normal colours first.

The window where one chooses (`app/components/cover-chooser.tsx`) plays the video file itself. Google gives a file to a page only with a key: without one, every address we tried was refused in a real browser (2026-12-27). So there are two ways in: straight from Drive with `google_drive_page`, or the same video from the author's own device, which never leaves it. Until the next build, only the author sees the new cover (`app/house/film.ts`).

Google's player cuts off its own buttons when it is small. On 2026-12-25 its layout was measured in a real browser: on a touch screen it has a second row of buttons up to 480 px wide, and that row needs those 480 px. In every other case there is one row, and it needs 640 px, or a little more for a long video. Whatever its size, it wants to be 300 px high. So `playerSize` in `app/lib/media/drive.ts` says how large to lay it out, and `Player` draws it smaller. When Google changes its player, measure again there.

On a phone the player is also laid out 320 px higher than the video, and its place cuts 160 px off above and below. That takes away the "pop-out" button (12 to 52 px from the top) and the second row with sound, captions, speed, settings and full screen (up to 84 px from the bottom). Play, ten seconds back and on, the time and the progress line (100 px and more from the bottom) stay. The video keeps its place, because Google puts it in the middle. This needs a video whose size is known, and it isn't done in full screen, where everything stays within reach.

Google's "pop-out" button opens the file in Drive. It can't be taken out of the player, so two things keep it away. Wherever it isn't cut off, a corner of the page covers it (`.nook`, as large as `wayOut` in `playerSize` says), and our own full-screen button stands there. And the preview runs in a `sandbox` without pop-ups, so nothing inside it can open another page. That also goes for links in a PDF.

Without a key, Google refuses to play the file itself in a page of our own: Chrome, Firefox and Safari's engine all got a 403 (2026-12-26). DPT chose to keep Google's player for visitors. The key for choosing covers isn't given to visitors.

Sample pictures use the same interface through a second provider, `app/lib/media/sample.ts`. They are not part of the site once the house is open, and the tests keep using them.

`/drive-test` measures all of these on a real device. It is not linked from the menu.
