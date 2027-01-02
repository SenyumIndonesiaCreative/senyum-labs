# Design system

The look is **Satu Garis**, "one line". DPT chose it on 2026-12-23. It replaces the "family photo" look of Phase 1.

## The line

- One set of flowing lines, from the parent brand's contour pattern, draws everything: portraits, pictures and the Senyum smile. They only differ in how thick they make the lines, so any of them can flow into any other.
- The big smile rises out of the lines: they bend and ripple around its edges. DPT prefers this to a clean edge.
- People are drawn in black and white. Colour comes from their work, and from one yellow.
- The opening is one tall scroll: a face, the lines it is made of, something that person made, the smile. The first face is whoever the visit's order puts first. The work comes from the first of them who has a photo or a design, their newest one. It fills the screen, so it is never a video or a picture that stands for one (DPT, 2026-12-26), and it is fetched and kept at 2048 px. When nobody has any, the lines go back into the portrait.
- The four house rules hang on four strings that can be plucked.

## Colour

| Name | Value | Use |
|---|---|---|
| Paper | `#F4F4F1` | Page |
| Ink | `#141412` | Text, lines, the house rules |
| Soft | `#5D5D58` | Secondary text |
| Sun | `#F2B441` | Hover on buttons, the check, a given Smile, footer |
| Hair | `#D2D2CD` | Lines at rest |

There is one light look and no dark mode. Never set yellow text on paper.

## Type

Funnel Display for headings and captions, Funnel Sans for everything else. Both are served from the site itself.

## Shape and motion

- Nothing is boxy. Buttons and choices are pills, pictures have large round corners, and the search field is only a line.
- Every hover, focus and press has at least a small, smooth movement. Nothing snaps.
- Movement eases out with `--ease`. Colour enters a button from where the pointer came in.
- The first page of a visit opens with one line that bends into the Senyum smile and blinks. The smile becomes the "u", lines grow into the rest of the logo, and the logo flies to the header while its corner lines open into the page. It takes about four and a half seconds. Loading a page again in the same visit skips the smile and takes about two. A click, a key or a scroll makes it hurry, and while a page is late a wave runs through the letters.
- The logo in the header and at the end of the page stays still by itself. Its "u" turns into the Senyum smile and blinks when it is pointed at, reached with the keyboard or tapped (`app/brand/logo-life.ts`).
- A wait shows only after half a second. A page or a list that is late makes the wave run through the logo in the header (`useWait` in `app/lib/waiting.ts`). A button that waits draws a small smile beside its word: always use `Doing` (`app/components/doing.tsx`) for a button that saves or sends something.
- Going to another page, one line runs across the screen and opens into the new page, and runs back when the visitor goes back (`app/components/thread.tsx`). It takes as long as the plain fade, which a device that can hardly keep up gets instead.
- The large smile on a page with little else to see looks at the pointer and blinks now and then. After publishing a post, a small one draws itself once.
- Everything that comes on screen for the first time arrives: headings climb out of their own line, the rest rises gently, strings are drawn across. Numbers and labels roll over to their next value.
- The directory is a crowd: as many people as fit, from two in a row on a phone to nine on a wide screen, all in frames of one size. Whoever is pointed at steps forward, and the others lean aside.
- Pointing at a frame fades the person's newest work in over the portrait, shows their batch, and opens the button from a thin line. The face never stretches or bends, neither during the fade nor under the pointer. Their words are on their own page.
- A frame names up to four disciplines, or the first three and "+5" for the rest, so words never cover the face. The ones with a checkmark come first, and then the ones with the most of that person's posts. This only chooses among one person's disciplines: it never changes the order of people, and no number is shown. A person's own page has them all.
- Every checkmark explains itself in a yellow bubble that grows out of its seal: when a pointer rests on it, when a finger taps it, and when the keyboard reaches a choice that has one. `app/components/meaning.tsx` does it once for the whole site, so always use `Tick`. On a frame, a tap on the checkmark explains it, and a tap anywhere else opens the person.
- Visitors can look at one batch at a time. The button beside the disciplines unfolds a row of numbers with "Orang Rumah" and "Sahabat Lama" at the end, and wears the chosen one. The people keep the visit's own order. While everyone is in the same batch, the button stays away.
- While any filter is on, "Reset filters" takes the place of the hint beside the count and clears them all at once. Nothing below it moves.
- The check is a small seal with one eye and a Senyum mouth. It turns by one wave, signs itself again and blinks.
- Going from a frame to a person carries the portrait along. The work appears once the portrait has passed. "Senyum People" in the menu goes back to the same spot with the same filter.
- The pictures of one post stand side by side. A finger, a dragged mouse, a mouse wheel or two fingers on a touchpad move them along, one at a time, and they come and go through soft edges. A wheel never leaves the post (`app/lib/scroll-steps.ts` says what counts as one push). The arrows melt one picture into the next, as before.
- Two quick taps on an open picture, or a double click, give a Smile (DPT, 2026-12-27). The yellow smile springs up right there and floats off, and the button fills along with it. Tapping twice again shows another one, but never takes the Smile back: only the button does. On one's own post nothing happens. A playing video belongs to Google's player, so there it takes the button (`app/lib/double-tap.ts`, `app/components/tap-smiles.tsx`).
- On a touch screen, a swipe after the last picture goes on to the next post, and a post closes when pulled down. A finger on a playing video belongs to Google's player, so there the words below it take the swipe too.
- A video starts by itself once its post is open, but only with its sound (DPT, 2026-12-26). When a browser won't allow that, it waits for a press on play.
- Every scene in the opening holds still for about a screen and a half of scrolling, and a hard flick still plays each change at a speed one can follow.
- Text can't be selected, so nothing gets highlighted while playing with the page. Only the story of a post can, to copy it.
- With reduced motion, everything changes without movement.

## The portfolio

- The page is about one person's work: their portrait, their words, their posts. No recommendations. The menu there has only "Senyum People", the language and, for someone who is signed in, the round button to their own page, and there is no second way back above the name (DPT, 2026-12-27).
- The lines bring the portrait in and then clear up into the photo itself, so visitors see the face clearly (DPT, 2026-12-26). The lines go on behind and around the person. The cards on the people page stay drawn in lines.
- Every post fits on one desktop screen when there are up to about twenty. After that the page grows.
- A standing picture hangs standing, and a lying one lying (DPT, 2026-12-26). At most a sixth is cut off, and only to fill the screen neatly; panoramas and very tall pictures lose more. Posts keep their author's order, in rows of the same width (`app/lib/shapes.ts`).
- No text on posts. Pointing shows only the client and what it was made with. On a touch screen, holding does the same.
- On a phone the portrait stands beside the words, and no button covers it (DPT, 2026-12-27): Share stays under the introduction. A name too long for its side gets a smaller portrait below it.
- On a phone the disciplines are one row. Where it goes on, the choices fade and a grey arrow stands at that edge. It points the way twice when the page opens, and a tap moves the row along (`arrows` in `app/components/chips.tsx`). Grey, because dark means chosen and yellow means checked.
- Opening a post shows its story in a window with an address of its own.
- The wall may crop a picture a little. The window shows it whole, with its own rounded corners, and one picture melts into the next.
- A video or a sound has a small play sign on the wall. In the window it waits behind one round drop of dark glass, without words. A thin line runs around it when someone points at it, and keeps running while the player is on its way. It plays in its own shape, and one button gives it the whole screen. Nothing links to Google Drive there.
- One photo followed by one video, sound or PDF is a cover: they count as one, on the wall and in the window.
- Google often gives a video a black picture. Nobody sees a black square: the site takes a better picture from the video itself (`scripts/stills.ts`). Until it is there, quiet contour lines on paper take its place, always the same ones for the same file (`app/lib/media/cover.ts`).
- Authors may choose the picture of a video themselves. In a window they slide along the video's own pictures, step one picture back or on, and use the one they see. "Let us choose" gives the choice back to the site. A video behind a cover photo doesn't offer it, because the photo is what people see.
- A window that can scroll does it in a part inside (`.inside`). A round window that scrolls by itself gets black corners in Chrome.
- The filters on the people page stay on one line from 821 px up. With more than five disciplines they use the short names from the cards, and the row scrolls when it is still too long.

## Shared links

- Everyone's card has the same layout: the logo, the name, and what someone does beside their portrait in lines, or what a post is beside the work itself. The work is always whole. A long name gets smaller, never cut off.
- A card never shows a batch, a checkmark, a number of posts or Smiles. It stays in a chat for good, and a checkmark can be taken back.
- The Share button is an arrow that leaves its tray. When the link is copied, the arrow flies out and a check is drawn in its place.

## The parent brand

- The footer says "Part of" with the camera of Senyum Indonesia Creative and the "Senyum" with the smile (DPT, 2026-12-27). The camera is traced from the team's own file into `app/brand/sic.ts`. Never redraw it by eye.
- Both are one drawing in one colour, so their proportions never change. It grows with the Senyum Labs logo above it: 34 px high on a phone and under a portfolio, 47 px on a laptop.
- It is ready to be a link to the parent's main page. Put the address in `SIC_PAGE` in `app/brand/sic.ts`, and it becomes a link in every footer that can be pointed at, pressed and reached with the keyboard.

## Making things

- Everything on `/join` that is moved can be carried by its handle, with a mouse, a finger or the arrow keys, and the rest glides aside (`app/lib/use-order.ts`).
- What can't go on yet says what is missing, next to the button, in one sentence. A yellow panel is only for something the person has to do elsewhere, such as sharing a file.

## Where it lives

| File | What it holds |
|---|---|
| `app/garis/engine.ts` | The drawing itself |
| `app/garis/stage.ts` | The one loop that decides which canvases to draw, and when |
| `app/garis/loader.ts` | The greeting. `greet.ts` is the page's side of it |
| `app/lib/crowd.ts` | How the crowd makes room |
| `app/lib/arrive.ts` | How things arrive. Use `<Rise>` for headings, and `className="up" ref={arrive}` for the rest |
| `app/lib/motion.ts` | Page changes, long scrolls, and the movement all buttons share |
| `app/garis.css` | All styles. Class names match the concept, so design changes can be compared and carried over. Only its `.grid` is `.crowd` here, because Tailwind has a `grid` too |

Nothing may stay hidden when a script fails: `root.tsx` shows the whole page after five seconds if the app has not started, and without scripts at once.

## Many people

Expect about forty new people a year. Every person has a portrait and a relief of their own, fetched when their frame comes near. The graphics card keeps at most 72 of them, frames far away give their memory back, and resting frames are redrawn less often when many are on screen. Styles that change on every frame, such as `--lag`, are set on the cards themselves and never inherited.

Without WebGL the site shows plain portraits and pictures, and the opening becomes a normal page. When a picture can't be read by the lines, it appears as a plain picture. When it can't load at all, the frame says so and the window links to the file.

Text meets WCAG AA and every control works by keyboard, at 44 px or larger.
