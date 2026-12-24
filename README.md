# Senyum Labs

The creative community and portfolio platform of Senyum Labs, part of Senyum Indonesia Creative.

Live site: https://senyumindonesiacreative.github.io/senyum-labs/ (updates by itself whenever `main` changes)

## Where things are

| Folder | What it holds |
|---|---|
| `app/brand` | The logo and smile, drawn as vectors |
| `app/routes` | One file per page |
| `app/components` | Pieces shared between pages |
| `app/garis` | The line drawings |
| `app/data` | Disciplines, and where people and posts come from: the samples, or the database once the house is open |
| `app/i18n` | All interface text, in English (`en.ts`, the base) and Indonesian (`id.ts`) |
| `app/lib/media` | Everything that knows about Google Drive |
| `app/house` | Accounts: everything the site asks of the database |
| `app/portrait` | Turns a photo into a line portrait, on the visitor's own device |
| `supabase` | The database: its tables, its access rules and their tests |
| `scripts` | Brings people and posts into the site while it is built |
| `backup` | The nightly copy, and how to put one back |
| `docs` | Product rules, architecture, design system and roadmap |

To change wording on the site, edit `app/i18n/id.ts` and `app/i18n/en.ts`.

## Running it on a computer

Needs Node 22.22 or newer.

```sh
npm install
npm run dev        # work on the site
npm run typecheck  # check types
npm test           # run the tests
npm run build      # build the files GitHub Pages serves (HOUSE=samples builds without the database)
npm run preview    # open the built files the way GitHub Pages does
```
