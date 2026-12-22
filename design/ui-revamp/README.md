# SESC Events — UI revamp (design)

Design for the new portal UI. This folder is **design only**: nothing in `app/` or `components/` uses it yet.

Live canvas (owner access): https://claude.ai/artifact/VbejMwws2VJsujuDHsktxU

## What's here

| Path | What it is |
| --- | --- |
| `screenshots/` | One PNG per screen. Start here. |
| `pages/*.dc.html` | Source of every screen (HTML + inline styles + a small `renderVals()` script with sample data). |
| `pages/canvas.json` | Canvas layout: which screens exist, their sizes and groups. |
| `pages/preview.html` | A tiny local renderer for the `.dc.html` files (filters, tabs and dialogs work). |
| `pages/index.html` | List of all screens with links to preview each one. |

## Screens

- **Student, desktop:** Home (`Main`), Events, Event detail, My tickets
- **Student, phone (390px):** Home, Events, Event detail, Register sheet, My tickets, Ticket
- **Sign-in:** Sign in, Complete profile, auth states & loading, plus phone versions
- **Admin:** Events, Event form, Registrants (live attendance), Audit logs
- **Door check-in:** Choose event, Scanner (success / duplicate / wrong-event states)
- **UI kit (`Foundations`):** colours, type, motion, components

## View it locally

The previewer loads files with `fetch`, so it needs a local server:

```bash
cd design/ui-revamp/pages && python3 -m http.server 8080
```

Then open `http://localhost:8080/` and pick a screen. Add `&w=390` to a desktop page's URL to see it at phone width.

## Design rules (short)

- **Font:** Inter (SESC's own font from sliitsesc.org). Headings 800 weight, tight tracking.
- **Colour:** SESC indigo `#253171` for actions and brand; SESC orange `#FF6600` only for the small "live" dot.
  Event covers without a flyer use soft tints: sky `#DCEBFB`, sand `#F6E7CF`, mint `#DDF1E6`, blush `#F8E1E7`, charcoal `#1E2130`.
  Seats left: green `#15803D` → amber `#B45309` (≤10 left) → red `#B42318` (full).
- **Shape:** pill buttons, 12px inputs, 16–24px card radius, 1px `#ECEDF1` lines.
- **Motion:** fade-up with stagger on load, card lift on hover, seat bars fill, sheets slide up, dialogs pop.
  Everything is disabled under `prefers-reduced-motion`.
- **Phone:** bottom tab bar, primary action pinned to the bottom, filter chips scroll sideways.

Sample names, dates and numbers are placeholders; `[Company]` marks text to fill in.
