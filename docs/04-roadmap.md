# Roadmap

One phase at a time. Each phase gets a short plan, DPT's confirmation, and its own pull request.

| Phase | Delivers | Done when |
|---|---|---|
| 1. Brand, landing page, directory | Logo redrawn with the smile, landing page, Senyum People with search and filters, Drive test, automatic deployment | The site is live with sample people, in both languages, on phone and desktop |
| 2. Portfolios (live) | The Satu Garis look on every page, profile pages, discipline tabs, post view | Tabs appear and disappear as sample posts are published and removed |
| 3. Accounts and dashboard (being built) | Database and access rules, Google sign-in, approval, profile editing, roles, backups | Tests prove a contributor cannot edit anyone else's content or change their own role |
| 4. Publishing | Drive links, checks, previews, reordering, tags, drafts, rebuild on publish | A contributor publishes a multi-photo post and a video from a phone |
| 5. Smile | Button, guest and member Smiles, live counts, abuse limits | The database rejects duplicates, and nothing totals a person's Smiles |
| 6. Verification and admin | Requests, reviewer queue, history, tag and people management | A reviewer can act only on assigned disciplines and never on themselves |
| 7. Languages, sharing, search | `/id/` addresses, share cards, sitemap, speed, optional extended project view | Links preview correctly in WhatsApp and Instagram |
| 8. Motion and polish | Loading signature | Animations stay smooth on a mid-range phone and respect reduced motion |

## Open from Phase 1

- Run `/drive-test` with a real photo and video on a phone. Pictures passed on 2026-12-24, in Chrome on a Mac and Samsung Internet on Android. A video did not work in Samsung Internet. If the image addresses are unreliable, keep small preview copies with the site and leave the originals in Drive.
- Remove `noindex` and the sample people before launch.

## Phase 3 plan

DPT approved the plan on 2026-12-24, after changing two permissions (see Roles in `docs/01-product.md`).

1. **Join.** Sign in with Google, choose an address, write a name and one line, choose disciplines, turn one photo into a portrait, see the page as visitors will, and send it in.
2. **Door.** A reviewer or admin looks at the page, sets "Batch 07", "Orang Rumah" or "Sahabat Lama", and welcomes the person or sends the page back with a few words.
3. **Rules.** Access rules in the database, with tests that try to break them.
4. **Backups.** A copy every night in a private repository, and one practice restore.

Decided with it: the sample people stay on the site until Phase 4, changes after approval show without a second check, an address is fixed after approval, and there are no checkmarks before Phase 6.

Done when the tests pass and one real team member has joined from their phone.

Phase 4 has to show real people: read them from the database while building the pages, rebuild when a page changes, turn on `settings.people_open`, and remove the samples.

## Phase 2 plan

DPT chose the Satu Garis concept and asked to move on (2026-12-23), so this phase also moves Phase 1's pages to that look.

1. **Engine.** The concept's line drawing becomes `app/garis`, with one drawing loop for the whole site. Pictures come from `app/lib/media`, so Google Drive can replace the samples without touching the drawings.
2. **Landing and directory.** Opening story, everyone, the four lines. The opening shows whoever the visit's order puts first, with their own newest post. Filters stay in the address.
3. **Portfolio.** `/people/<username>` shows the person and all of their published work. Tabs come from published posts (`app/lib/portfolio.ts`).
4. **Post.** `/people/<username>/<post>` opens the same page with the post's window. Every post is a real file, so its link can be shared.
5. **Checks.** Tests for tabs, drafts and layout. Pages looked at on desktop and phone sizes, in both languages, with reduced motion, without WebGL, and with pictures that fail to load.

Left for later on purpose:

- Smiles on a post count for the open page only. Saving them is Phase 5.
- Phase 4: several pictures in one post, video playback in the window with a link to Google Drive always beside it (see `docs/02-architecture.md`), and pictures that aren't square shown whole.
- Phase 4: on a Mac, Google lets the lines read a Drive picture through the first address (see `docs/02-architecture.md`). If that ever stops, posts appear as plain pictures, which already works.
