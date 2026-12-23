# Design system

The logo holds the whole system: a very heavy word beside a light one, corner brackets, one warm yellow, and a "u" that can smile. The contour lines come from the parent brand.

## The family photo

- The idea behind every page: a family having its picture taken. The logo's corner brackets are the viewfinder.
- Until someone adds a photo, their **figure** stands in: their first letter wearing the logo's eyes, always standing on the bottom edge of its box (`app/components/figure.tsx`). It sits on their own crop of the contour lines.
- On hover, focus or touch, the letter becomes the logo's smile. At rest every portrait has the same tint, so nobody stands out.
- On the home page seven figures from the visit's order stand shoulder to shoulder (four on small screens). They smile together once, and their eyes follow the pointer.

## The smile

- The logo rests as the original drawing. The tops of the "u" become eyes and the rest becomes the mouth. It smiles once on the home page, and on hover elsewhere.
- Spacing of the smiling "u" follows the SIC wordmark. "Kekeluargaan" on the home page borrows it as its own "u".
- The smiling "u" alone is the favicon and app icon.

## Colour

| Name | Value | Use |
|---|---|---|
| Yellow | `#FFB300` | Hero, selected states, smiling faces, the check |
| Ink | `#141414` | Text, text on yellow, footer |
| White | `#FFFFFF` | Page. Reversed in dark mode |
| Face | `#FFEEC4`, dark `#2B2412` | Behind portraits |
| Tile | `#EFEFEF`, dark `#262626` | Filter buttons, empty media |
| Night | `#141414`, dark `#060606` | Footer and dark panels |

Never set yellow text on white: its contrast is about 1.8 to 1.

## Type

- Bricolage Grotesque, weight 800, for headings. Its notched joins echo the logo.
- Instrument Sans for everything else.
- Sizes are the `--text-*` tokens in `app/app.css`.

## Shape and motion

- Corners are square. Only the eyes, the check and the checkbox are rounded, because they are the logo's eyes.
- No borders around cards and no shadows. Brackets appear around a portrait on hover and focus.
- Motion is short, eases out and always shows something: people arriving, people moving places, lights coming on. Nothing loops.
- Icons come from Phosphor, bold weight.
- With reduced motion, states change without movement.
- Text meets WCAG AA and every control works by keyboard, at 44 px or larger.
