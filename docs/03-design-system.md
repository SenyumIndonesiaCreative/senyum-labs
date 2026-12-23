# Design system

The logo holds the whole system: a very heavy word beside a light one, corner brackets, one warm yellow, and a "u" that can smile. The contour lines come from the parent brand.

## The smile

- The logo rests as the original drawing. The tops of the "u" become eyes and the rest becomes the mouth. It smiles once on the home page, and on hover elsewhere.
- Spacing of the smiling "u" follows the SIC wordmark.
- The smiling "u" alone is the small mark, favicon and app icon.
- Until someone adds a photo, their first letter wears the logo's eyes on their own crop of the contour lines. On hover or focus the letter becomes the smile and the tile turns yellow. At rest every tile is the same grey, so nobody stands out.

## Colour

| Name | Value | Use |
|---|---|---|
| Yellow | `#FFB300` | Hero, selected states, smiling faces, the check |
| Ink | `#141414` | Text, text on yellow, footer |
| White | `#FFFFFF` | Page. Reversed in dark mode |
| Tile | `#EFEFEF`, dark `#262626` | Behind portraits and filter buttons |

Never set yellow text on white: its contrast is about 1.8 to 1.

## Type

- Bricolage Grotesque, weight 800, for headings. Its notched joins echo the logo.
- Instrument Sans for everything else.
- Sizes are the `--text-*` tokens in `app/app.css`.

## Shape and motion

- Corners are square. Only the eyes, the check and the checkbox are rounded, because they are the logo's eyes.
- No borders around cards and no shadows. Brackets appear around a portrait on hover and focus.
- Motion is short and eases out. With reduced motion, states change without movement.
- Text meets WCAG AA and every control works by keyboard, at 44 px or larger.
