# playtrace.me

A web app where parents record their children's ice hockey matches and stats.
Spreadsheet-style table on desktop, quick one-handed entry on the phone. Installable as an app (PWA).

All data in this repository is invented. There are no real children in it.

## Run it on your computer

You need [Node.js](https://nodejs.org) 22 or newer.

```bash
npm install     # once, downloads the building blocks
npm run dev     # starts the app at http://localhost:5173
npm test        # runs the automatic checks
npm run build   # makes the files that go online (in the dist folder)
```

To see the empty, loading and error screens, add `?state=empty`, `?state=loading` or `?state=error` to the address.

## Where things are

| Folder | What's in it |
|---|---|
| `docs/DESIGN.md` | The design system: colours, fonts, spacing and table rules |
| `src/styles/tokens.css` | The same design values, as code |
| `src/i18n/en.json` | Every word shown in the app. Copy it to add a language |
| `src/data/` | The shape of a match and a player, plus invented example data |
| `src/lib/stats.ts` | Calculations: points, saves, save percentage, seasons |
| `src/pages/` | One file per screen |

## Rules

- Never put passwords or secret keys in the code. They go in the hosting provider's settings.
- Use invented example data only.
