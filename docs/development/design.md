# Design

The app has its own look. It shares the platform's name, logo and pet, not its screens.

**The idea: the logo is the controls.** The magnet lies along the bottom of every screen with the pet as its ball, and its two sides hold the two things that can be done now.

## Decided

| | |
| --- | --- |
| Name | **magenticX**, and **MX** under the icon |
| Logo | The magnet with the ball, flat, black and white |
| Icon | White magnet on black. On iPhone in dark mode, black on white |
| Colour | Pure black and white with a few greys. Colour belongs to the pet, so there is no accent colour |
| Themes | Light and dark, one design inverted, following the phone |
| Typeface | Geologica, drawn for Greek too |
| Sizes | **Four for the whole app**: 28 the one title of a screen, 20 what matters in it, 16 to read, 14 for details. Emphasis comes from place, not from ever larger or bolder letters |
| Corners | **Every box is round**, 30 for cards, 24 for what sits in or beside them, 8 for small marks |
| Pet | One pet for the whole app, never remounted: it travels between screens. The platform's midnight orb, with its liquid |

## The dock

| Shape | Where | What it does |
| --- | --- | --- |
| `bar` | Home, approval | Two actions, the pet in the middle opens voice |
| `composer` | Chat, new chat | The pet slides right and the bar is the text field |
| `play` | Sign-in | The magnet is open, its two pills are the two ways in, and the pet plays (`play.ts`). Its home is the middle of the screen, where it floats, circles and turns over. Now and then it drops onto the pills, hops, rolls, hides and springs back up. A tap makes it turn over. **It never sleeps here**: a sleeping pet does not welcome |
| `open` | Voice | The magnet opens into two pills, mute and end, and the pet is free and large. **Nothing sits over the pet** |
| `away` | Waiting for the browser, after an approval | Only the pet |

A screen says what the dock shows with `useDock(...)`. The dock is drawn once, above the navigation (`src/shared/ui/dock`). Its shape is one set of numbers, so a change of screen is a change of numbers and the shape flows.

## The screens

| Screen | Leads with |
| --- | --- |
| Sign-in | The pet at play on the two ways in. The magnet closes around it on the way home. The providers' marks keep their own colours, as their brand rules ask |
| Home | What waits for you, in full. Then what is running, then the last conversations |
| Chat | Your message in a bubble, the answer as a page. What the agent did is one quiet line that opens |
| Approval | Exactly what will be sent. **Yes takes a press and hold**, so a slip cannot approve. The hold runs its full time with reduced motion too. A screen reader's double tap counts as deliberate |
| Voice | The words above, the pet below |

## Open

- Settings, the full conversation list, attachments
- Tablets and landscape

The interactive prototype these screens come from is outside the repository, in the design previews on port 5796 (`#mobile`).

## Steps for a screen

1. Draw it, with two directions when the choice is real.
2. The user picks.
3. Build it with the tokens and the parts in `shared/ui`.
4. Look at it on a phone: light and dark, English and Greek, large text, a small phone.

## Icon files

`assets/images/` is exported from the logo's master drawing. Android cuts icons into its own shape, so its foreground image keeps a wide empty margin.
