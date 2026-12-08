# Design system

Toise is light only: calm, readable, with soft pastel accents. Everything lives in
[app/assets/css/main.css](app/assets/css/main.css) and [app/utils/palette.ts](app/utils/palette.ts).

## Tokens

| Token | Value | Use |
| --- | --- | --- |
| Font | Figtree, weights 400 / 500 / 600 | All text. Never heavier than 600. |
| Canvas | `bg-canvas` `#f8f7f4` | Page background |
| Surface | `bg-surface` white | Cards, header, fields |
| Line | `border-line`, `border-line-strong` | Hairline borders, field borders |
| Primary | violet (Nuxt UI `primary`) | Main action, focus ring, links |
| Radius | 6px `rounded-md`, 8px `rounded-lg`, 12px `rounded-xl` | Controls and chips, tiles, cards |

Full circles are reserved for avatars and status dots. No shadows, no gradients.

## Pastels

One pastel per record type, defined once in `palette.ts` (`resourceColor(key)`), and a rotating
pastel per child (`childColor(id)`). Pastels are used for icon tiles, stat tiles, chips and the
active tab only. Text on a pastel uses the 800 shade of the same hue.

## Components

| Class | Role |
| --- | --- |
| `page-header`, `page-title`, `page-subtitle` | Top of every page |
| `card`, `card-head`, `card-title` | The only container. 16px padding on mobile, 20px from `sm`. |
| `stat`, `stat-label`, `stat-value`, `stat-hint` | Key figure tile |
| `tabs`, `tab`, `tab-count` | Section navigation |
| `chip`, `avatar`, `icon-tile` | Labels and markers |
| `rows`, `row` | Lists inside a card |
| `field`, `field-label` | Text inputs and textareas |
| `tick`, `tick-on`, `tick-off` | Tick box of a pathway step |
| `AppSelect`, `AppSuggest`, `AppDate`, `AppDateTime` | Lists, suggestions, dates and times. Never a native `select`, `datalist` or date input. |
| `empty` | Empty state text |

Buttons, modals, toasts and dropdowns come from Nuxt UI and follow the same radius scale.

## Rules

- One primary button per screen; other actions are `soft` or `ghost`.
- Sentence case, French typography (decimal comma, dates as JJ/MM/AAAA).
- Pages compose these classes; they do not introduce new radii, colors or card styles.
