# Roadmap

One phase at a time. Each phase gets a short plan, DPT's confirmation, and its own pull request.

| Phase | Delivers | Done when |
|---|---|---|
| 1. Brand, landing page, directory | Logo redrawn with the smile, landing page, Senyum People with search and filters, Drive test, automatic deployment | The site is live with sample people, in both languages, on phone and desktop |
| 2. Portfolios (live) | The Satu Garis look on every page, profile pages, discipline tabs, post view | Tabs appear and disappear as sample posts are published and removed |
| 3. Accounts and dashboard (live) | Database and access rules, Google sign-in, approval, profile editing, roles, backups | Tests prove a contributor cannot edit anyone else's content or change their own role |
| 4. Publishing (live) | Drive links, checks, previews, reordering, gear and software, drafts, rebuild on publish | A contributor publishes a multi-photo post and a video from a phone |
| 5. Smile (live) | Button, guest and member Smiles, live counts, abuse limits | The database rejects duplicates, and nothing totals a person's Smiles |
| 6. Verification and admin (live) | Requests, reviewer queue, history, tag and people management | A reviewer can act only on assigned disciplines and never on themselves |
| 7. Languages, sharing, search (live) | `/id/` addresses, share cards, sitemap, speed | Links preview correctly in WhatsApp and Instagram |
| 8. Motion and polish | Loading signature | Animations stay smooth on a mid-range phone and respect reduced motion |

## Open from Phase 1

- Run `/drive-test` with a real photo and video on a phone. Pictures passed on 2026-12-24, in Chrome on a Mac and Samsung Internet on Android. A video did not work in Samsung Internet. If the image addresses are unreliable, keep small preview copies with the site and leave the originals in Drive.

## Phase 8 plan

DPT confirmed the plan on 2026-12-27. It has two parts, each published only after DPT's yes, and no database change.

1. **Logo, waits and page changes.** The logo smiles, waits show in it and in the buttons, a line runs from page to page, the large smile looks around, and the portrait on its way to its page is no longer cut off by the work. Live since 2026-12-27.
2. **Final check.** Every page in both languages, on phone, tablet and computer, with the keyboard, reduced motion and Safari's engine.

## Phase 7 plan

DPT approved the plan on 2026-12-26, without longer project stories: a post already holds ten files and a story.

1. **Share cards and the Share button.** Every person and every post has its own picture and title in a chat.
2. **Indonesian addresses and Google.** `/id/` pages, a sitemap, and `/join`, `/door` and `/drive-test` stay out of search results. Addresses from before keep working.

Done when a person's link and a post's link show the right card in WhatsApp and in an Instagram message on DPT's phone, in both languages.

Live since 2026-12-27. DPT saw the card in WhatsApp that day. Instagram hasn't been confirmed.

## Phase 6 plan

DPT approved the plan on 2026-12-26.

1. **Checkmarks.** People ask for one on `/join`. Reviewers and admins answer on `/door`, where each person also has their checkmarks and a history. They can also give one there without being asked. Admins choose which disciplines a reviewer looks after. Live since 2026-12-26.
2. **Tidy lists.** Disciplines, gear, software and clients can be managed on `/door?tidy`. Then the second publish.

Done when the tests prove that a reviewer decides only in their own disciplines and never about themselves, and DPT has given a checkmark on the live site and seen it as a visitor.

## Phase 5 plan

DPT approved the plan on 2026-12-25.

1. **The database.** One Smile per account or browser on each post, limits per internet connection, and tests that try to cheat.
2. **The button.** Back on real posts. A tap counts at once, and the number is looked at again every 15 seconds while a post is open.
3. **My work.** The number beside each post, never together.

Done when the tests prove that a second Smile is refused and that nothing adds up a person's Smiles, and DPT has given one and taken it back on a phone.

## Phase 4 plan

DPT approved the plan on 2026-12-24.

1. **My work.** On `/join`, below one's own page: paste Google Drive links, see what Google says about them, add disciplines, gear or software, see the post as visitors will, and publish it. Drafts save themselves. The order is one's own. The cover of a video can be chosen from the video.
2. **Seeing it.** Several pictures in one post, each shown whole. A video, a sound or a PDF opens in Google Drive's own preview. (There was a link to Drive beside it. DPT took it out.)
3. **Real people.** The site is built from the database, and built again by itself when something changes.
4. **Two publishes.** First My work opens for the team while visitors still meet the sample people. Then, on a day DPT chooses, `settings.people_open` is turned on, and the samples and `noindex` leave by themselves.

Done when the tests prove that nobody can read someone else's drafts or change someone else's posts, and DPT has published a post with several photos and a video from a phone.

Left for later on purpose:

- Real posts had no Smile button before Phase 5, when Smiles are saved.
- The rows of the team's sheet are added as drafts once each person has joined.

Done on 2026-12-25. DPT published a post with three photos and one with a video from a phone, and then opened the house: the sample people left, and one real person with two posts took their place. The site builds itself again when something changes.

## Phase 3 plan

DPT approved the plan on 2026-12-24, after changing two permissions (see Roles in `docs/01-product.md`).

1. **Join.** Sign in with Google, choose an address, write a name and one line, choose disciplines, turn one photo into a portrait, see the page as visitors will, and send it in.
2. **Door.** A reviewer or admin looks at the page, sets "Batch 07", "Orang Rumah" or "Sahabat Lama", and welcomes the person or sends the page back with a few words.
3. **Rules.** Access rules in the database, with tests that try to break them.
4. **Backups.** A copy every night in a private repository, and one practice restore.

Decided with it: the sample people stay on the site until Phase 4, changes after approval show without a second check, an address is fixed after approval, and there are no checkmarks before Phase 6.

Done on 2026-12-24. DPT joined and was approved on a phone. Joining on an iPhone hasn't been tried yet.

## Phase 2 plan

DPT chose the Satu Garis concept and asked to move on (2026-12-23), so this phase also moves Phase 1's pages to that look.

1. **Engine.** The concept's line drawing becomes `app/garis`, with one drawing loop for the whole site. Pictures come from `app/lib/media`, so Google Drive can replace the samples without touching the drawings.
2. **Landing and directory.** Opening story, everyone, the four lines. The opening shows whoever the visit's order puts first, with the newest photo or design of the first person who has one. Filters stay in the address.
3. **Portfolio.** `/people/<username>` shows the person and all of their published work. Tabs come from published posts (`app/lib/portfolio.ts`).
4. **Post.** `/people/<username>/<post>` opens the same page with the post's window. Every post is a real file, so its link can be shared.
5. **Checks.** Tests for tabs, drafts and layout. Pages looked at on desktop and phone sizes, in both languages, with reduced motion, without WebGL, and with pictures that fail to load.

Left for later on purpose:

- Smiles on a sample post count for the open page only. Real ones are saved since Phase 5.
- On a Mac, Google lets the lines read a Drive picture through the first address (see `docs/02-architecture.md`). If that ever stops, posts appear as plain pictures, which already works.
