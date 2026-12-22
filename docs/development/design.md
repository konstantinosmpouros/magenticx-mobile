# Design

The app has its own look. It shares the platform's name, logo and pet, not its screens.

## Decided

| | |
| --- | --- |
| Name | **magenticX**, and **MX** under the icon |
| Logo | The magnet with the ball, flat, black and white |
| Icon | White magnet on black. On iPhone in dark mode, black on white |
| Colour | Black and white. Colour belongs to the pet |
| Themes | Light and dark, one design inverted, following the phone |

## Open

- The first screens: home, chat, voice, approvals
- Typeface, sizes, corner shapes, motion
- How the pet is drawn and where it lives

The values in `src/shared/theme/tokens.ts` are a neutral start, and the current screen is a placeholder.

## Steps for a screen

1. Draw it, with two directions when the choice is real.
2. The user picks.
3. Build it with the tokens and the parts in `shared/ui`.
4. Look at it on a phone: light and dark, English and Greek, large text.

## Icon files

`assets/images/` is exported from the logo's master drawing. Android cuts icons into its own shape, so its foreground image keeps a wide empty margin.
