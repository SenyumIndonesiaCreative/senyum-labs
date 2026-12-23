# Roadmap

One phase at a time. Each phase gets a short plan, DPT's confirmation, and its own pull request.

| Phase | Delivers | Done when |
|---|---|---|
| **1. Brand, landing page, directory** (in review) | Logo redrawn with the smile, landing page, Senyum People with search and filters, Drive test, automatic deployment | The site is live with sample people, in both languages, on phone and desktop |
| 2. Portfolios | Profile pages, discipline tabs, post view | Tabs appear and disappear as sample posts are published and removed |
| 3. Accounts and dashboard | Database and access rules, Google sign-in, approval, profile editing, roles, backups | Tests prove a contributor cannot edit anyone else's content or change their own role |
| 4. Publishing | Drive links, checks, previews, reordering, tags, drafts, rebuild on publish | A contributor publishes a multi-photo post and a video from a phone |
| 5. Smile | Button, guest and member Smiles, live counts, abuse limits | The database rejects duplicates, and nothing totals a person's Smiles |
| 6. Verification and admin | Requests, reviewer queue, history, tag and people management | A reviewer can act only on assigned disciplines and never on themselves |
| 7. Languages, sharing, search | `/id/` addresses, share cards, sitemap, speed, optional extended project view | Links preview correctly in WhatsApp and Instagram |
| 8. Motion and polish | Loading signature, page transitions | Animations stay smooth on a mid-range phone and respect reduced motion |

## Open from Phase 1

- Run `/drive-test` with a real photo and video on a phone. If the image addresses are unreliable, keep small preview copies with the site and leave the originals in Drive.
- Remove `noindex` and the sample people before launch.
