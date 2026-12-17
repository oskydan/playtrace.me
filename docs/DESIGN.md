# Playtrace design system: "Ice sheet"

Modern, sporty and calm. Made for parents at the rink and at the kitchen table, not for kids.
The real values live in [`src/styles/tokens.css`](../src/styles/tokens.css). This page explains how to use them.

## Principles

1. **The data comes first.** Tables are never made harder to read for decoration. No zebra stripes, no gradients, no shadows on rows.
2. **One red thing per screen.** Goal-light red is only for the main action (Add match, Save match, the + buttons). Everything else is navy, grey or blue.
3. **Blue means "you are here".** Focus rings, the selected row, the active cell and links use the blue-line colour.
4. **Big on the phone, dense on the desktop.** Phone controls are at least 52px. Desktop rows are 33px (compact) or 37px (comfortable).
5. **Readable in a cold, bright rink.** All text meets WCAG AA contrast (4.5:1) in light and dark mode.

## Colour

| Token | Light | Dark | Use |
|---|---|---|---|
| `--c-bg` | #F3F6FA | #0E1A27 | Page background (ice) |
| `--c-surface` | #FFFFFF | #142334 | Tables, cards, inputs, menus |
| `--c-ink` | #0E2338 | #E9EFF6 | Main text |
| `--c-muted` | #4A5D72 | #A6B5C6 | Secondary text, table headers, notes |
| `--c-line` | #D6DFE9 | #24384D | Borders, cell lines |
| `--c-head` | #E8EEF5 | #1A2B3E | Table header, totals row, segmented controls |
| `--c-accent` | #C8102E | #D92A45 | Main action only |
| `--c-select` | #1E5BB8 | #7FB0FF | Focus, selection, links |
| `--c-select-bg` | #E3ECFA | #1B3352 | Selected rows, active filter chips |
| `--c-win` / `-bg` | #0B6B3A / #DDF3E6 | #7EE0A6 / #143526 | "Win" chip |
| `--c-loss` / `-bg` | #9E1027 / #FBE3E7 | #FF9DAB / #3E1821 | "Loss" chip |
| `--c-draw` / `-bg` | #7A5300 / #FFF0C2 | #FFD666 / #3A2F0B | "Draw" chip (yellow) |

Result chips always show the word too, so colour is never the only signal:

| Result | Chip | Colour |
|---|---|---|
| Win in regulation time | Win | Green |
| Win in overtime | Win OT | Green |
| Win in a shootout | Win SO | Green |
| Draw (tied, no overtime or shootout) | Draw | Yellow |
| Loss in a shootout | Loss SO | Red |
| Loss in overtime | Loss OT | Red |
| Loss in regulation time | Loss | Red |

The score includes the deciding overtime or shootout goal, so a shootout win reads "4–3" with a "Win SO" chip.

## Teams

A player can play for several teams: their **main** (club) team, a **select** team and the **national** team.
The team column shows the team's name. Select and national teams also get a small tag ("Select", "National"); national uses the blue-line colour so it stands out.

## Type

- **Barlow** (400, 500, 600, 700) for everything you read: table cells, labels, buttons.
- **Barlow Condensed** (600, 700) for titles and big numbers (page titles, phone score digits, stepper values).
- All numbers use `font-variant-numeric: tabular-nums`, so digits line up in columns.
- Sentence case everywhere. No all-caps labels.

| Token | Size | Where |
|---|---|---|
| `--text-xs` | 12px | Table headers, chips, captions |
| `--text-sm` | 14px | Table cells, desktop buttons |
| `--text-md` | 16px | Body, phone labels |
| `--text-lg` | 22px | Phone screen titles |
| `--text-xl` | 34px | Desktop page titles |
| `--text-score` | 56px | Phone score digits |

## Spacing and shape

- 4px grid: `--space-1` (4) to `--space-6` (32).
- `--radius` 6px for buttons, inputs and the table frame. Pills (`--radius-pill`) only for chips and phone + / − buttons.

## Tables (desktop)

- One row per match. Header row is sticky, along with the date and opponent columns.
- Lines on cells only (bottom border). No vertical lines except where columns are frozen.
- Numbers are right-aligned, text is left-aligned. The points column is bold.
- Header cells: 12px, weight 600, muted colour, `--c-head` background, a small chevron for sort and filter.
- Totals row: `--c-head` background, 2px ink line above, weight 600. Averages row under it in muted text.
- Selected row: `--c-select-bg`. Active cell: 2px `--c-select` outline inside the cell.
- The empty "new match" row sits at the top, with an italic muted hint.
- Active filters appear as chips above the table, followed by "Clear all".

## Phone

- Bottom menu: Matches, Add, Next match, More. 24px icons with a 12px label.
- Score cards: big Barlow Condensed digits with a − and + pair underneath.
- Steppers: label on the left, − value + on the right, 52px buttons. The + is red, the − is outlined.
- Match list: compact rows with date, opponent, score and key stats. Tap to open. Never a squeezed desktop table.

## States

- **Empty:** say what will appear here and offer the action that fills it ("No matches yet. Add your first match.").
- **Loading:** grey skeleton rows in the shape of the real content, no spinners in tables.
- **Error:** say what went wrong and what to do ("Couldn't save. Check your connection and try again."). Never apologise or blame.

## Words

- Name things the way parents say them: "match", "opponent", "rink", "penalty minutes".
- Buttons say what happens: "Save match", "Delete 3 matches", "Clear all".
- All text lives in `src/i18n/en.json`, so other languages can be added later.
